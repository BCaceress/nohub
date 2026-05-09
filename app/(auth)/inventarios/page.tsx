"use client"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  ClipboardList, Plus, Package, CheckCheck, Ban, Clock,
  ChevronDown, ChevronUp, AlertTriangle, TrendingUp, TrendingDown, Minus,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Badge, Input, Label, Skeleton, Table, TableHeader,
  TableBody, TableRow, TableHead, TableCell,
} from "@/components/ui/index"
import { Dialog, Select, Textarea } from "@/components/ui/forms"
import { toast } from "sonner"
import { formatDate } from "@/lib/utils"

interface Mercado { id: string; nome: string; tipo: string }
interface Produto { id: string; nome: string; sku?: string | null; unidade: string; categoria?: string | null }
interface InventarioItem {
  id: string
  produtoId: string
  quantidadeSistema: number
  quantidadeContada?: number | null
  diferenca?: number | null
  ajustado: boolean
  produto: Produto
}
interface Inventario {
  id: string
  status: "ABERTO" | "FINALIZADO" | "CANCELADO"
  iniciadoEm: string
  fechadoEm?: string | null
  observacao?: string | null
  mercado: Mercado
  itens?: InventarioItem[]
  _count?: { itens: number }
}

const STATUS_CONFIG = {
  ABERTO: { label: "Em andamento", variant: "warning" as const, icon: <Clock className="w-3 h-3" /> },
  FINALIZADO: { label: "Finalizado", variant: "success" as const, icon: <CheckCheck className="w-3 h-3" /> },
  CANCELADO: { label: "Cancelado", variant: "destructive" as const, icon: <Ban className="w-3 h-3" /> },
}

function api(path: string, opts?: RequestInit) {
  return fetch(path, { headers: { "Content-Type": "application/json" }, ...opts }).then(r => r.json())
}

