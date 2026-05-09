import { Prisma, type CanalVenda, type Pedido, type ReservaEstoque } from "@prisma/client"
import { db, withSerializable } from "@/lib/db"
import {
  consumirReserva,
  liberarReserva,
  reservar,
  SaldoInsuficienteError,
} from "@/lib/estoque"
import { reservarKit } from "@/lib/kits"

// TTL padrão de reserva PENDENTE de pedido marketplace (4h)
const RESERVA_TTL_MS = 4 * 60 * 60 * 1000

export type ItemExterno = {
  produtoId?: string         // resolvido por SKU/nome se vier null
  sku?: string
  nomeExterno: string
  quantidade: number
  valorUnitario: number
}

export type RegistrarPedidoInput = {
  tenantId: string
  canal: CanalVenda
  externalId: string
  valorTotal: number
  taxaPlataforma?: number
  itens: ItemExterno[]
  payload?: unknown
  expiraEm?: Date
}

export type RegistroPedidoResult = {
  pedido: Pedido
  reservas: ReservaEstoque[]
  rupturas: Array<{ produtoId: string | null; nomeExterno: string; motivo: string }>
  duplicado: boolean
}

/**
 * Registra pedido externo (idempotente por (tenantId, canal, externalId)).
 * Cria reservas PENDENTES por item. Itens sem estoque entram em rupturas.
 *
 * Estratégia em caso de ruptura: cria o pedido com RUPTURA marker no
 * payload mas não cria reserva, e responde 200 ao parceiro — operador
 * decide manualmente. Decisão pragmática que pode evoluir.
 */
export async function registrarPedidoExterno(
  input: RegistrarPedidoInput
): Promise<RegistroPedidoResult> {
  const existente = await db.pedido.findUnique({
    where: {
      tenantId_canal_externalId: {
        tenantId: input.tenantId,
        canal: input.canal,
        externalId: input.externalId,
      },
    },
    include: { reservas: true },
  })

  if (existente) {
    return {
      pedido: existente,
      reservas: existente.reservas,
      rupturas: [],
      duplicado: true,
    }
  }

  const expiraEm = input.expiraEm ?? new Date(Date.now() + RESERVA_TTL_MS)

  return withSerializable(async (tx) => {
    const pedido = await tx.pedido.create({
      data: {
        tenantId: input.tenantId,
        canal: input.canal,
        externalId: input.externalId,
        status: "PENDENTE",
        valorTotal: input.valorTotal,
        taxaPlataforma: input.taxaPlataforma,
        valorLiquido:
          input.taxaPlataforma != null
            ? input.valorTotal - input.taxaPlataforma
            : null,
        payload: input.payload as Prisma.InputJsonValue | undefined,
        itens: {
          create: input.itens.map((i) => ({
            produtoId: i.produtoId ?? null,
            nomeExterno: i.nomeExterno,
            quantidade: i.quantidade,
            valorUnitario: i.valorUnitario,
            valorTotal: i.quantidade * i.valorUnitario,
          })),
        },
      },
    })

    const reservas: ReservaEstoque[] = []
    const rupturas: RegistroPedidoResult["rupturas"] = []

    for (const item of input.itens) {
      if (!item.produtoId) {
        rupturas.push({
          produtoId: null,
          nomeExterno: item.nomeExterno,
          motivo: "produto_nao_mapeado",
        })
        continue
      }

      const produto = await tx.produto.findUnique({
        where: { id: item.produtoId },
        select: { id: true, tipo: true, tenantId: true },
      })
      if (!produto || produto.tenantId !== input.tenantId) {
        rupturas.push({
          produtoId: item.produtoId,
          nomeExterno: item.nomeExterno,
          motivo: "produto_nao_pertence_ao_tenant",
        })
        continue
      }

      // Resolve estoque pelo canal (qualquer componente serve pra escolher local)
      // Pra kit, pegamos o estoque baseado no primeiro componente, mas reservamos
      // todos os componentes no mesmo mercado.
      const estoqueId = await resolverEstoqueParaCanal(
        tx,
        input.tenantId,
        input.canal,
        produto.tipo === "KIT"
          ? (await primeiroComponenteId(tx, item.produtoId)) ?? item.produtoId
          : item.produtoId
      )

      if (!estoqueId) {
        rupturas.push({
          produtoId: item.produtoId,
          nomeExterno: item.nomeExterno,
          motivo: "sem_alocacao_canal",
        })
        continue
      }

      const estoqueRef = await tx.estoque.findUnique({
        where: { id: estoqueId },
        select: { mercadoId: true },
      })
      if (!estoqueRef) {
        rupturas.push({
          produtoId: item.produtoId,
          nomeExterno: item.nomeExterno,
          motivo: "estoque_invalido",
        })
        continue
      }

      try {
        if (produto.tipo === "KIT") {
          const rs = await reservarKit(tx, {
            tenantId: input.tenantId,
            kitId: produto.id,
            mercadoId: estoqueRef.mercadoId,
            quantidadeKit: item.quantidade,
            canal: input.canal,
            pedidoId: pedido.id,
            expiraEm,
          })
          reservas.push(...rs)
        } else {
          const reserva = await reservar(tx, {
            tenantId: input.tenantId,
            estoqueId,
            quantidade: item.quantidade,
            canal: input.canal,
            pedidoId: pedido.id,
            expiraEm,
          })
          reservas.push(reserva)
        }
      } catch (err) {
        if (err instanceof SaldoInsuficienteError) {
          rupturas.push({
            produtoId: item.produtoId,
            nomeExterno: item.nomeExterno,
            motivo: `saldo_insuficiente_disponivel_${err.disponivel}`,
          })
        } else {
          throw err
        }
      }
    }

    return { pedido, reservas, rupturas, duplicado: false }
  })
}

