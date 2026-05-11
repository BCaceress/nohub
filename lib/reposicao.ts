import { Prisma, type PrismaClient } from "@prisma/client"
import { getSaldoDisponivel } from "@/lib/estoque"

type Tx = PrismaClient | Prisma.TransactionClient

const DIAS_HISTORICO_PADRAO = 30

export type SugestaoOC = {
  produtoId: string
  produtoNome: string
  produtoUnidade: string
  mercadoId: string
  mercadoNome: string
  mercadoTipo: "MERCADO" | "CD"
  saldoFisico: number
  saldoDisponivel: number
  saldoEmTransito: number
  minimo: number
  pontoPedido: number
  quantidadeIdeal: number
  consumoMedioDiario: number
  diasCobertura: number | null
  quantidadeSugerida: number
  fornecedor: {
    id: string
    nome: string
    precoCusto: number | null
    leadTimeDias: number | null
  } | null
}

/**
 * Gera sugestões de compra para produtos abaixo do ponto de pedido.
 *
 * Regra:
 *   pontoPedido = max(minimo, minimo + leadTime × consumoMedio) — usa Estoque.pontoPedido se > 0,
 *   senão fallback pra minimo.
 *   ataca quando: saldoDisponivel + emTransito < pontoPedido.
 *   sugestão = max(quantidadeIdeal − fisico − emTransito, pontoPedido + 1 − saldoDisponivel)
 */
export async function calcularSugestoesOC(
  tx: Tx,
  tenantId: string,
  opts: { mercadoId?: string; dias?: number } = {}
): Promise<SugestaoOC[]> {
  const dias = opts.dias ?? DIAS_HISTORICO_PADRAO
  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000)

  const estoques = await tx.estoque.findMany({
    where: {
      mercado: {
        tenantId,
        ativo: true,
        ...(opts.mercadoId ? { id: opts.mercadoId } : {}),
      },
    },
    include: {
      produto: {
        select: {
          id: true,
          nome: true,
          unidade: true,
          tipo: true,
          fornecedores: {
            where: { ativo: true },
            include: {
              fornecedor: { select: { id: true, nome: true } },
            },
            orderBy: { precoCusto: "asc" },
            take: 1,
          },
        },
      },
      mercado: { select: { id: true, nome: true, tipo: true } },
    },
  })

  // Saldo em trânsito por (produto, mercado destino) — transferências ENVIADAS pendentes
  const transitoRows = await tx.transferenciaItem.findMany({
    where: {
      transferencia: { tenantId, status: "ENVIADO" },
    },
    include: {
      transferencia: { select: { destinoId: true } },
    },
  })
  const transitoMap = new Map<string, number>() // chave produtoId|mercadoId
  for (const t of transitoRows) {
    const k = `${t.produtoId}|${t.transferencia.destinoId}`
    transitoMap.set(k, (transitoMap.get(k) ?? 0) + Number(t.quantidade))
  }

  // Consumo médio diário por (produto, mercado) nos últimos N dias
  const vendas = await tx.venda.groupBy({
    by: ["produtoId", "mercadoId"],
    where: { tenantId, createdAt: { gte: desde } },
    _sum: { quantidade: true },
  })
  const consumoMap = new Map<string, number>()
  for (const v of vendas) {
    const total = Number(v._sum.quantidade ?? 0)
    consumoMap.set(`${v.produtoId}|${v.mercadoId}`, total / dias)
  }

  const sugestoes: SugestaoOC[] = []

  for (const e of estoques) {
    if (e.produto.tipo === "KIT") continue // kit não compra

    const fisico = Number(e.quantidade)
    const minimo = Number(e.minimo)
    const ideal = Number(e.quantidadeIdeal)
    const ppExplicito = Number(e.pontoPedido)
    const chave = `${e.produtoId}|${e.mercadoId}`
    const consumoMedio = consumoMap.get(chave) ?? 0
    const emTransito = transitoMap.get(chave) ?? 0
    const disp = await getSaldoDisponivel(tx, e.id)

    const fornecedor = e.produto.fornecedores[0]
    const leadTime = fornecedor?.leadTimeDias ?? 0

    // pontoPedido efetivo
    const ppCalculado = minimo + Math.ceil(consumoMedio * leadTime)
    const pontoPedido = ppExplicito > 0 ? ppExplicito : ppCalculado

    if (disp + emTransito >= pontoPedido) continue
    if (pontoPedido <= 0 && minimo <= 0) continue

    const sugestaoIdeal = Math.max(0, ideal - fisico - emTransito)
    const sugestaoMinima = Math.max(0, pontoPedido + 1 - disp - emTransito)
    const quantidadeSugerida = Math.max(sugestaoIdeal, sugestaoMinima)

    if (quantidadeSugerida <= 0) continue

    const diasCobertura = consumoMedio > 0 ? disp / consumoMedio : null

    sugestoes.push({
      produtoId: e.produto.id,
      produtoNome: e.produto.nome,
      produtoUnidade: e.produto.unidade,
      mercadoId: e.mercado.id,
      mercadoNome: e.mercado.nome,
      mercadoTipo: e.mercado.tipo,
      saldoFisico: fisico,
      saldoDisponivel: disp,
      saldoEmTransito: emTransito,
      minimo,
      pontoPedido,
      quantidadeIdeal: ideal,
      consumoMedioDiario: consumoMedio,
      diasCobertura,
      quantidadeSugerida,
      fornecedor: fornecedor
        ? {
            id: fornecedor.fornecedor.id,
            nome: fornecedor.fornecedor.nome,
            precoCusto: fornecedor.precoCusto != null ? Number(fornecedor.precoCusto) : null,
            leadTimeDias: fornecedor.leadTimeDias,
          }
        : null,
    })
  }

  return sugestoes
}

