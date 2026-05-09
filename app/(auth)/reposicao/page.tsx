"use client"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  AlertTriangle, RefreshCw, ArrowRightLeft, ShoppingCart,
  Package, Warehouse, Store, CheckCircle2,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge, Skeleton } from "@/components/ui/index"
import { Select } from "@/components/ui/forms"

interface Mercado { id: string; nome: string }
interface AlertaReposicao {
  id: string
  mercado: { id: string; nome: string }
  produto: { id: string; nome: string; sku?: string | null; unidade: string }
  quantidade: number
  minimo: number
  deficit: number
  ruptura: boolean
  sugestao: "TRANSFERENCIA" | "COMPRA"
  cdsDisponiveis: { quantidade: number; mercado: { id: string; nome: string } }[]
  fornecedor: {
    id: string; nome: string
    precoCusto?: number | null
    leadTimeDias?: number | null
  } | null
}

function api(path: string) {
  return fetch(path, { headers: { "Content-Type": "application/json" } }).then(r => r.json())
}

export default function ReposicaoPage() {
  const router = useRouter()
  const [mercadoId, setMercadoId] = useState("")

  const { data: alertasData, isLoading, refetch } = useQuery<{ data: AlertaReposicao[] }>({
    queryKey: ["reposicao", mercadoId],
    queryFn: () => api(`/api/reposicao${mercadoId ? `?mercadoId=${mercadoId}` : ""}`),
    refetchInterval: 60_000,
  })

  const { data: mercadosData } = useQuery<{ data: Mercado[] }>({
    queryKey: ["mercados-pdv"],
    queryFn: () => api("/api/mercados?tipo=MERCADO"),
  })

  const alertas = alertasData?.data ?? []
  const mercados = mercadosData?.data ?? []

  const rupturas = alertas.filter(a => a.ruptura)
  const acabando = alertas.filter(a => !a.ruptura)
  const transferencias = alertas.filter(a => a.sugestao === "TRANSFERENCIA")
  const compras = alertas.filter(a => a.sugestao === "COMPRA")

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Reposição</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Produtos abaixo do estoque mínimo</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => refetch()}>
            <RefreshCw className="w-3.5 h-3.5" />Atualizar
          </Button>
        </div>
      </div>

      {/* Filtro por mercado */}
      <div className="flex items-center gap-3">
        <Store className="w-4 h-4 text-muted-foreground" />
        <Select value={mercadoId} onChange={e => setMercadoId(e.target.value)} className="w-48">
          <option value="">Todos os mercados</option>
          {mercados.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
      ) : alertas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <CheckCircle2 className="w-12 h-12 text-success/50" />
          <p className="text-sm font-medium text-foreground">Tudo em ordem!</p>
          <p className="text-xs text-muted-foreground">Nenhum produto abaixo do estoque mínimo</p>
        </div>
      ) : (
        <>
          {/* Resumo */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="border-destructive/20 bg-destructive/5">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-destructive/20 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4 text-destructive" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Ruptura</p>
                  <p className="text-2xl font-bold text-destructive">{rupturas.length}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="border-warning/20 bg-warning/5">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-warning/20 flex items-center justify-center shrink-0">
                  <Package className="w-4 h-4 text-warning" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Acabando</p>
                  <p className="text-2xl font-bold text-warning">{acabando.length}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary/20 flex items-center justify-center shrink-0">
                  <ArrowRightLeft className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Transferir do CD</p>
                  <p className="text-2xl font-bold text-foreground">{transferencias.length}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-accent/20 flex items-center justify-center shrink-0">
                  <ShoppingCart className="w-4 h-4 text-accent" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Comprar</p>
                  <p className="text-2xl font-bold text-foreground">{compras.length}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Rupturas primeiro */}
          {rupturas.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-destructive mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />Ruptura — estoque zerado
              </h2>
              <div className="space-y-2">
                {rupturas.map(a => (
                  <AlertaCard key={a.id} alerta={a} onTransferir={() => router.push("/transferencias")} onComprar={() => router.push("/compras")} />
                ))}
              </div>
            </div>
          )}

          {/* Acabando */}
          {acabando.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-warning mb-3 flex items-center gap-2">
                <Package className="w-4 h-4" />Acabando — abaixo do mínimo
              </h2>
              <div className="space-y-2">
                {acabando.map(a => (
                  <AlertaCard key={a.id} alerta={a} onTransferir={() => router.push("/transferencias")} onComprar={() => router.push("/compras")} />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function AlertaCard({
  alerta,
  onTransferir,
  onComprar,
}: {
  alerta: AlertaReposicao
  onTransferir: () => void
  onComprar: () => void
}) {
  const cdPrincipal = alerta.cdsDisponiveis[0]

  return (
    <Card className={alerta.ruptura ? "border-destructive/30 bg-destructive/5" : "border-warning/20 bg-warning/5"}>
      <CardContent className="p-4">
        <div className="flex items-start gap-4">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${alerta.ruptura ? "bg-destructive/20" : "bg-warning/20"}`}>
            <Package className={`w-4 h-4 ${alerta.ruptura ? "text-destructive" : "text-warning"}`} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-foreground">{alerta.produto.nome}</p>
                <p className="text-xs text-muted-foreground">{alerta.mercado.nome}</p>
              </div>
              <div className="text-right shrink-0">
                <p className={`text-lg font-bold ${alerta.ruptura ? "text-destructive" : "text-warning"}`}>
                  {alerta.quantidade} {alerta.produto.unidade}
                </p>
                <p className="text-xs text-muted-foreground">mín: {alerta.minimo} {alerta.produto.unidade}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 mt-3 flex-wrap">
              {/* Sugestão */}
              {alerta.sugestao === "TRANSFERENCIA" && cdPrincipal ? (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/20 text-xs">
                  <Warehouse className="w-3.5 h-3.5 text-primary" />
                  <span className="text-primary font-medium">
                    CD tem {cdPrincipal.quantidade} {alerta.produto.unidade} — transferir {alerta.deficit} {alerta.produto.unidade} de {cdPrincipal.mercado.nome}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent/10 border border-accent/20 text-xs">
                  <ShoppingCart className="w-3.5 h-3.5 text-accent" />
                  <span className="text-accent font-medium">
                    CD sem estoque — comprar{alerta.fornecedor ? ` de ${alerta.fornecedor.nome}` : ""}
                    {alerta.fornecedor?.leadTimeDias ? ` (${alerta.fornecedor.leadTimeDias}d lead time)` : ""}
                  </span>
                </div>
              )}

              {alerta.produto.sku && (
                <span className="text-xs text-muted-foreground font-mono">{alerta.produto.sku}</span>
              )}
            </div>
          </div>

          {/* Ações */}
          <div className="flex flex-col gap-2 shrink-0">
            {alerta.sugestao === "TRANSFERENCIA" ? (
              <Button size="sm" className="gap-1.5 text-xs" onClick={onTransferir}>
                <ArrowRightLeft className="w-3.5 h-3.5" />Transferir
              </Button>
            ) : (
              <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={onComprar}>
                <ShoppingCart className="w-3.5 h-3.5" />Comprar
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
