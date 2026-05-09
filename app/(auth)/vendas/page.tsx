"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import {
  ShoppingBag, Plus, Store, Package, TrendingUp,
  DollarSign, BarChart3, Filter, Search, Calendar, CreditCard, X,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Badge, Input, Label, Skeleton,
} from "@/components/ui/index"
import { Dialog, Select } from "@/components/ui/forms"
import { ResponsiveTable, type Column } from "@/components/ui/responsive-table"
import { LoadingOverlay } from "@/components/ui/loading-overlay"
import { toast } from "sonner"
import { formatCurrency, formatDate } from "@/lib/utils"

interface Produto { id: string; nome: string; sku?: string | null; categoria?: string | null; precoVenda: number; codigoBarras?: string | null }
interface Mercado { id: string; nome: string; tipo: string; condominio?: string | null }
interface Conta { id: string; nome: string; tipo: string }
interface VendaItem {
  id: string
  quantidade: number
  valorUnitario: number
  desconto: number
  valorTotal: number
  canal: string
  formaPagamento: string
  loteConsumido?: string | null
  createdAt: string
  produto: { id: string; nome: string; sku?: string | null; categoria?: string | null }
  mercado: { id: string; nome: string; tipo: string; condominio?: string | null }
  conta?: { id: string; nome: string; tipo: string } | null
}
interface Metricas { receita: number; desconto: number; unidades: number; transacoes: number }

const CANAL_CONFIG: Record<string, { label: string; variant: "secondary" | "success" | "warning" }> = {
  AUTONOMO: { label: "Autônomo", variant: "secondary" },
  IFOOD: { label: "iFood", variant: "warning" },
  MERCADO_LIVRE: { label: "ML", variant: "success" },
}

const PAGAMENTO_LABEL: Record<string, string> = {
  PIX: "PIX",
  CARTAO_DEBITO: "Débito",
  CARTAO_CREDITO: "Crédito",
}

function api(path: string, opts?: RequestInit) {
  return fetch(path, { headers: { "Content-Type": "application/json" }, ...opts }).then(r => r.json())
}

