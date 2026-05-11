import { Prisma, type PrismaClient } from "@prisma/client"

type Tx = PrismaClient | Prisma.TransactionClient

export type ClasseABC = "A" | "B" | "C"

export type LinhaABC = {
  produtoId: string
  produtoNome: string
  produtoUnidade: string
  receita: number          // total faturado no período (Σ valorTotal)
  unidadesVendidas: number // Σ quantidade
  percentual: number        // % da receita total
  percentualAcumulado: number
  classe: ClasseABC
}

const LIMITES_ACUMULADO = {
  A: 0.8,   // primeiros 80% do faturamento
  B: 0.95,  // próximos 15%
  // resto = C
}

/**
 * Classifica produtos do tenant em A/B/C por receita do período (últimos N dias).
 * Princípio Pareto: ~20% dos produtos = 80% do faturamento (classe A).
 *
 * Recomendação operacional:
 *  - A: contagem mensal
 *  - B: contagem trimestral
 *  - C: contagem semestral
 */
export async function classificarABC(
  tx: Tx,
  tenantId: string,
  opts: { dias?: number } = {}
): Promise<LinhaABC[]> {
  const dias = opts.dias ?? 90
  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000)

  const agrupado = await tx.venda.groupBy({
    by: ["produtoId"],
    where: { tenantId, createdAt: { gte: desde } },
    _sum: { valorTotal: true, quantidade: true },
  })

  if (agrupado.length === 0) return []

  const produtoIds = agrupado.map((g) => g.produtoId)
  const produtos = await tx.produto.findMany({
    where: { id: { in: produtoIds }, tenantId },
    select: { id: true, nome: true, unidade: true },
  })
  const produtoMap = new Map(produtos.map((p) => [p.id, p]))

  const linhas = agrupado.map((g) => {
    const p = produtoMap.get(g.produtoId)
    return {
      produtoId: g.produtoId,
      produtoNome: p?.nome ?? "(produto removido)",
      produtoUnidade: p?.unidade ?? "UN",
      receita: Number(g._sum.valorTotal ?? 0),
      unidadesVendidas: Number(g._sum.quantidade ?? 0),
    }
  })

  const receitaTotal = linhas.reduce((s, l) => s + l.receita, 0)
  if (receitaTotal === 0) return []

  linhas.sort((a, b) => b.receita - a.receita)

  let acumulado = 0
  return linhas.map((l) => {
    const percentual = l.receita / receitaTotal
    acumulado += percentual
    const classe: ClasseABC =
      acumulado <= LIMITES_ACUMULADO.A ? "A" : acumulado <= LIMITES_ACUMULADO.B ? "B" : "C"
    return {
      ...l,
      percentual,
      percentualAcumulado: acumulado,
      classe,
    }
  })
}

/**
 * Cria inventário rotativo: pega subset de produtos baseado em classes selecionadas
 * e cria Inventario + InventarioItens (saldo do sistema fotografado).
 */
export async function criarInventarioRotativo(
  tx: Tx,
  params: {
    tenantId: string
    mercadoId: string
    classes: ClasseABC[]
    diasHistorico?: number
    observacao?: string
  }
): Promise<{ inventarioId: string; itens: number }> {
  const classificacao = await classificarABC(tx, params.tenantId, {
    dias: params.diasHistorico ?? 90,
  })
  const produtoIdsAlvo = new Set(
    classificacao.filter((l) => params.classes.includes(l.classe)).map((l) => l.produtoId)
  )

  const estoques = await tx.estoque.findMany({
    where: {
      mercadoId: params.mercadoId,
      produtoId: { in: [...produtoIdsAlvo] },
    },
    select: { id: true, produtoId: true, quantidade: true },
  })

  const inventario = await tx.inventario.create({
    data: {
      tenantId: params.tenantId,
      mercadoId: params.mercadoId,
      status: "ABERTO",
      observacao:
        params.observacao ??
        `Inventário rotativo — classes ${params.classes.join("/")} (últimos ${
          params.diasHistorico ?? 90
        } dias)`,
      itens: {
        create: estoques.map((e) => ({
          produtoId: e.produtoId,
          quantidadeSistema: e.quantidade,
        })),
      },
    },
    select: { id: true },
  })

  return { inventarioId: inventario.id, itens: estoques.length }
}
