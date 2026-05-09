"use client"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  ShoppingCart, Plus, Truck, Package, CalendarDays,
  ChevronDown, ChevronUp, Trash2, CheckCheck, Clock, Ban,
  AlertTriangle, FileText,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge, Input, Label, Skeleton, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/index"
import { Dialog, Select, Textarea } from "@/components/ui/forms"
import { PaywallGate } from "@/components/paywall/paywall-gate"
import { toast } from "sonner"
import { formatCurrency, formatDate } from "@/lib/utils"

interface Produto { id: string; nome: string; sku?: string; unidade: string }
interface Fornecedor { id: string; nome: string; cnpj?: string | null }
interface OrdemItem {
  id: string
  produtoId: string
  quantidade: number
  valorUnitario: number
  valorTotal: number
  quantidadeRecebida?: number | null
  lote?: string | null
  dataValidade?: string | null
  avarias?: string | null
  produto: Produto
}
interface Ordem {
  id: string
  status: string
  total: number
  observacao?: string | null
  previsaoEntrega?: string | null
  recebidaEm?: string | null
  createdAt: string
  fornecedor: Fornecedor
  itens: OrdemItem[]
}

type StatusOrdem = "RASCUNHO" | "ENVIADA" | "PARCIAL" | "RECEBIDA" | "CANCELADA"

const STATUS_CONFIG: Record<StatusOrdem, { label: string; variant: "secondary" | "warning" | "success" | "destructive"; icon: React.ReactNode }> = {
  RASCUNHO: { label: "Rascunho", variant: "secondary", icon: <FileText className="w-3 h-3" /> },
  ENVIADA: { label: "Enviada", variant: "warning", icon: <Clock className="w-3 h-3" /> },
  PARCIAL: { label: "Parcial", variant: "warning", icon: <Package className="w-3 h-3" /> },
  RECEBIDA: { label: "Recebida", variant: "success", icon: <CheckCheck className="w-3 h-3" /> },
  CANCELADA: { label: "Cancelada", variant: "destructive", icon: <Ban className="w-3 h-3" /> },
}

function api(path: string, opts?: RequestInit) {
  return fetch(path, { headers: { "Content-Type": "application/json" }, ...opts }).then(r => r.json())
}

const ITEM_VAZIO = { produtoId: "", quantidade: "", valorUnitario: "" }

