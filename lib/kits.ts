import { Prisma, type PrismaClient } from "@prisma/client"
import { escolherLoteFIFO, getSaldoDisponivel, reservar, SaldoInsuficienteError } from "@/lib/estoque"

type Tx = PrismaClient | Prisma.TransactionClient

export type ComponenteResolvido = {
  componenteId: string
  produtoId: string
  quantidade: number
  produto: {
    nome: string
    sku: string | null
    unidade: string
    tipo: "SIMPLES" | "KIT"
  }
}

/**
 * Lista componentes de um kit. Não recursivo — kits aninhados não suportados nesta fase.
 */
export async function listarComponentes(
  tx: Tx,
  kitId: string
): Promise<ComponenteResolvido[]> {
  const rows = await tx.kitComponente.findMany({
    where: { kitId },
    include: {
      produto: { select: { nome: true, sku: true, unidade: true, tipo: true } },
    },
    orderBy: { createdAt: "asc" },
  })
  return rows.map((r) => ({
    componenteId: r.id,
    produtoId: r.produtoId,
    quantidade: Number(r.quantidade),
    produto: {
      nome: r.produto.nome,
      sku: r.produto.sku,
      unidade: r.produto.unidade,
      tipo: r.produto.tipo,
    },
  }))
}

/**
 * Saldo virtual do kit num local: quantos kits dá pra montar dado o
 * disponível de cada componente. Min(disponivel_componente / qtd_no_kit).
 * Se kit não tem componentes ou componente sem estoque no local: 0.
 */
export async function saldoVirtualKit(
  tx: Tx,
  kitId: string,
  mercadoId: string
): Promise<number> {
  const componentes = await listarComponentes(tx, kitId)
  if (componentes.length === 0) return 0

  let menor = Number.POSITIVE_INFINITY

  for (const c of componentes) {
    if (c.produto.tipo === "KIT") {
      // Kits aninhados não suportados — trata como zero pra ser conservador
      return 0
    }
    const estoque = await tx.estoque.findFirst({
      where: { produtoId: c.produtoId, mercadoId },
    })
    if (!estoque) return 0
    const disp = await getSaldoDisponivel(tx, estoque.id)
    const possivel = Math.floor(disp / c.quantidade)
    if (possivel < menor) menor = possivel
    if (menor <= 0) return 0
  }

  return menor === Number.POSITIVE_INFINITY ? 0 : menor
}

/**
 * Resolve estoque de cada componente em um local + escolhe lote FIFO.
 * Lança SaldoInsuficienteError se algum componente não tem disponível
 * suficiente. Não cria movimentos — apenas resolve.
 */
export type ResolucaoKit = {
  componente: ComponenteResolvido
  estoqueId: string
  quantidadeBaixa: number
  lote: string | null
  dataValidade: Date | null
}

export async function resolverComponentesKit(
  tx: Tx,
  kitId: string,
  mercadoId: string,
  quantidadeKit: number
): Promise<ResolucaoKit[]> {
  const componentes = await listarComponentes(tx, kitId)
  if (componentes.length === 0) {
    throw new Error(`Kit ${kitId} sem componentes — não pode ser vendido`)
  }

  const resolucoes: ResolucaoKit[] = []
  for (const c of componentes) {
    if (c.produto.tipo === "KIT") {
      throw new Error(
        `Kit aninhado não suportado: componente ${c.produto.nome} também é KIT`
      )
    }
    const estoque = await tx.estoque.findFirst({
      where: { produtoId: c.produtoId, mercadoId },
    })
    if (!estoque) {
      throw new SaldoInsuficienteError(
        `${c.produtoId}@${mercadoId}`,
        c.quantidade * quantidadeKit,
        0
      )
    }

    const qtdBaixa = c.quantidade * quantidadeKit
    const disp = await getSaldoDisponivel(tx, estoque.id)
    if (disp < qtdBaixa) {
      throw new SaldoInsuficienteError(estoque.id, qtdBaixa, disp)
    }

    const lote = await escolherLoteFIFO(tx, estoque.id, qtdBaixa)
    resolucoes.push({
      componente: c,
      estoqueId: estoque.id,
      quantidadeBaixa: qtdBaixa,
      lote: lote?.lote ?? null,
      dataValidade: lote?.dataValidade ?? null,
    })
  }

  return resolucoes
}

/**
 * Cria N reservas (uma por componente) atomicamente.
 * Compartilham o mesmo pedidoId pra rastreabilidade.
 * Lança SaldoInsuficienteError se algum componente falhar — Prisma
 * rola back automaticamente se chamado dentro de $transaction.
 */
export async function reservarKit(
  tx: Tx,
  params: {
    tenantId: string
    kitId: string
    mercadoId: string
    quantidadeKit: number
    canal: "AUTONOMO" | "IFOOD" | "MERCADO_LIVRE"
    pedidoId?: string
    expiraEm?: Date
  }
) {
  const componentes = await listarComponentes(tx, params.kitId)
  if (componentes.length === 0) {
    throw new Error(`Kit ${params.kitId} sem componentes`)
  }

  const reservas = []
  for (const c of componentes) {
    if (c.produto.tipo === "KIT") {
      throw new Error("Kit aninhado não suportado")
    }
    const estoque = await tx.estoque.findFirst({
      where: { produtoId: c.produtoId, mercadoId: params.mercadoId },
    })
    if (!estoque) {
      throw new SaldoInsuficienteError(
        `${c.produtoId}@${params.mercadoId}`,
        c.quantidade * params.quantidadeKit,
        0
      )
    }
    const r = await reservar(tx, {
      tenantId: params.tenantId,
      estoqueId: estoque.id,
      quantidade: c.quantidade * params.quantidadeKit,
      canal: params.canal,
      pedidoId: params.pedidoId,
      expiraEm: params.expiraEm,
    })
    reservas.push(r)
  }
  return reservas
}