export default function InventariosPage() {
  const qc = useQueryClient()
  const [openNovo, setOpenNovo] = useState(false)
  const [inventarioAtivo, setInventarioAtivo] = useState<Inventario | null>(null)
  const [expandido, setExpandido] = useState<string | null>(null)

  // Form novo inventário
  const [mercadoId, setMercadoId] = useState("")
  const [observacao, setObservacao] = useState("")

  // Contagem em andamento
  const [contagens, setContagens] = useState<Record<string, string>>({}) // itemId → quantidade
  const [filtroDiv, setFiltroDiv] = useState(false)

  const { data, isLoading } = useQuery<{ data: Inventario[] }>({
    queryKey: ["inventarios"],
    queryFn: () => api("/api/inventarios"),
  })

  const { data: mercadosData } = useQuery<{ data: Mercado[] }>({
    queryKey: ["mercados"],
    queryFn: () => api("/api/mercados"),
    enabled: openNovo,
  })

  const { data: inventarioDetalhe, refetch: refetchDetalhe } = useQuery<{ data: Inventario }>({
    queryKey: ["inventario-detalhe", inventarioAtivo?.id],
    queryFn: () => api(`/api/inventarios?id=${inventarioAtivo!.id}`),
    enabled: !!inventarioAtivo,
  })

  const criar = useMutation({
    mutationFn: (body: any) => api("/api/inventarios", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Inventário aberto!")
      qc.invalidateQueries({ queryKey: ["inventarios"] })
      setInventarioAtivo(res.data)
      setContagens({})
      setOpenNovo(false)
      setMercadoId("")
      setObservacao("")
    },
  })

  const salvarContagem = useMutation({
    mutationFn: ({ id, itens }: { id: string; itens: { id: string; quantidadeContada: number }[] }) =>
      api(`/api/inventarios?id=${id}`, { method: "PATCH", body: JSON.stringify({ action: "contar", itens }) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Contagens salvas!")
      refetchDetalhe()
    },
  })

  const finalizar = useMutation({
    mutationFn: (id: string) =>
      api(`/api/inventarios?id=${id}`, { method: "PATCH", body: JSON.stringify({ action: "finalizar" }) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success(`Inventário finalizado! ${res.data.ajustes} ajuste(s) aplicado(s).`)
      qc.invalidateQueries({ queryKey: ["inventarios"] })
      qc.invalidateQueries({ queryKey: ["estoque"] })
      setInventarioAtivo(null)
    },
  })

  const cancelar = useMutation({
    mutationFn: (id: string) =>
      api(`/api/inventarios?id=${id}`, { method: "PATCH", body: JSON.stringify({ action: "cancelar" }) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Inventário cancelado")
      qc.invalidateQueries({ queryKey: ["inventarios"] })
      setInventarioAtivo(null)
    },
  })

  const inventarios = data?.data ?? []
  const mercados = mercadosData?.data ?? []
  const detalhe = inventarioDetalhe?.data

  function abrirInventario(inv: Inventario) {
    setInventarioAtivo(inv)
    setContagens({})
  }

  function handleSalvar() {
    if (!inventarioAtivo) return
    const itens = Object.entries(contagens)
      .filter(([, v]) => v !== "")
      .map(([id, v]) => ({ id, quantidadeContada: parseFloat(v) || 0 }))
    if (itens.length === 0) { toast.error("Nenhuma contagem para salvar"); return }
    salvarContagem.mutate({ id: inventarioAtivo.id, itens })
  }

  const itensFiltrados = detalhe?.itens
    ? filtroDiv
      ? detalhe.itens.filter(i => i.quantidadeContada !== null && Number(i.diferenca) !== 0)
      : detalhe.itens
    : []

  const totalContados = detalhe?.itens?.filter(i => i.quantidadeContada !== null).length ?? 0
  const totalItens = detalhe?.itens?.length ?? 0
  const totalDivergencias = detalhe?.itens?.filter(i => i.quantidadeContada !== null && Number(i.diferenca) !== 0).length ?? 0

  // Tela de contagem ativa
  if (inventarioAtivo && detalhe) {
    return (
      <div className="p-8 max-w-[1600px] mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Inventário — {detalhe.mercado.nome}
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">Aberto em {formatDate(detalhe.iniciadoEm)}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setInventarioAtivo(null)}>Voltar à lista</Button>
            <Button
              variant="outline"
              className="text-destructive border-destructive/30 hover:bg-destructive/10"
              onClick={() => cancelar.mutate(inventarioAtivo.id)}
              disabled={cancelar.isPending}
            >
              <Ban className="w-3.5 h-3.5 mr-1.5" />Cancelar
            </Button>
            <Button
              variant="outline"
              onClick={handleSalvar}
              disabled={salvarContagem.isPending || Object.keys(contagens).length === 0}
            >
              {salvarContagem.isPending ? "Salvando..." : "Salvar contagens"}
            </Button>
            <Button
              className="shadow-sm shadow-primary/20"
              onClick={() => finalizar.mutate(inventarioAtivo.id)}
              disabled={finalizar.isPending || totalContados === 0}
            >
              <CheckCheck className="w-3.5 h-3.5 mr-1.5" />
              {finalizar.isPending ? "Finalizando..." : "Finalizar"}
            </Button>
          </div>
        </div>

        {/* Progresso */}
        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Contados</p>
              <p className="text-2xl font-bold text-foreground mt-1">{totalContados}<span className="text-base text-muted-foreground font-normal">/{totalItens}</span></p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Divergências</p>
              <p className={`text-2xl font-bold mt-1 ${totalDivergencias > 0 ? "text-warning" : "text-success"}`}>{totalDivergencias}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Pendentes</p>
              <p className="text-2xl font-bold text-foreground mt-1">{totalItens - totalContados}</p>
            </CardContent>
          </Card>
        </div>

        {/* Filtro */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFiltroDiv(false)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${!filtroDiv ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}
          >
            Todos ({totalItens})
          </button>
          <button
            onClick={() => setFiltroDiv(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${filtroDiv ? "bg-warning text-warning-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}
          >
            Divergências ({totalDivergencias})
          </button>
        </div>

        {/* Tabela de contagem */}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Produto</TableHead>
                  <TableHead className="text-right">Sistema</TableHead>
                  <TableHead className="text-right w-36">Contagem física</TableHead>
                  <TableHead className="text-right">Diferença</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itensFiltrados.map(item => {
                  const contagem = contagens[item.id]
                  const qtdContada = contagem !== undefined ? parseFloat(contagem) : item.quantidadeContada
                  const dif = qtdContada !== null && qtdContada !== undefined
                    ? qtdContada - Number(item.quantidadeSistema)
                    : item.diferenca

                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Package className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                          <div>
                            <span className="font-medium text-foreground text-sm">{item.produto.nome}</span>
                            {item.produto.sku && <span className="ml-2 text-xs text-muted-foreground font-mono">{item.produto.sku}</span>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground font-mono">
                        {Number(item.quantidadeSistema)} {item.produto.unidade}
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="—"
                          value={contagens[item.id] ?? (item.quantidadeContada !== null ? String(item.quantidadeContada) : "")}
                          onChange={e => setContagens(prev => ({ ...prev, [item.id]: e.target.value }))}
                          className="w-28 h-8 text-sm text-center ml-auto"
                        />
                      </TableCell>
                      <TableCell className="text-right font-mono font-bold">
                        {dif !== null && dif !== undefined ? (
                          <span className={dif > 0 ? "text-success" : dif < 0 ? "text-destructive" : "text-muted-foreground"}>
                            {dif > 0 ? "+" : ""}{Number(dif).toFixed(0)}
                          </span>
                        ) : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {item.ajustado ? (
                          <Badge variant="success" className="text-xs gap-1"><CheckCheck className="w-3 h-3" />Ajustado</Badge>
                        ) : qtdContada !== null && qtdContada !== undefined ? (
                          dif !== 0 ? (
                            <Badge variant="warning" className="text-xs gap-1">
                              {(dif ?? 0) > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                              Divergente
                            </Badge>
                          ) : (
                            <Badge variant="success" className="text-xs gap-1"><Minus className="w-3 h-3" />OK</Badge>
                          )
                        ) : (
                          <span className="text-xs text-muted-foreground">Pendente</span>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Lista de inventários
  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Inventários</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Contagem física e reconciliação de estoque</p>
        </div>
        <Button onClick={() => setOpenNovo(true)} className="gap-2 shadow-lg shadow-primary/20">
          <Plus className="w-4 h-4" />Novo Inventário
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
      ) : inventarios.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <ClipboardList className="w-10 h-10 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">Nenhum inventário registrado</p>
          <Button variant="outline" size="sm" onClick={() => setOpenNovo(true)} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" />Abrir inventário
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {inventarios.map(inv => {
            const cfg = STATUS_CONFIG[inv.status]
            const aberto = expandido === inv.id
            return (
              <Card key={inv.id} className="transition-all hover:border-slate-700">
                <CardContent className="p-0">
                  <div className="flex items-center gap-4 p-4">
                    <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-muted shrink-0">
                      <ClipboardList className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-foreground">{inv.mercado.nome}</span>
                        <Badge variant={cfg.variant} className="text-xs gap-1">{cfg.icon}{cfg.label}</Badge>
                        {inv._count && <span className="text-xs text-muted-foreground">{inv._count.itens} produtos</span>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {formatDate(inv.iniciadoEm)}
                        {inv.fechadoEm && ` → ${formatDate(inv.fechadoEm)}`}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {inv.status === "ABERTO" && (
                        <Button size="sm" className="gap-1.5 text-xs shadow-sm shadow-primary/20"
                          onClick={() => abrirInventario(inv)}>
                          <ClipboardList className="w-3.5 h-3.5" />Contar
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Modal novo inventário */}
      <Dialog open={openNovo} onClose={() => setOpenNovo(false)} title="Novo Inventário">
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3 rounded-lg bg-primary/10 border border-primary/20">
            <ClipboardList className="w-4 h-4 text-primary mt-0.5 shrink-0" />
            <p className="text-sm text-foreground">
              O sistema irá capturar as quantidades atuais do estoque como referência. Você então preenche a contagem física.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label>Local *</Label>
            <Select value={mercadoId} onChange={e => setMercadoId(e.target.value)}>
              <option value="">Selecione...</option>
              {mercados.map(m => (
                <option key={m.id} value={m.id}>
                  {m.tipo === "CD" ? "📦 " : "🏪 "}{m.nome}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Observação <span className="text-muted-foreground font-normal">(opcional)</span></Label>
            <Textarea value={observacao} onChange={e => setObservacao(e.target.value)} placeholder="Motivo, responsável pelo inventário..." rows={2} />
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setOpenNovo(false)}>Cancelar</Button>
            <Button
              className="flex-1"
              disabled={!mercadoId || criar.isPending}
              onClick={() => criar.mutate({ mercadoId, observacao: observacao || undefined })}
            >
              {criar.isPending ? "Abrindo..." : "Abrir Inventário"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
