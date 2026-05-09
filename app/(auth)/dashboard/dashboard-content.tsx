"use client"

import { useQuery } from "@tanstack/react-query"
import { TrendingUp, DollarSign, Store, AlertTriangle, ShoppingCart, Package, ArrowUpRight, Trophy, Medal } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/index"
import { Skeleton } from "@/components/ui/index"
import { formatCurrency } from "@/lib/utils"
import type { DashboardMetrics, AlertaReposicao, TopProduto } from "@/types"

interface DashboardData { metrics: DashboardMetrics; alertas: AlertaReposicao[]; topProdutos: TopProduto[] }

function MetricCard({ label, value, icon: Icon, trend, color }: { label: string; value: string; icon: React.ElementType; trend?: string; color: string }) {
  return (
    <Card className="relative overflow-hidden group hover:border-slate-700 transition-colors">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">{label}</p>
            <p className="text-2xl font-bold text-foreground">{value}</p>
            {trend && <p className="text-xs text-success mt-1 flex items-center gap-0.5"><ArrowUpRight className="w-3 h-3" />{trend}</p>}
          </div>
          <div className={`flex items-center justify-center w-10 h-10 rounded-xl ${color}`}>
            <Icon className="w-5 h-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

const MEDALHAS = [Trophy, Medal, Medal]
const MEDALHA_CORES = ["text-yellow-400", "text-slate-400", "text-amber-600"]

function TopProdutosCard({ topProdutos }: { topProdutos: TopProduto[] }) {
  if (topProdutos.length === 0) return null
  const maxReceita = topProdutos[0]?.receita ?? 1

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Trophy className="w-4 h-4 text-yellow-400" />
          Top produtos do mês
          <Badge variant="secondary" className="ml-1 text-xs">{topProdutos.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-hidden rounded-b-xl">
          {topProdutos.map((p, i) => {
            const Icone = MEDALHAS[i] ?? Package
            const barWidth = Math.round((p.receita / maxReceita) * 100)
            return (
              <div key={p.produtoId} className={`flex items-center gap-4 px-6 py-3.5 ${i < topProdutos.length - 1 ? "border-b border-border" : ""}`}>
                <div className="w-6 flex items-center justify-center shrink-0">
                  {i < 3
                    ? <Icone className={`w-4 h-4 ${MEDALHA_CORES[i]}`} />
                    : <span className="text-xs font-bold text-muted-foreground">{i + 1}</span>
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{p.produtoNome}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full bg-primary/50" style={{ width: `${barWidth}%` }} />
                    </div>
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">{p.quantidadeVendida} un.</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold text-foreground">{formatCurrency(p.receita)}</p>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

export function DashboardContent() {
  const { data, isLoading } = useQuery<{ data: DashboardData }>({
    queryKey: ["dashboard"],
    queryFn: () => fetch("/api/financeiro/dashboard").then(r => r.json()),
    refetchInterval: 60_000,
  })

  const metrics = data?.data?.metrics
  const alertas = data?.data?.alertas ?? []
  const topProdutos = data?.data?.topProdutos ?? []

  if (isLoading) return (
    <div className="p-8 space-y-6">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
      </div>
    </div>
  )

  return (
    <div className="p-8 space-y-8 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Visão geral da sua operação em tempo real</p>
        </div>
        <Badge variant="info" className="text-xs px-3 py-1">
          Atualiza a cada 60s
        </Badge>
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <MetricCard label="Vendas hoje" value={formatCurrency(metrics?.totalVendasHoje ?? 0)} icon={TrendingUp} color="bg-primary/10 text-primary" />
        <MetricCard label="Vendas no mês" value={formatCurrency(metrics?.totalVendasMes ?? 0)} icon={DollarSign} trend="+12% vs mês anterior" color="bg-success/10 text-success" />
        <MetricCard label="Receita do mês" value={formatCurrency(metrics?.receitaMes ?? 0)} icon={DollarSign} color="bg-accent/10 text-accent" />
        <MetricCard label="Mercados ativos" value={String(metrics?.mercadosAtivos ?? 0)} icon={Store} color="bg-purple-500/10 text-purple-400" />
        <MetricCard label="Alertas de reposição" value={String(metrics?.alertasReposicao ?? 0)} icon={AlertTriangle} color={metrics?.alertasReposicao ? "bg-warning/10 text-warning" : "bg-muted text-muted-foreground"} />
        <MetricCard label="Pedidos pendentes" value={String(metrics?.pedidosPendentes ?? 0)} icon={ShoppingCart} color="bg-primary/10 text-primary" />
      </div>

      {/* Top produtos + alertas lado a lado em telas grandes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TopProdutosCard topProdutos={topProdutos} />

        {/* Alertas reposição */}
        {alertas.length > 0 && (
          <Card className="border-warning/30">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2 text-warning">
                <AlertTriangle className="w-4 h-4" />
                Produtos para repor <Badge variant="warning" className="ml-1">{alertas.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-hidden rounded-b-xl">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-t border-border bg-muted/30">
                      <th className="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Produto</th>
                      <th className="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Mercado</th>
                      <th className="text-right px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Atual</th>
                      <th className="text-right px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Mín.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {alertas.slice(0, 6).map((a, i) => (
                      <tr key={`${a.produtoId}-${a.mercadoId}`} className={i < Math.min(alertas.length, 6) - 1 ? "border-b border-border" : ""}>
                        <td className="px-6 py-3.5 font-medium text-foreground">
                          <div className="flex items-center gap-2">
                            <Package className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            <span className="truncate max-w-[140px]">{a.produtoNome}</span>
                          </div>
                        </td>
                        <td className="px-6 py-3.5 text-muted-foreground text-xs">{a.mercadoNome}</td>
                        <td className="px-6 py-3.5 text-right font-semibold text-warning">{a.quantidadeAtual}</td>
                        <td className="px-6 py-3.5 text-right text-muted-foreground">{a.minimoConfigurado}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {alertas.length > 6 && (
                  <div className="px-6 py-3 border-t border-border text-xs text-muted-foreground">
                    +{alertas.length - 6} produtos adicionais — <a href="/estoque" className="text-primary underline underline-offset-2">ver todos no estoque</a>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