export default function VendasPage() {
  const qc = useQueryClient()
  const searchParams = useSearchParams()
  const modoSelf = searchParams.get("modo") === "self"

  const [filtroMercado, setFiltroMercado] = useState("")
  const [filtroDe, setFiltroDe] = useState("")
  const [filtroAte, setFiltroAte] = useState("")
  const [busca, setBusca] = useState("")
  const [page, setPage] = useState(1)

  const [openNova, setOpenNova] = useState(modoSelf)
  const [mercadoId, setMercadoId] = useState("")
  const [produtoId, setProdutoId] = useState("")
  const [quantidade, setQuantidade] = useState("1")
  const [valorUnitario, setValorUnitario] = useState("")
  const [desconto, setDesconto] = useState("")
  const [canal, setCanal] = useState("AUTONOMO")
  const [formaPagamento, setFormaPagamento] = useState<"PIX" | "CARTAO_DEBITO" | "CARTAO_CREDITO">("PIX")
  const [contaId, setContaId] = useState("")
  const [produtoSearch, setProdutoSearch] = useState("")

  const queryParams = new URLSearchParams({
    ...(filtroMercado ? { mercadoId: filtroMercado } : {}),
    ...(filtroDe ? { de: filtroDe } : {}),
    ...(filtroAte ? { ate: filtroAte } : {}),
    page: String(page),
  })

  const { data, isLoading } = useQuery<{ data: VendaItem[]; total: number; pages: number; metricas: Metricas }>({
    queryKey: ["vendas", filtroMercado, filtroDe, filtroAte, page],
    queryFn: () => api(`/api/vendas?${queryParams}`),
    placeholderData: prev => prev,
  })

  const { data: mercadosData } = useQuery<{ data: Mercado[] }>({
    queryKey: ["mercados"],
    queryFn: () => api("/api/mercados"),
  })

  const { data: produtosData } = useQuery<{ data: Produto[] }>({
    queryKey: ["produtos"],
    queryFn: () => api("/api/produtos"),
    enabled: openNova,
  })

  const { data: contasData } = useQuery<{ data: Conta[] }>({
    queryKey: ["contas"],
    queryFn: () => api("/api/contas"),
    enabled: openNova && !modoSelf,
  })

  const criarVenda = useMutation({
    mutationFn: (body: Record<string, unknown>) => api("/api/vendas", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Venda registrada!")
      qc.invalidateQueries({ queryKey: ["vendas"] })
      qc.invalidateQueries({ queryKey: ["estoque"] })
      qc.invalidateQueries({ queryKey: ["transacoes"] })
      resetForm()
      if (!modoSelf) setOpenNova(false)
    },
    onError: (e: Error) => toast.error(e.message ?? "Erro ao registrar venda"),
  })

  function resetForm() {
    setMercadoId(modoSelf ? mercadoId : "")
    setProdutoId(""); setQuantidade("1"); setValorUnitario(""); setDesconto("")
    setCanal("AUTONOMO"); setFormaPagamento("PIX"); setProdutoSearch("")
    if (!modoSelf) setContaId("")
  }

  const vendas = data?.data ?? []
  const metricas = data?.metricas ?? { receita: 0, desconto: 0, unidades: 0, transacoes: 0 }
  const totalPages = data?.pages ?? 1
  const mercados = mercadosData?.data ?? []
  const produtos = produtosData?.data ?? []
  const contas = contasData?.data ?? []

  // Pré-seleciona primeiro mercado em modo self
  useEffect(() => {
    if (modoSelf && !mercadoId && mercados.length > 0) {
      setMercadoId(mercados.find(m => m.tipo === "MERCADO")?.id ?? mercados[0].id)
    }
  }, [modoSelf, mercadoId, mercados])

  const produtosFiltrados = produtos.filter(p =>
    !produtoSearch ||
    p.nome.toLowerCase().includes(produtoSearch.toLowerCase()) ||
    (p.sku ?? "").toLowerCase().includes(produtoSearch.toLowerCase()) ||
    (p.codigoBarras ?? "").includes(produtoSearch)
  )

  const produtoSelecionado = produtos.find(p => p.id === produtoId)

  function selecionarProduto(p: Produto) {
    setProdutoId(p.id)
    setProdutoSearch(p.nome)
    setValorUnitario(String(p.precoVenda))
  }

  const vendasFiltradas = vendas.filter(v =>
    !busca ||
    v.produto.nome.toLowerCase().includes(busca.toLowerCase()) ||
    v.mercado.nome.toLowerCase().includes(busca.toLowerCase())
  )

  const subtotal = quantidade && valorUnitario ? parseFloat(quantidade) * parseFloat(valorUnitario) : 0
  const descontoNum = desconto ? Math.max(0, parseFloat(desconto)) : 0
  const total = Math.max(0, subtotal - descontoNum)

  function submit() {
    if (!mercadoId || !produtoId || !quantidade || !valorUnitario) {
      toast.error("Preencha mercado, produto, quantidade e valor")
      return
    }
    criarVenda.mutate({
      mercadoId,
      produtoId,
      quantidade: parseFloat(quantidade),
      valorUnitario: parseFloat(valorUnitario),
      desconto: descontoNum,
      canal,
      formaPagamento,
      ...(contaId ? { contaId } : {}),
    })
  }

  const columns: Column<VendaItem>[] = [
    {
      key: "produto",
      header: "Produto",
      cell: v => (
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center shrink-0">
            <Package className="w-3.5 h-3.5 text-muted-foreground" />
          </div>
          <div>
            <span className="text-sm font-medium text-foreground block">{v.produto.nome}</span>
            {v.produto.sku && <span className="text-[11px] font-mono text-muted-foreground">{v.produto.sku}</span>}
          </div>
        </div>
      ),
    },
    {
      key: "mercado",
      header: "Mercado",
      cell: v => (
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Store className="w-3.5 h-3.5 shrink-0" />
          <span>{v.mercado.nome}</span>
          {v.mercado.condominio && <span className="text-xs">· {v.mercado.condominio}</span>}
        </div>
      ),
    },
    {
      key: "canal",
      header: "Canal",
      cell: v => {
        const c = CANAL_CONFIG[v.canal] ?? CANAL_CONFIG.AUTONOMO
        return <Badge variant={c.variant} className="text-xs">{c.label}</Badge>
      },
    },
    {
      key: "pagamento",
      header: "Pgto",
      cell: v => (
        <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
          <CreditCard className="w-3 h-3" />
          {PAGAMENTO_LABEL[v.formaPagamento] ?? v.formaPagamento}
        </span>
      ),
    },
    { key: "qtd", header: "Qtd", className: "text-right", cell: v => <span className="text-muted-foreground font-medium">{Number(v.quantidade)}</span>, hideMobile: true },
    { key: "unit", header: "Unit.", className: "text-right", cell: v => <span className="text-muted-foreground">{formatCurrency(Number(v.valorUnitario))}</span>, hideMobile: true },
    { key: "total", header: "Total", className: "text-right", cell: v => <span className="font-semibold text-foreground">{formatCurrency(Number(v.valorTotal))}</span> },
    { key: "data", header: "Data", className: "text-right", cell: v => <span className="text-xs text-muted-foreground">{formatDate(v.createdAt)}</span>, hideMobile: true },
  ]

  return (
    <div className="p-4 sm:p-8 max-w-[1600px] mx-auto space-y-6">
      <LoadingOverlay active={criarVenda.isPending} label="Registrando venda..." />

      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Vendas</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Histórico e registro de vendas por mercado</p>
        </div>
        <Button
          size="touch"
          onClick={() => { resetForm(); setOpenNova(true) }}
          className="gap-2 shadow-lg shadow-primary/20"
        >
          <Plus className="w-4 h-4" />Registrar Venda
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-success/15 flex items-center justify-center shrink-0">
              <DollarSign className="w-5 h-5 text-success" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Receita</p>
              <p className="text-xl font-bold text-foreground">{formatCurrency(metricas.receita)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Unidades</p>
              <p className="text-xl font-bold text-foreground">{metricas.unidades}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-accent/15 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5 text-accent" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Transações</p>
              <p className="text-xl font-bold text-foreground">{metricas.transacoes}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Produto ou mercado..." className="pl-9 w-full sm:w-52" />
        </div>
        <Select value={filtroMercado} onChange={e => { setFiltroMercado(e.target.value); setPage(1) }} className="w-full sm:w-48">
          <option value="">Todos os mercados</option>
          {mercados.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </Select>
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-muted-foreground" />
          <Input type="date" value={filtroDe} onChange={e => { setFiltroDe(e.target.value); setPage(1) }} className="w-36" />
          <span className="text-muted-foreground text-sm">–</span>
          <Input type="date" value={filtroAte} onChange={e => { setFiltroAte(e.target.value); setPage(1) }} className="w-36" />
        </div>
        {(filtroMercado || filtroDe || filtroAte) && (
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-muted-foreground"
            onClick={() => { setFiltroMercado(""); setFiltroDe(""); setFiltroAte(""); setPage(1) }}>
            <Filter className="w-3.5 h-3.5" />Limpar filtros
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0 sm:p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">{[1,2,3,4,5].map(i => <Skeleton key={i} className="h-12 rounded-lg" />)}</div>
          ) : vendasFiltradas.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <ShoppingBag className="w-10 h-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                {busca || filtroMercado || filtroDe || filtroAte ? "Nenhuma venda no filtro" : "Nenhuma venda registrada"}
              </p>
              <Button variant="outline" size="touch" onClick={() => { resetForm(); setOpenNova(true) }} className="gap-1.5">
                <Plus className="w-4 h-4" />Registrar venda
              </Button>
            </div>
          ) : (
            <div className="p-3 sm:p-0">
              <ResponsiveTable
                columns={columns}
                rows={vendasFiltradas}
                rowKey={v => v.id}
              />
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-border">
                  <p className="text-xs text-muted-foreground">Página {page} de {totalPages}</p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Anterior</Button>
                    <Button variant="outline" size="sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Próxima</Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={openNova}
        onClose={() => { if (!modoSelf) setOpenNova(false) }}
        title={modoSelf ? "Self-Checkout" : "Registrar Venda"}
        className="max-w-xl"
      >
        <div className="space-y-4">
          {!modoSelf && (
            <div className="space-y-1.5">
              <Label htmlFor="venda-mercado">Mercado *</Label>
              <Select id="venda-mercado" size="touch" value={mercadoId} onChange={e => setMercadoId(e.target.value)}>
                <option value="">Selecione o mercado...</option>
                {mercados.filter(m => m.tipo === "MERCADO").map(m => (
                  <option key={m.id} value={m.id}>{m.nome}{m.condominio ? ` — ${m.condominio}` : ""}</option>
                ))}
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="venda-produto">Produto *</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <Input
                id="venda-produto"
                size="touch"
                autoFocus
                value={produtoSearch}
                onChange={e => { setProdutoSearch(e.target.value); if (!e.target.value) { setProdutoId(""); setValorUnitario("") } }}
                placeholder="Buscar produto, SKU ou código de barras..."
                className="pl-10"
              />
            </div>
            {produtoSearch && !produtoId && produtosFiltrados.length > 0 && (
              <div className="border border-border rounded-xl bg-card shadow-lg max-h-56 overflow-y-auto">
                {produtosFiltrados.slice(0, 8).map(p => (
                  <button
                    key={p.id}
                    type="button"
                    className="w-full flex items-center gap-2.5 px-3 py-3 hover:bg-muted/50 text-left transition-colors min-h-11"
                    onClick={() => selecionarProduto(p)}
                  >
                    <Package className="w-4 h-4 text-muted-foreground shrink-0" />
                    <span className="text-sm flex-1">{p.nome}</span>
                    <span className="text-sm text-success font-semibold">{formatCurrency(p.precoVenda)}</span>
                  </button>
                ))}
              </div>
            )}
            {produtoId && produtoSelecionado && (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-primary/10 border border-primary/20">
                <Package className="w-4 h-4 text-primary shrink-0" />
                <span className="text-sm font-medium flex-1">{produtoSelecionado.nome}</span>
                <button
                  type="button"
                  aria-label="Remover produto"
                  onClick={() => { setProdutoId(""); setProdutoSearch(""); setValorUnitario("") }}
                  className="text-muted-foreground hover:text-foreground h-8 w-8 inline-flex items-center justify-center rounded-md hover:bg-muted"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="venda-qtd">Quantidade *</Label>
              <Input id="venda-qtd" size="touch" type="number" min="0.001" step="0.001" value={quantidade} onChange={e => setQuantidade(e.target.value)} placeholder="1" />
              <div className="flex gap-1.5">
                {[1, 2, 3, 5].map(q => (
                  <button key={q} type="button" onClick={() => setQuantidade(String(q))}
                    className={`px-3 py-1 rounded text-xs border transition-colors min-h-8 ${quantidade === String(q) ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted"}`}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="venda-unit">Valor unitário (R$) *</Label>
              <Input id="venda-unit" size="touch" type="number" min="0.01" step="0.01" value={valorUnitario} onChange={e => setValorUnitario(e.target.value)} placeholder="0,00" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Forma de pagamento *</Label>
            <div className="grid grid-cols-3 gap-2">
              {(["PIX", "CARTAO_DEBITO", "CARTAO_CREDITO"] as const).map(fp => (
                <button
                  key={fp}
                  type="button"
                  onClick={() => setFormaPagamento(fp)}
                  className={`h-11 rounded-lg border text-sm font-medium transition-colors ${
                    formaPagamento === fp
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  {PAGAMENTO_LABEL[fp]}
                </button>
              ))}
            </div>
          </div>

          {!modoSelf && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="venda-desconto">Desconto (R$)</Label>
                  <Input id="venda-desconto" size="touch" type="number" min="0" step="0.01" value={desconto} onChange={e => setDesconto(e.target.value)} placeholder="0,00" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="venda-canal">Canal</Label>
                  <Select id="venda-canal" size="touch" value={canal} onChange={e => setCanal(e.target.value)}>
                    <option value="AUTONOMO">Autônomo</option>
                    <option value="IFOOD">iFood</option>
                    <option value="MERCADO_LIVRE">Mercado Livre</option>
                  </Select>
                </div>
              </div>

              {contas.length > 0 && (
                <div className="space-y-1.5">
                  <Label htmlFor="venda-conta">Conta financeira</Label>
                  <Select id="venda-conta" size="touch" value={contaId} onChange={e => setContaId(e.target.value)}>
                    <option value="">Padrão (primeira conta ativa)</option>
                    {contas.map(c => <option key={c.id} value={c.id}>{c.nome} ({c.tipo})</option>)}
                  </Select>
                </div>
              )}
            </>
          )}

          <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="text-foreground">{formatCurrency(subtotal)}</span>
            </div>
            {descontoNum > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Desconto</span>
                <span className="text-destructive">- {formatCurrency(descontoNum)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-1.5">
              <span className="font-semibold text-foreground">Total</span>
              <span className="font-bold text-success text-lg">{formatCurrency(total)}</span>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-2 sticky bottom-0 bg-card pt-2">
            {!modoSelf && (
              <Button variant="outline" size="touch" className="flex-1" onClick={() => setOpenNova(false)}>
                Cancelar
              </Button>
            )}
            <Button
              variant="success"
              size="touch"
              className="flex-1"
              disabled={!produtoId || !quantidade || !valorUnitario || criarVenda.isPending}
              onClick={submit}
            >
              {criarVenda.isPending ? "Salvando..." : modoSelf ? `Pagar ${formatCurrency(total)}` : "Confirmar Venda"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
