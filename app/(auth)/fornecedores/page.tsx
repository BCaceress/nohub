"use client"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  Truck, Plus, Mail, Phone, MapPin, Search, MoreVertical, Pencil,
  Trash2, PowerOff, ShoppingCart, Package, X, Clock, DollarSign,
  ChevronDown, ChevronUp, Link2, Unlink,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge, Input, Label, Skeleton } from "@/components/ui/index"
import { Dialog } from "@/components/ui/forms"
import { PaywallGate } from "@/components/paywall/paywall-gate"
import { formatCurrency } from "@/lib/utils"
import { toast } from "sonner"

interface Fornecedor {
  id: string
  nome: string
  cnpj?: string | null
  email?: string | null
  telefone?: string | null
  contato?: string | null
  endereco?: string | null
  ativo: boolean
  _count: { ordensCompra: number }
}

interface Produto {
  id: string
  nome: string
  sku?: string | null
  unidade: string
  categoria?: string | null
  precoCusto?: number | null
}

interface FornecedorProduto {
  id: string
  fornecedorId: string
  produtoId: string
  precoCusto: number | null
  leadTimeDias: number | null
  ativo: boolean
  produto: Produto
}

const FORM_VAZIO = { nome: "", cnpj: "", email: "", telefone: "", contato: "", endereco: "" }

function api(path: string, opts?: RequestInit) {
  return fetch(path, { headers: { "Content-Type": "application/json" }, ...opts }).then(r => r.json())
}

// ─── Painel de produtos do fornecedor ─────────────────────────────────────────