export default function ComprasPage() {
  const qc = useQueryClient()
  const [filtroStatus, setFiltroStatus] = useState("")
  const [openCriar, setOpenCriar] = useState(false)
  const [openReceber, setOpenReceber] = useState<Ordem | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Ordem | null>(null)
  const [expandida, setExpandida] = useState<string | null>(null)

  // Formulário nova ordem
  const [fornecedorId, setFornecedorId] = useState("")
  const [observacao, setObservacao] = useState("")
  const [previsaoEntrega, setPrevisaoEntrega] = useState("")
  const [itens, setItens] = useState([{ ...ITEM_VAZIO }])

  // Recebimento
  const [mercadoId, setMercadoId] = useState("")
  // Per-item receiving: { itemId -> { qtd, lote, validade, avarias } }
  const [recebimentoItens, setRecebimentoItens] = useState<Record<string, { qtd: string; lote: string; validade: string; avarias: string }>>({})

  function initRecebimento(ordem: Ordem) {
    const init: Record<string, { qtd: string; lote: string; validade: string; avarias: string }> = {}
    ordem.itens.forEach(item => {
      init[item.id] = {
        qtd: String(item.quantidade),
        lote: "",
        validade: "",
        avarias: "",
      }
    })
    setRecebimentoItens(init)
    setMercadoId("")
    setOpenReceber(ordem)
  }

  function updateRecebimentoItem(itemId: string, field: string, value: string) {
    setRecebimentoItens(prev => ({ ...prev, [itemId]: { ...prev[itemId], [field]: value } }))
  }

  const { data, isLoading } = useQuery<{ data: Ordem[] }>({
    queryKey: ["ordens-compra", filtroStatus],
    queryFn: () => api(`/api/ordens-compra${filtroStatus ? `?status=${filtroStatus}` : ""}`),
    placeholderData: prev => prev,
  })

  const { data: fornecedoresData } = useQuery<{ data: Fornecedor[] }>({
    queryKey: ["fornecedores"],
    queryFn: () => api("/api/fornecedores"),
  })

  const { data: produtosData } = useQuery<{ data: Produto[] }>({
    queryKey: ["produtos"],
    queryFn: () => api("/api/produtos"),
    enabled: openCriar,
  })

  const { data: mercadosData } = useQuery<{ data: { id: string; nome: string; tipo: string }[] }>({
    queryKey: ["mercados", "CD"],
    queryFn: () => api("/api/mercados?tipo=CD"),
    enabled: !!openReceber,
  })

  const criar = useMutation({
    mutationFn: (body: any) => api("/api/ordens-compra", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Ordem criada!")
      qc.invalidateQueries({ queryKey: ["ordens-compra"] })
      resetForm()
      setOpenCriar(false)
    },
  })

  const atualizarStatus = useMutation({
    mutationFn: ({ id, body }: { id: string; body: any }) =>
      api(`/api/ordens-compra?id=${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Ordem atualizada!")
      qc.invalidateQueries({ queryKey: ["ordens-compra"] })
      qc.invalidateQueries({ queryKey: ["estoque"] })
      setOpenReceber(null)
    },
  })

  const excluir = useMutation({
    mutationFn: (id: string) => api(`/api/ordens-compra?id=${id}`, { method: "DELETE" }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Ordem excluída")
      qc.invalidateQueries({ queryKey: ["ordens-compra"] })
      setConfirmDelete(null)
    },
  })

  function resetForm() {
    setFornecedorId("")
    setObservacao("")
    setPrevisaoEntrega("")
    setItens([{ ...ITEM_VAZIO }])
  }

  function addItem() {
    setItens(prev => [...prev, { ...ITEM_VAZIO }])
  }

  function updateItem(idx: number, key: string, value: string) {
    setItens(prev => prev.map((it, i) => i === idx ? { ...it, [key]: value } : it))
  }

  function removeItem(idx: number) {
    setItens(prev => prev.filter((_, i) => i !== idx))
  }

  function totalOrdem() {
    return itens.reduce((sum, it) => {
      const q = parseFloat(it.quantidade) || 0
      const v = parseFloat(it.valorUnitario) || 0
      return sum + q * v
    }, 0)
  }

  function submitCriar() {
    const payload = {
      fornecedorId,
      observacao: observacao || undefined,
      previsaoEntrega: previsaoEntrega || undefined,
      itens: itens
        .filter(it => it.produtoId && it.quantidade && it.valorUnitario)
        .map(it => ({
          produtoId: it.produtoId,
          quantidade: parseFloat(it.quantidade),
          valorUnitario: parseFloat(it.valorUnitario),
        })),
    }
    criar.mutate(payload)
  }

  const ordens = data?.data ?? []
  const fornecedores = fornecedoresData?.data ?? []
  const produtos = produtosData?.data ?? []
  const mercados = mercadosData?.data ?? []

  const podeEnviar = (o: Ordem) => o.status === "RASCUNHO"
  const podeReceber = (o: Ordem) => ["ENVIADA", "PARCIAL"].includes(o.status)
  const podeCancelar = (o: Ordem) => ["RASCUNHO", "ENVIADA"].includes(o.status)
  const podeExcluir = (o: Ordem) => o.status !== "RECEBIDA"

  return (
    <PaywallGate module="COMPRAS">
      <div className="p-8 max-w-[1600px] mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Compras</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Ordens de compra e recebimento de estoque</p>
          </div>
          <Button onClick={() => { resetForm(); setOpenCriar(true) }} className="gap-2 shadow-lg shadow-primary/20">
            <Plus className="w-4 h-4" />Nova Ordem
          </Button>
        </div>

        {/* Filtro por status */}
        <div className="flex gap-2 flex-wrap">
          {(["", "RASCUNHO", "ENVIADA", "PARCIAL", "RECEBIDA", "CANCELADA"] as (StatusOrdem | "")[]).map(s => (
            <button
              key={s}
              onClick={() => setFiltroStatus(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${filtroStatus === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}
            >
              {s === "" ? "Todas" : STATUS_CONFIG[s as StatusOrdem].label}
            </button>
          ))}
        </div>

        {/* Lista */}
        {isLoading ? (
          <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
        ) : ordens.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <ShoppingCart className="w-10 h-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              {filtroStatus ? `Nenhuma ordem com status "${STATUS_CONFIG[filtroStatus as StatusOrdem]?.label}"` : "Nenhuma ordem de compra cadastrada"}
            </p>
            {!filtroStatus && (
              <Button variant="outline" size="sm" onClick={() => { resetForm(); setOpenCriar(true) }} className="gap-1.5">
                <Plus className="w-3.5 h-3.5" />Criar ordem
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {ordens.map(o => {
              const cfg = STATUS_CONFIG[o.status as StatusOrdem]
              const aberta = expandida === o.id
              return (
                <Card key={o.id} className="transition-all hover:border-slate-700">
                  <CardContent className="p-0">
                    {/* Cabeçalho da ordem */}
                    <div
                      className="flex items-center gap-4 p-4 cursor-pointer"
                      onClick={() => setExpandida(aberta ? null : o.id)}
                    >
                      <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-muted shrink-0">
                        <ShoppingCart className="w-4 h-4 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-foreground">{o.fornecedor.nome}</span>
                          <Badge variant={cfg.variant} className="text-xs gap-1">
                            {cfg.icon}{cfg.label}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                          <span className="text-xs text-muted-foreground">{o.itens.length} item(ns)</span>
                          <span className="text-xs text-muted-foreground">·</span>
                          <span className="text-xs text-muted-foreground">{formatDate(o.createdAt)}</span>
                          {o.previsaoEntrega && (
                            <>
                              <span className="text-xs text-muted-foreground">·</span>
                              <span className="text-xs text-muted-foreground flex items-center gap-1">
                                <CalendarDays className="w-3 h-3" />Previsão: {formatDate(o.previsaoEntrega)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-foreground">{formatCurrency(Number(o.total))}</span>
                        {aberta ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                      </div>
                    </div>

                    {/* Itens expandidos */}
                    {aberta && (
                      <div className="border-t border-border">
                        <Table>
                          <TableHeader>
                            <TableRow className="hover:bg-transparent">
                              <TableHead>Produto</TableHead>
                              <TableHead className="text-right">Qtd</TableHead>
                              <TableHead className="text-right">Unit.</TableHead>
                              <TableHead className="text-right">Total</TableHead>
                              {o.status !== "RASCUNHO" && <TableHead className="text-right">Recebido</TableHead>}
                              {o.status === "RECEBIDA" && <TableHead>Lote / Validade</TableHead>}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {o.itens.map(item => (
                              <TableRow key={item.id}>
                                <TableCell>
                                  <span className="font-medium text-foreground">{item.produto.nome}</span>
                                  {item.produto.sku && <span className="ml-2 text-xs text-muted-foreground font-mono">{item.produto.sku}</span>}
                                </TableCell>
                                <TableCell className="text-right text-muted-foreground">{Number(item.quantidade)} {item.produto.unidade}</TableCell>
                                <TableCell className="text-right text-muted-foreground">{formatCurrency(Number(item.valorUnitario))}</TableCell>
                                <TableCell className="text-right font-medium">{formatCurrency(Number(item.valorTotal))}</TableCell>
                                {o.status !== "RASCUNHO" && (
                                  <TableCell className="text-right">
                                    {item.quantidadeRecebida != null
                                      ? <span className="text-success font-medium">{Number(item.quantidadeRecebida)}</span>
                                      : <span className="text-muted-foreground">—</span>}
                                  </TableCell>
                                )}
                                {o.status === "RECEBIDA" && (
                                  <TableCell>
                                    <div className="text-xs text-muted-foreground space-y-0.5">
                                      {item.lote && <div>Lote: <span className="font-mono text-foreground">{item.lote}</span></div>}
                                      {item.dataValidade && <div>Val: <span className="text-foreground">{formatDate(item.dataValidade)}</span></div>}
                                      {item.avarias && <div className="text-warning">Avarias: {item.avarias}</div>}
                                      {!item.lote && !item.dataValidade && !item.avarias && <span>—</span>}
                                    </div>
                                  </TableCell>
                                )}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>

                        {o.observacao && (
                          <div className="px-4 pb-3 pt-1">
                            <p className="text-xs text-muted-foreground">Obs: {o.observacao}</p>
                          </div>
                        )}

                        {/* Ações */}
                        <div className="flex items-center gap-2 p-4 pt-2 border-t border-border">
                          {podeEnviar(o) && (
                            <Button size="sm" variant="outline" className="gap-1.5 text-xs"
                              onClick={() => atualizarStatus.mutate({ id: o.id, body: { status: "ENVIADA" } })}>
                              <Truck className="w-3.5 h-3.5" />Marcar como enviada
                            </Button>
                          )}
                          {podeReceber(o) && (
                            <Button size="sm" className="gap-1.5 text-xs shadow-sm shadow-primary/20"
                              onClick={() => initRecebimento(o)}>
                              <CheckCheck className="w-3.5 h-3.5" />Receber estoque
                            </Button>
                          )}
                          {podeCancelar(o) && (
                            <Button size="sm" variant="outline" className="gap-1.5 text-xs text-muted-foreground"
                              onClick={() => atualizarStatus.mutate({ id: o.id, body: { status: "CANCELADA" } })}>
                              <Ban className="w-3.5 h-3.5" />Cancelar
                            </Button>
                          )}
                          {podeExcluir(o) && (
                            <Button size="sm" variant="ghost" className="gap-1.5 text-xs text-destructive ml-auto hover:bg-destructive/10"
                              onClick={() => setConfirmDelete(o)}>
                              <Trash2 className="w-3.5 h-3.5" />Excluir
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}

        {/* Modal criar ordem */}
        <Dialog open={openCriar} onClose={() => setOpenCriar(false)} title="Nova Ordem de Compra">
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            <div className="space-y-1.5">
              <Label>Fornecedor *</Label>
              <Select value={fornecedorId} onChange={e => setFornecedorId(e.target.value)}>
                <option value="">Selecione...</option>
                {fornecedores.map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Previsão de entrega</Label>
                <Input type="date" value={previsaoEntrega} onChange={e => setPrevisaoEntrega(e.target.value)} />
              </div>
            </div>

            {/* Itens */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Itens *</Label>
                <button onClick={addItem} className="text-xs text-primary hover:opacity-80 flex items-center gap-1">
                  <Plus className="w-3 h-3" />Adicionar item
                </button>
              </div>
              {itens.map((item, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_80px_100px_32px] gap-2 items-end">
                  <div className="space-y-1">
                    {idx === 0 && <span className="text-xs text-muted-foreground">Produto</span>}
                    <Select value={item.produtoId} onChange={e => updateItem(idx, "produtoId", e.target.value)}>
                      <option value="">Selecione...</option>
                      {produtos.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    {idx === 0 && <span className="text-xs text-muted-foreground">Qtd</span>}
                    <Input type="number" min="0.001" step="0.001" value={item.quantidade} onChange={e => updateItem(idx, "quantidade", e.target.value)} placeholder="0" />
                  </div>
                  <div className="space-y-1">
                    {idx === 0 && <span className="text-xs text-muted-foreground">Valor unit. (R$)</span>}
                    <Input type="number" min="0.01" step="0.01" value={item.valorUnitario} onChange={e => updateItem(idx, "valorUnitario", e.target.value)} placeholder="0,00" />
                  </div>
                  <button
                    onClick={() => removeItem(idx)}
                    disabled={itens.length === 1}
                    className="h-9 flex items-center justify-center text-muted-foreground hover:text-destructive disabled:opacity-30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <Label>Observação</Label>
              <Textarea value={observacao} onChange={e => setObservacao(e.target.value)} placeholder="Notas, condições, etc." rows={2} />
            </div>

            <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted">
              <span className="text-sm text-muted-foreground">Total estimado</span>
              <span className="font-bold text-foreground">{formatCurrency(totalOrdem())}</span>
            </div>

            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setOpenCriar(false)}>Cancelar</Button>
              <Button
                className="flex-1"
                disabled={!fornecedorId || itens.every(it => !it.produtoId) || criar.isPending}
                onClick={submitCriar}
              >
                {criar.isPending ? "Criando..." : "Criar Ordem"}
              </Button>
            </div>
          </div>
        </Dialog>

        {/* Modal receber estoque */}
        <Dialog open={!!openReceber} onClose={() => setOpenReceber(null)} title="Conferência de Recebimento">
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            <div className="flex items-start gap-3 p-3 rounded-lg bg-primary/10 border border-primary/20">
              <Package className="w-4 h-4 text-primary mt-0.5 shrink-0" />
              <p className="text-sm text-foreground">
                Confira quantidade, lote e validade de cada item. O estoque entrará no <strong>CD selecionado</strong>.
              </p>
            </div>

            {mercados.length === 0 ? (
              <div className="p-3 rounded-lg bg-warning/10 border border-warning/20 text-sm text-warning">
                Nenhum CD cadastrado. Crie um Centro de Distribuição em <strong>Mercados</strong> antes de receber estoque.
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>Centro de Distribuição *</Label>
                <Select value={mercadoId} onChange={e => setMercadoId(e.target.value)}>
                  <option value="">Selecione o CD...</option>
                  {mercados.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </Select>
              </div>
            )}

            {/* Itens para conferência */}
            {openReceber && (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Itens do pedido</p>
                {openReceber.itens.map(item => {
                  const ri = recebimentoItens[item.id] ?? { qtd: String(item.quantidade), lote: "", validade: "", avarias: "" }
                  return (
                    <div key={item.id} className="p-3 rounded-xl border border-border bg-muted/30 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-foreground">{item.produto.nome}</p>
                          {item.produto.sku && <p className="text-xs text-muted-foreground font-mono">{item.produto.sku}</p>}
                        </div>
                        <span className="text-xs text-muted-foreground">Pedido: <span className="font-semibold">{Number(item.quantidade)} {item.produto.unidade}</span></span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label className="text-xs">Qtd recebida *</Label>
                          <Input
                            type="number" min="0" step="0.001"
                            value={ri.qtd}
                            onChange={e => updateRecebimentoItem(item.id, "qtd", e.target.value)}
                            className={parseFloat(ri.qtd) < Number(item.quantidade) ? "border-warning/50" : ""}
                          />
                          {parseFloat(ri.qtd) < Number(item.quantidade) && (
                            <p className="text-[10px] text-warning flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Recebimento parcial</p>
                          )}
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Lote</Label>
                          <Input
                            value={ri.lote}
                            onChange={e => updateRecebimentoItem(item.id, "lote", e.target.value)}
                            placeholder="Ex: L2024-001"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Validade</Label>
                          <Input
                            type="date"
                            value={ri.validade}
                            onChange={e => updateRecebimentoItem(item.id, "validade", e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Avarias</Label>
                          <Input
                            value={ri.avarias}
                            onChange={e => updateRecebimentoItem(item.id, "avarias", e.target.value)}
                            placeholder="Descreva se houver"
                          />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {openReceber && (() => {
              const algumParcial = openReceber.itens.some(item => {
                const ri = recebimentoItens[item.id]
                return ri && parseFloat(ri.qtd) < Number(item.quantidade)
              })
              return (
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1" onClick={() => setOpenReceber(null)}>Cancelar</Button>
                  {algumParcial && (
                    <Button
                      variant="outline" className="flex-1 border-warning/40 text-warning hover:bg-warning/10"
                      disabled={!mercadoId || atualizarStatus.isPending || mercados.length === 0}
                      onClick={() => {
                        const quantidadesRecebidas: Record<string, number> = {}
                        const lotes: Record<string, string> = {}
                        const validades: Record<string, string> = {}
                        const avarias: Record<string, string> = {}
                        openReceber.itens.forEach(item => {
                          const ri = recebimentoItens[item.id]
                          if (ri) {
                            quantidadesRecebidas[item.produtoId] = parseFloat(ri.qtd) || 0
                            if (ri.lote) lotes[item.id] = ri.lote
                            if (ri.validade) validades[item.id] = ri.validade
                            if (ri.avarias) avarias[item.id] = ri.avarias
                          }
                        })
                        atualizarStatus.mutate({ id: openReceber.id, body: { status: "PARCIAL", mercadoId, quantidadesRecebidas, lotes, validades, avarias } })
                      }}
                    >
                      {atualizarStatus.isPending ? "Salvando..." : "Recebimento Parcial"}
                    </Button>
                  )}
                  <Button
                    className="flex-1"
                    disabled={!mercadoId || atualizarStatus.isPending || mercados.length === 0}
                    onClick={() => {
                      const quantidadesRecebidas: Record<string, number> = {}
                      const lotes: Record<string, string> = {}
                      const validades: Record<string, string> = {}
                      const avarias: Record<string, string> = {}
                      openReceber.itens.forEach(item => {
                        const ri = recebimentoItens[item.id]
                        if (ri) {
                          quantidadesRecebidas[item.produtoId] = parseFloat(ri.qtd) || 0
                          if (ri.lote) lotes[item.id] = ri.lote
                          if (ri.validade) validades[item.id] = ri.validade
                          if (ri.avarias) avarias[item.id] = ri.avarias
                        }
                      })
                      atualizarStatus.mutate({ id: openReceber.id, body: { status: "RECEBIDA", mercadoId, quantidadesRecebidas, lotes, validades, avarias } })
                    }}
                  >
                    {atualizarStatus.isPending ? "Recebendo..." : "Confirmar Recebimento"}
                  </Button>
                </div>
              )
            })()}
          </div>
        </Dialog>

        {/* Modal confirmar exclusão */}
        <Dialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Excluir Ordem">
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3 rounded-lg bg-destructive/10 border border-destructive/20">
              <AlertTriangle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
              <p className="text-sm text-foreground">
                Deseja excluir a ordem de <span className="font-semibold">{confirmDelete?.fornecedor.nome}</span>? Esta ação não pode ser desfeita.
              </p>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setConfirmDelete(null)}>Cancelar</Button>
              <Button variant="destructive" className="flex-1" disabled={excluir.isPending}
                onClick={() => confirmDelete && excluir.mutate(confirmDelete.id)}>
                {excluir.isPending ? "Excluindo..." : "Excluir"}
              </Button>
            </div>
          </div>
        </Dialog>
      </div>
    </PaywallGate>
  )
}
