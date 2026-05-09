import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import type { DashboardMetrics, AlertaReposicao, TopProduto } from "@/types"

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const tenantId = session.tenant.id
  const hoje = new Date()
  const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1)

  const [
    vendasHoje,
    vendasMes,
    mercadosAtivos,
    pedidosPendentes,
    receitaMes,
    estoques,
    topVendasMes,
  ] = await Promise.all([
    db.venda.aggregate({
      where: { tenantId, createdAt: { gte: inicioHoje } },
      _sum: { valorTotal: true },
    }),
    db.venda.aggregate({
      where: { tenantId, createdAt: { gte: inicioMes } },
      _sum: { valorTotal: true },
      _count: true,
    }),
    db.mercado.count({ where: { tenantId, ativo: true } }),
    db.pedido.count({
      where: { tenantId, status: { in: ["PENDENTE", "CONFIRMADO", "EM_PREPARO"] } },
    }),
    db.transacao.aggregate({
      where: { tenantId, tipo: "RECEITA", competencia: { gte: inicioMes } },
      _sum: { valor: true },
    }),
    db.estoque.findMany({
      where: { mercado: { tenantId } },
      include: { produto: true, mercado: true },
    }),
    db.venda.groupBy({
      by: ["produtoId"],
      where: { tenantId, createdAt: { gte: inicioMes } },
      _sum: { quantidade: true, valorTotal: true },
      orderBy: { _sum: { valorTotal: "desc" } },
      take: 5,
    }),
  ])

  // Enriquecer top produtos com nomes
  const produtoIds = topVendasMes.map(v => v.produtoId)
  const produtosTop = produtoIds.length > 0
    ? await db.produto.findMany({
        where: { id: { in: produtoIds } },
        select: { id: true, nome: true },
      })
    : []
  const produtoMap = new Map(produtosTop.map(p => [p.id, p.nome]))

  const topProdutos: TopProduto[] = topVendasMes.map(v => ({
    produtoId: v.produtoId,
    produtoNome: produtoMap.get(v.produtoId) ?? "Produto",
    quantidadeVendida: Number(v._sum.quantidade ?? 0),
    receita: Number(v._sum.valorTotal ?? 0),
  }))

  const alertas: AlertaReposicao[] = estoques
    .filter((e) => Number(e.quantidade) <= Number(e.minimo))
    .map((e) => ({
      produtoId: e.produtoId,
      produtoNome: e.produto.nome,
      mercadoId: e.mercadoId,
      mercadoNome: e.mercado.nome,
      quantidadeAtual: Number(e.quantidade),
      minimoConfigurado: Number(e.minimo),
    }))

  const metrics: DashboardMetrics = {
    totalVendasHoje: Number(vendasHoje._sum.valorTotal ?? 0),
    totalVendasMes: Number(vendasMes._sum.valorTotal ?? 0),
    mercadosAtivos,
    alertasReposicao: alertas.length,
    pedidosPendentes,
    receitaMes: Number(receitaMes._sum.valor ?? 0),
  }

  return NextResponse.json({ data: { metrics, alertas, topProdutos } })
}