async function primeiroComponenteId(
  tx: Prisma.TransactionClient,
  kitId: string
): Promise<string | null> {
  const c = await tx.kitComponente.findFirst({
    where: { kitId },
    orderBy: { createdAt: "asc" },
    select: { produtoId: true },
  })
  return c?.produtoId ?? null
}

/**
 * Resolve qual Estoque atende um canal pra um produto.
 * Regra: pega CanalLocal ativo do canal, ordenado por prioridade,
 * e retorna o primeiro estoque que tem alguma quantidade física > 0
 * pra esse produto. Saldo final é checado no reservar() — aqui só pré-filtra.
 *
 * Fallback: se nenhum CanalLocal configurado, escolhe qualquer Estoque
 * (produto, mercado) do tenant (compatibilidade com setup atual sem alocação).
 */
export async function resolverEstoqueParaCanal(
  tx: Prisma.TransactionClient,
  tenantId: string,
  canal: CanalVenda,
  produtoId: string
): Promise<string | null> {
  const alocacoes = await tx.canalLocal.findMany({
    where: { tenantId, canal, ativo: true },
    orderBy: { prioridade: "asc" },
  })

  if (alocacoes.length === 0) {
    const fallback = await tx.estoque.findFirst({
      where: {
        produtoId,
        mercado: { tenantId, ativo: true },
        quantidade: { gt: 0 },
      },
      orderBy: { quantidade: "desc" },
    })
    return fallback?.id ?? null
  }

  for (const aloc of alocacoes) {
    const est = await tx.estoque.findFirst({
      where: { produtoId, mercadoId: aloc.mercadoId },
    })
    if (est && Number(est.quantidade) > 0) return est.id
  }

  return null
}

/**
 * Marca reservas do pedido como CONFIRMADA quando parceiro confirma pagamento/aceite.
 * Idempotente.
 */
export async function confirmarPedidoExterno(
  tenantId: string,
  canal: CanalVenda,
  externalId: string
): Promise<{ pedido: Pedido | null; atualizadas: number }> {
  const pedido = await db.pedido.findUnique({
    where: {
      tenantId_canal_externalId: { tenantId, canal, externalId },
    },
  })
  if (!pedido) return { pedido: null, atualizadas: 0 }

  const result = await db.reservaEstoque.updateMany({
    where: { pedidoId: pedido.id, status: "PENDENTE" },
    data: { status: "CONFIRMADA" },
  })

  await db.pedido.update({
    where: { id: pedido.id },
    data: { status: "CONFIRMADO" },
  })

  return { pedido, atualizadas: result.count }
}

/**
 * Cancela pedido externo: libera reservas ainda ativas.
 * Se reservas já foram CONSUMIDAs, requer fluxo de devolução (cria ENTRADA) — não tratado aqui.
 */
export async function cancelarPedidoExterno(
  tenantId: string,
  canal: CanalVenda,
  externalId: string
): Promise<{ pedido: Pedido | null; liberadas: number; consumidas: number }> {
  const pedido = await db.pedido.findUnique({
    where: { tenantId_canal_externalId: { tenantId, canal, externalId } },
    include: { reservas: true },
  })
  if (!pedido) return { pedido: null, liberadas: 0, consumidas: 0 }

  let liberadas = 0
  let consumidas = 0

  await withSerializable(async (tx) => {
    for (const r of pedido.reservas) {
      if (r.status === "CONSUMIDA") {
        consumidas++
        continue
      }
      if (r.status === "LIBERADA") continue
      await liberarReserva(tx, r.id)
      liberadas++
    }
    await tx.pedido.update({
      where: { id: pedido.id },
      data: { status: "CANCELADO" },
    })
  })

  return { pedido, liberadas, consumidas }
}

/**
 * Despacha pedido: consome todas as reservas (vira SAIDA real),
 * cria movimentos de estoque, registra Venda por item.
 * Idempotência: só consome reservas em status PENDENTE/CONFIRMADA/PICKING.
 */
export async function despacharPedido(
  tenantId: string,
  pedidoId: string
): Promise<{ pedido: Pedido; consumidas: number }> {
  const pedido = await db.pedido.findFirst({
    where: { id: pedidoId, tenantId },
    include: { reservas: true, itens: true },
  })
  if (!pedido) throw new Error(`Pedido ${pedidoId} não encontrado`)

  let consumidas = 0

  const atualizado = await withSerializable(async (tx) => {
    for (const r of pedido.reservas) {
      if (r.status === "CONSUMIDA" || r.status === "LIBERADA") continue
      const consumo = await consumirReserva(tx, r.id)

      const itemPedido = pedido.itens.find(
        (i) => i.produtoId && Number(i.quantidade) === Number(consumo.reserva.quantidade)
      )

      if (itemPedido?.produtoId) {
        const estoque = await tx.estoque.findUnique({
          where: { id: consumo.reserva.estoqueId },
        })
        if (estoque) {
          await tx.venda.create({
            data: {
              tenantId,
              mercadoId: estoque.mercadoId,
              produtoId: itemPedido.produtoId,
              quantidade: itemPedido.quantidade,
              valorUnitario: itemPedido.valorUnitario,
              valorTotal: itemPedido.valorTotal,
              canal: pedido.canal,
              formaPagamento: "PIX",
              loteConsumido: consumo.loteConsumido,
              referenciaId: pedido.id,
            },
          })
        }
      }

      consumidas++
    }

    return tx.pedido.update({
      where: { id: pedido.id },
      data: { status: "ENTREGUE" },
    })
  })

  return { pedido: atualizado, consumidas }
}