function PainelProdutos({ fornecedorId }: { fornecedorId: string }) {
  const qc = useQueryClient()
  const [busca, setBusca] = useState("")
  const [buscaProduto, setBuscaProduto] = useState("")
  const [produtoIdSelecionado, setProdutoIdSelecionado] = useState("")
  const [precoCustoNovo, setPrecoCustoNovo] = useState("")
  const [leadTimeNovo, setLeadTimeNovo] = useState("")
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [editPreco, setEditPreco] = useState("")
  const [editLead, setEditLead] = useState("")

  const { data: vinculos, isLoading } = useQuery<{ data: FornecedorProduto[] }>({
    queryKey: ["fornecedor-produtos", fornecedorId],
    queryFn: () => api(`/api/fornecedores/produtos?fornecedorId=${fornecedorId}`),
  })

  const { data: produtosData } = useQuery<{ data: Produto[] }>({
    queryKey: ["produtos"],
    queryFn: () => api("/api/produtos"),
  })

  const vincular = useMutation({
    mutationFn: (body: object) => api("/api/fornecedores/produtos", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Produto vinculado!")
      qc.invalidateQueries({ queryKey: ["fornecedor-produtos", fornecedorId] })
      setProdutoIdSelecionado("")
      setBuscaProduto("")
      setPrecoCustoNovo("")
      setLeadTimeNovo("")
    },
  })

  const atualizar = useMutation({
    mutationFn: (body: object) => api("/api/fornecedores/produtos", { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Atualizado!")
      qc.invalidateQueries({ queryKey: ["fornecedor-produtos", fornecedorId] })
      setEditandoId(null)
    },
  })

  const remover = useMutation({
    mutationFn: (id: string) => api(`/api/fornecedores/produtos?id=${id}`, { method: "DELETE" }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Produto removido do fornecedor")
      qc.invalidateQueries({ queryKey: ["fornecedor-produtos", fornecedorId] })
    },
  })

  const todos = vinculos?.data ?? []
  const vinculadosIds = new Set(todos.map(v => v.produtoId))
  const produtosDisponiveis = (produtosData?.data ?? []).filter(p =>
    !vinculadosIds.has(p.id) &&
    (!buscaProduto || p.nome.toLowerCase().includes(buscaProduto.toLowerCase()) || (p.sku ?? "").toLowerCase().includes(buscaProduto.toLowerCase()))
  )
  const produtoSelecionado = (produtosData?.data ?? []).find(p => p.id === produtoIdSelecionado)

  const filtrados = todos.filter(v =>
    !busca || v.produto.nome.toLowerCase().includes(busca.toLowerCase())
  )

  function abrirEditar(v: FornecedorProduto) {
    setEditandoId(v.id)
    setEditPreco(v.precoCusto != null ? String(v.precoCusto) : "")
    setEditLead(v.leadTimeDias != null ? String(v.leadTimeDias) : "")
  }

  return (
    <div className="space-y-4">
      {/* Adicionar produto */}
      <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Vincular produto</p>

        {/* Busca de produto */}
        <div className="space-y-1.5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              value={buscaProduto}
              onChange={e => { setBuscaProduto(e.target.value); if (!e.target.value) setProdutoIdSelecionado("") }}
              placeholder="Buscar produto por nome ou SKU..."
              className="pl-9 text-sm"
            />
          </div>
          {buscaProduto && !produtoIdSelecionado && produtosDisponiveis.length > 0 && (
            <div className="border border-border rounded-xl bg-card shadow-lg max-h-36 overflow-y-auto">
              {produtosDisponiveis.slice(0, 8).map(p => (
                <button
                  key={p.id}
                  type="button"
                  className="w-full flex items-center gap-2 px-3 py-2 hover:bg-muted/50 text-left transition-colors"
                  onClick={() => { setProdutoIdSelecionado(p.id); setBuscaProduto(p.nome) }}
                >
                  <Package className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span className="text-sm flex-1">{p.nome}</span>
                  {p.sku && <span className="text-[10px] font-mono text-muted-foreground">{p.sku}</span>}
                </button>
              ))}
            </div>
          )}
          {produtoIdSelecionado && produtoSelecionado && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/10 border border-primary/20">
              <Package className="w-3.5 h-3.5 text-primary" />
              <span className="text-sm font-medium flex-1">{produtoSelecionado.nome}</span>
              <button onClick={() => { setProdutoIdSelecionado(""); setBuscaProduto("") }} className="text-muted-foreground hover:text-foreground text-xs">✕</button>
            </div>
          )}
        </div>

        {/* Preço e lead time */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Preço de custo (R$)</Label>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">R$</span>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={precoCustoNovo}
                onChange={e => setPrecoCustoNovo(e.target.value)}
                placeholder="0,00"
                className="pl-8 text-sm"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Lead time (dias)</Label>
            <div className="relative">
              <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                type="number"
                step="1"
                min="0"
                value={leadTimeNovo}
                onChange={e => setLeadTimeNovo(e.target.value)}
                placeholder="3"
                className="pl-8 text-sm"
              />
            </div>
          </div>
        </div>

        <Button
          size="sm"
          className="w-full gap-2"
          disabled={!produtoIdSelecionado || vincular.isPending}
          onClick={() => vincular.mutate({
            fornecedorId,
            produtoId: produtoIdSelecionado,
            precoCusto: precoCustoNovo ? parseFloat(precoCustoNovo) : undefined,
            leadTimeDias: leadTimeNovo ? parseInt(leadTimeNovo) : undefined,
          })}
        >
          <Link2 className="w-3.5 h-3.5" />
          {vincular.isPending ? "Vinculando..." : "Vincular produto"}
        </Button>
      </div>

      {/* Lista de produtos vinculados */}
      <div className="space-y-2">
        {todos.length > 3 && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Filtrar produtos vinculados..." className="pl-9 text-sm" />
          </div>
        )}

        {isLoading ? (
          <div className="space-y-2">{[1, 2].map(i => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
        ) : filtrados.length === 0 ? (
          <div className="flex flex-col items-center py-6 gap-2 text-center">
            <Package className="w-7 h-7 text-muted-foreground/30" />
            <p className="text-xs text-muted-foreground">Nenhum produto vinculado ainda</p>
          </div>
        ) : (
          filtrados.map(v => (
            <div key={v.id} className="rounded-xl border border-border bg-card">
              {editandoId === v.id ? (
                <div className="p-3 space-y-3">
                  <div className="flex items-center gap-2">
                    <Package className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-sm font-medium">{v.produto.nome}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Preço custo (R$)</Label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">R$</span>
                        <Input type="number" step="0.01" value={editPreco} onChange={e => setEditPreco(e.target.value)} className="pl-8 text-sm" placeholder="0,00" />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Lead time (dias)</Label>
                      <div className="relative">
                        <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                        <Input type="number" step="1" value={editLead} onChange={e => setEditLead(e.target.value)} className="pl-8 text-sm" placeholder="3" />
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => setEditandoId(null)}>Cancelar</Button>
                    <Button size="sm" className="flex-1" disabled={atualizar.isPending}
                      onClick={() => atualizar.mutate({
                        id: v.id,
                        precoCusto: editPreco ? parseFloat(editPreco) : null,
                        leadTimeDias: editLead ? parseInt(editLead) : null,
                      })}
                    >
                      {atualizar.isPending ? "Salvando..." : "Salvar"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 p-3">
                  <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-muted shrink-0">
                    <Package className="w-3.5 h-3.5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{v.produto.nome}</p>
                    <div className="flex items-center gap-3 mt-0.5">
                      {v.produto.sku && <span className="text-[10px] font-mono text-muted-foreground">{v.produto.sku}</span>}
                      {v.precoCusto != null && (
                        <span className="text-[10px] text-success flex items-center gap-0.5">
                          <DollarSign className="w-2.5 h-2.5" />{formatCurrency(Number(v.precoCusto))}
                        </span>
                      )}
                      {v.leadTimeDias != null && (
                        <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                          <Clock className="w-2.5 h-2.5" />{v.leadTimeDias}d
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => abrirEditar(v)}
                      className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                      title="Editar preço e lead time"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => remover.mutate(v.id)}
                      className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                      title="Remover vínculo"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}

// ─── Página principal ──────────────────────────────────────────────────────────

export default function FornecedoresPage() {
  const qc = useQueryClient()
  const [search, setSearch] = useState("")
  const [incluirInativos, setIncluirInativos] = useState(false)
  const [openCriar, setOpenCriar] = useState(false)
  const [editando, setEditando] = useState<Fornecedor | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Fornecedor | null>(null)
  const [form, setForm] = useState(FORM_VAZIO)
  const [menuAberto, setMenuAberto] = useState<string | null>(null)
  const [painelProdutos, setPainelProdutos] = useState<string | null>(null)

  const { data, isLoading } = useQuery<{ data: Fornecedor[] }>({
    queryKey: ["fornecedores", search, incluirInativos],
    queryFn: () => api(`/api/fornecedores?search=${encodeURIComponent(search)}&incluirInativos=${incluirInativos}`),
    placeholderData: prev => prev,
  })

  const criar = useMutation({
    mutationFn: (body: typeof form) => api("/api/fornecedores", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Fornecedor cadastrado!")
      qc.invalidateQueries({ queryKey: ["fornecedores"] })
      setOpenCriar(false)
      setForm(FORM_VAZIO)
    },
  })

  const editar = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<typeof form> }) =>
      api(`/api/fornecedores?id=${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Fornecedor atualizado!")
      qc.invalidateQueries({ queryKey: ["fornecedores"] })
      setEditando(null)
      setForm(FORM_VAZIO)
    },
  })

  const toggleAtivo = useMutation({
    mutationFn: ({ id, ativo }: { id: string; ativo: boolean }) =>
      api(`/api/fornecedores?id=${id}`, { method: "PATCH", body: JSON.stringify({ ativo }) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success(res.data?.ativo ? "Fornecedor reativado" : "Fornecedor desativado")
      qc.invalidateQueries({ queryKey: ["fornecedores"] })
    },
  })

  const excluir = useMutation({
    mutationFn: (id: string) => api(`/api/fornecedores?id=${id}`, { method: "DELETE" }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success(res.message ?? "Fornecedor removido")
      qc.invalidateQueries({ queryKey: ["fornecedores"] })
      setConfirmDelete(null)
    },
  })

  function abrirEdicao(f: Fornecedor) {
    setEditando(f)
    setForm({ nome: f.nome, cnpj: f.cnpj ?? "", email: f.email ?? "", telefone: f.telefone ?? "", contato: f.contato ?? "", endereco: f.endereco ?? "" })
    setMenuAberto(null)
  }

  const fornecedores = data?.data ?? []

  return (
    <PaywallGate module="COMPRAS">
      <div className="p-8 max-w-[1600px] mx-auto space-y-6" onClick={() => setMenuAberto(null)}>
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Fornecedores</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Cadastro de fornecedores e produtos que cada um fornece</p>
          </div>
          <Button onClick={() => { setForm(FORM_VAZIO); setOpenCriar(true) }} className="gap-2 shadow-lg shadow-primary/20">
            <Plus className="w-4 h-4" />Novo Fornecedor
          </Button>
        </div>

        {/* Filtros */}
        <div className="flex gap-3 items-center">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por nome, CNPJ ou contato..."
              className="pl-9"
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIncluirInativos(v => !v)}
            className={incluirInativos ? "border-primary text-primary" : ""}
          >
            {incluirInativos ? "Ocultar inativos" : "Ver inativos"}
          </Button>
        </div>

        {/* Lista */}
        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-44 rounded-xl" />)}
          </div>
        ) : fornecedores.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Truck className="w-10 h-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              {search ? "Nenhum fornecedor encontrado" : "Nenhum fornecedor cadastrado"}
            </p>
            {!search && (
              <Button variant="outline" size="sm" onClick={() => { setForm(FORM_VAZIO); setOpenCriar(true) }} className="gap-1.5">
                <Plus className="w-3.5 h-3.5" />Adicionar fornecedor
              </Button>
            )}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {fornecedores.map((f) => (
              <div key={f.id} className="space-y-0">
                <Card className={`transition-all rounded-b-none ${!f.ativo ? "opacity-60" : "hover:border-slate-700"} ${painelProdutos === f.id ? "border-b-0 border-primary/50" : ""}`}>
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`flex items-center justify-center w-10 h-10 rounded-xl shrink-0 ${f.ativo ? "bg-primary/10" : "bg-muted"}`}>
                          <Truck className={`w-5 h-5 ${f.ativo ? "text-primary" : "text-muted-foreground"}`} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{f.nome}</p>
                          {f.cnpj && <p className="text-xs text-muted-foreground font-mono">{f.cnpj}</p>}
                        </div>
                      </div>

                      <div className="relative" onClick={e => e.stopPropagation()}>
                        <button
                          onClick={() => setMenuAberto(menuAberto === f.id ? null : f.id)}
                          className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {menuAberto === f.id && (
                          <div className="absolute right-0 top-8 z-10 min-w-[160px] bg-card border border-border rounded-xl shadow-xl py-1 text-sm">
                            <button
                              onClick={() => abrirEdicao(f)}
                              className="flex items-center gap-2 w-full px-3 py-2 hover:bg-muted text-foreground"
                            >
                              <Pencil className="w-3.5 h-3.5" />Editar
                            </button>
                            <button
                              onClick={() => { toggleAtivo.mutate({ id: f.id, ativo: !f.ativo }); setMenuAberto(null) }}
                              className="flex items-center gap-2 w-full px-3 py-2 hover:bg-muted text-foreground"
                            >
                              <PowerOff className="w-3.5 h-3.5" />{f.ativo ? "Desativar" : "Reativar"}
                            </button>
                            <div className="h-px bg-border mx-2 my-1" />
                            <button
                              onClick={() => { setConfirmDelete(f); setMenuAberto(null) }}
                              className="flex items-center gap-2 w-full px-3 py-2 hover:bg-destructive/10 text-destructive"
                            >
                              <Trash2 className="w-3.5 h-3.5" />Excluir
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {f.email && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Mail className="w-3 h-3 shrink-0" />{f.email}
                        </p>
                      )}
                      {f.telefone && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Phone className="w-3 h-3 shrink-0" />{f.telefone}
                        </p>
                      )}
                      {f.contato && (
                        <p className="text-xs text-muted-foreground">Contato: {f.contato}</p>
                      )}
                      {f.endereco && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <MapPin className="w-3 h-3 shrink-0" />{f.endereco}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                      <Badge variant={f.ativo ? "success" : "secondary"} className="text-xs">
                        {f.ativo ? "Ativo" : "Inativo"}
                      </Badge>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <ShoppingCart className="w-3 h-3" />
                        {f._count.ordensCompra} {f._count.ordensCompra === 1 ? "compra" : "compras"}
                      </span>
                    </div>
                  </CardContent>
                </Card>

                {/* Botão expandir produtos */}
                <button
                  onClick={() => setPainelProdutos(painelProdutos === f.id ? null : f.id)}
                  className={`w-full flex items-center justify-between px-5 py-2.5 text-xs font-medium border border-t-0 transition-colors rounded-b-xl ${
                    painelProdutos === f.id
                      ? "bg-primary/5 border-primary/50 text-primary"
                      : "bg-muted/30 border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" />
                    Produtos do fornecedor
                  </span>
                  {painelProdutos === f.id
                    ? <ChevronUp className="w-3.5 h-3.5" />
                    : <ChevronDown className="w-3.5 h-3.5" />
                  }
                </button>

                {/* Painel expandido */}
                {painelProdutos === f.id && (
                  <div className="border border-t-0 border-primary/30 rounded-b-xl p-4 bg-card">
                    <PainelProdutos fornecedorId={f.id} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Modal criar */}
        <Dialog open={openCriar} onClose={() => setOpenCriar(false)} title="Novo Fornecedor">
          <FornecedorForm
            form={form}
            setForm={setForm}
            onCancel={() => setOpenCriar(false)}
            onSubmit={() => criar.mutate(form)}
            isPending={criar.isPending}
            submitLabel="Cadastrar"
          />
        </Dialog>

        {/* Modal editar */}
        <Dialog open={!!editando} onClose={() => setEditando(null)} title="Editar Fornecedor">
          <FornecedorForm
            form={form}
            setForm={setForm}
            onCancel={() => setEditando(null)}
            onSubmit={() => editando && editar.mutate({ id: editando.id, body: form })}
            isPending={editar.isPending}
            submitLabel="Salvar alterações"
          />
        </Dialog>

        {/* Modal confirmar exclusão */}
        <Dialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Excluir Fornecedor">
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {confirmDelete?._count.ordensCompra
                ? `Este fornecedor possui ${confirmDelete._count.ordensCompra} ordem(ns) de compra. Será desativado em vez de excluído.`
                : `Deseja excluir "${confirmDelete?.nome}"? Esta ação não pode ser desfeita.`}
            </p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setConfirmDelete(null)}>Cancelar</Button>
              <Button
                variant="destructive"
                className="flex-1"
                disabled={excluir.isPending}
                onClick={() => confirmDelete && excluir.mutate(confirmDelete.id)}
              >
                {excluir.isPending ? "Removendo..." : confirmDelete?._count.ordensCompra ? "Desativar" : "Excluir"}
              </Button>
            </div>
          </div>
        </Dialog>
      </div>
    </PaywallGate>
  )
}

function FornecedorForm({
  form,
  setForm,
  onCancel,
  onSubmit,
  isPending,
  submitLabel,
}: {
  form: Record<string, string>
  setForm: (fn: (p: Record<string, string>) => Record<string, string>) => void
  onCancel: () => void
  onSubmit: () => void
  isPending: boolean
  submitLabel: string
}) {
  const f = (key: string) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm(p => ({ ...p, [key]: e.target.value })),
  })

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 space-y-1.5">
          <Label>Nome *</Label>
          <Input {...f("nome")} placeholder="Distribuidora X" />
        </div>
        <div className="space-y-1.5">
          <Label>CNPJ</Label>
          <Input {...f("cnpj")} placeholder="00.000.000/0001-00" />
        </div>
        <div className="space-y-1.5">
          <Label>Contato</Label>
          <Input {...f("contato")} placeholder="Nome do responsável" />
        </div>
        <div className="space-y-1.5">
          <Label>Email</Label>
          <Input type="email" {...f("email")} placeholder="contato@fornecedor.com" />
        </div>
        <div className="space-y-1.5">
          <Label>Telefone</Label>
          <Input {...f("telefone")} placeholder="(51) 99999-0000" />
        </div>
        <div className="col-span-2 space-y-1.5">
          <Label>Endereço</Label>
          <Input {...f("endereco")} placeholder="Rua X, 123 – Porto Alegre, RS" />
        </div>
      </div>
      <div className="flex gap-3">
        <Button variant="outline" className="flex-1" onClick={onCancel}>Cancelar</Button>
        <Button className="flex-1" disabled={!form.nome || isPending} onClick={onSubmit}>
          {isPending ? "Salvando..." : submitLabel}
        </Button>
      </div>
    </div>
  )
}