/**
 * Agrupa sugestões por fornecedor e cria OCs em RASCUNHO.
 * Itens sem fornecedor mapeado são ignorados (registra nos `ignorados`).
 */
export async function gerarOCsAutomaticas(
  tx: Tx,
  tenantId: string,
  sugestoes: SugestaoOC[]
): Promise<{
  ordensCriadas: Array<{ id: string; fornecedorId: string; itens: number; total: number }>
  ignorados: Array<{ produtoId: string; motivo: string }>
}> {
  const porFornecedor = new Map<string, SugestaoOC[]>()
  const ignorados: Array<{ produtoId: string; motivo: string }> = []

  for (const s of sugestoes) {
    if (!s.fornecedor) {
      ignorados.push({ produtoId: s.produtoId, motivo: "sem_fornecedor_mapeado" })
      continue
    }
    if (s.fornecedor.precoCusto == null) {
      ignorados.push({ produtoId: s.produtoId, motivo: "fornecedor_sem_preco_custo" })
      continue
    }
    const lista = porFornecedor.get(s.fornecedor.id) ?? []
    lista.push(s)
    porFornecedor.set(s.fornecedor.id, lista)
  }

  // Deduplicar por produto: se mesmo produto vem em vários mercados pro mesmo fornecedor,
  // soma quantidades.
  const ordensCriadas: Array<{
    id: string
    fornecedorId: string
    itens: number
    total: number
  }> = []

  for (const [fornecedorId, lista] of porFornecedor) {
    const agrupado = new Map<
      string,
      { produtoId: string; quantidade: number; valorUnitario: number }
    >()
    for (const s of lista) {
      const existente = agrupado.get(s.produtoId)
      if (existente) {
        existente.quantidade += s.quantidadeSugerida
      } else {
        agrupado.set(s.produtoId, {
          produtoId: s.produtoId,
          quantidade: s.quantidadeSugerida,
          valorUnitario: s.fornecedor!.precoCusto!,
        })
      }
    }

    const itensCreate = [...agrupado.values()]
    const total = itensCreate.reduce((sum, i) => sum + i.quantidade * i.valorUnitario, 0)

    const oc = await tx.ordemCompra.create({
      data: {
        tenantId,
        fornecedorId,
        status: "RASCUNHO",
        total,
        observacao: "Gerada automaticamente por sugestão de reposição",
        itens: {
          create: itensCreate.map((i) => ({
            produtoId: i.produtoId,
            quantidade: i.quantidade,
            valorUnitario: i.valorUnitario,
            valorTotal: i.quantidade * i.valorUnitario,
          })),
        },
      },
      select: { id: true },
    })

    ordensCriadas.push({
      id: oc.id,
      fornecedorId,
      itens: itensCreate.length,
      total,
    })
  }

  return { ordensCriadas, ignorados }
}
