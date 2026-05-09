"use client"

import { use, useEffect, useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Plus,
  Trash2,
  Package,
  Boxes,
  AlertTriangle,
  Save,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Badge,
  Input,
  Label,
  Skeleton,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/index"
import { toast } from "sonner"

type Produto = {
  id: string
  nome: string
  sku: string | null
  unidade: string
  tipo: "SIMPLES" | "KIT"
}

type ComponenteApi = {
  componenteId: string
  produtoId: string
  quantidade: number
  produto: { nome: string; sku: string | null; unidade: string; tipo: "SIMPLES" | "KIT" }
}

type LinhaForm = { produtoId: string; quantidade: string }

function api(path: string, opts?: RequestInit) {
  return fetch(path, { headers: { "Content-Type": "application/json" }, ...opts }).then((r) =>
    r.json()
  )
}

export default function KitComposicaoPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const qc = useQueryClient()

  const { data: produtos } = useQuery<{ data: Produto[] }>({
    queryKey: ["produtos", "all"],
    queryFn: () => api("/api/produtos?perPage=500"),
  })

  const { data: kit, isLoading } = useQuery<{
    data: { produto: Produto; componentes: ComponenteApi[]; saldoVirtual: number | null }
  }>({
    queryKey: ["kit", id],
    queryFn: () => api(`/api/produtos/${id}/kit`),
  })

  const [linhas, setLinhas] = useState<LinhaForm[]>([])

  useEffect(() => {
    if (kit?.data?.componentes) {
      setLinhas(
        kit.data.componentes.map((c) => ({
          produtoId: c.produtoId,
          quantidade: String(c.quantidade),
        }))
      )
    }
  }, [kit?.data?.componentes])

  const salvar = useMutation({
    mutationFn: (componentes: { produtoId: string; quantidade: number }[]) =>
      api(`/api/produtos/${id}/kit`, {
        method: "PUT",
        body: JSON.stringify({ componentes }),
      }),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error)
        return
      }
      toast.success("Composição salva — produto agora é KIT")
      qc.invalidateQueries({ queryKey: ["kit", id] })
      qc.invalidateQueries({ queryKey: ["produtos"] })
    },
  })

  const desfazerKit = useMutation({
    mutationFn: () => api(`/api/produtos/${id}/kit`, { method: "DELETE" }),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error)
        return
      }
      toast.success("Kit desfeito — produto voltou a SIMPLES")
      router.push("/produtos")
    },
  })

  const produtoAlvo = kit?.data?.produto
  const candidatos = (produtos?.data ?? []).filter(
    (p) => p.id !== id && p.tipo !== "KIT"
  )

  function adicionarLinha() {
    if (candidatos.length === 0) {
      toast.error("Sem produtos SIMPLES disponíveis")
      return
    }
    setLinhas((prev) => [...prev, { produtoId: candidatos[0].id, quantidade: "1" }])
  }

  function removerLinha(i: number) {
    setLinhas((prev) => prev.filter((_, idx) => idx !== i))
  }

  function atualizarLinha(i: number, patch: Partial<LinhaForm>) {
    setLinhas((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)))
  }

  function handleSalvar() {
    if (linhas.length === 0) {
      toast.error("Adicione pelo menos 1 componente")
      return
    }
    const ids = new Set<string>()
    for (const l of linhas) {
      if (ids.has(l.produtoId)) {
        toast.error("Componente duplicado")
        return
      }
      ids.add(l.produtoId)
      if (Number(l.quantidade) <= 0) {
        toast.error("Quantidade deve ser positiva")
        return
      }
    }
    salvar.mutate(
      linhas.map((l) => ({ produtoId: l.produtoId, quantidade: Number(l.quantidade) }))
    )
  }

  if (isLoading || !produtoAlvo) {
    return (
      <div className="p-8 max-w-[1200px] mx-auto space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    )
  }

  return (
    <div className="p-8 max-w-[1200px] mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/produtos">
          <Button variant="ghost" size="sm" className="gap-1.5">
            <ArrowLeft className="w-4 h-4" /> Produtos
          </Button>
        </Link>
      </div>

      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Boxes className="w-5 h-5 text-primary" />
            <h1 className="text-2xl font-bold text-foreground">{produtoAlvo.nome}</h1>
            <Badge
              variant={produtoAlvo.tipo === "KIT" ? "info" : "secondary"}
              className="text-xs"
            >
              {produtoAlvo.tipo}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Composição do kit — define quais componentes saem do estoque a cada venda
          </p>
        </div>
        {produtoAlvo.tipo === "KIT" && (
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:bg-destructive/10 gap-1.5"
            onClick={() => {
              if (!confirm("Desfazer kit? O produto volta a ser SIMPLES.")) return
              desfazerKit.mutate()
            }}
          >
            <Trash2 className="w-3.5 h-3.5" /> Desfazer kit
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <Label>Componentes</Label>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={adicionarLinha}>
              <Plus className="w-3.5 h-3.5" /> Adicionar componente
            </Button>
          </div>

          {linhas.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2">
              <Package className="w-8 h-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">Nenhum componente</p>
              <p className="text-xs text-muted-foreground/60">
                Adicione produtos SIMPLES que serão consumidos por venda do kit
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Produto componente</TableHead>
                  <TableHead className="w-40 text-right">Quantidade por kit</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map((l, i) => {
                  const prod = candidatos.find((p) => p.id === l.produtoId)
                  return (
                    <TableRow key={i}>
                      <TableCell>
                        <select
                          className="w-full bg-card border border-border rounded-lg px-3 py-2 text-sm"
                          value={l.produtoId}
                          onChange={(e) => atualizarLinha(i, { produtoId: e.target.value })}
                        >
                          {candidatos.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nome} {p.sku ? `(${p.sku})` : ""}
                            </option>
                          ))}
                        </select>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-2">
                          <Input
                            type="number"
                            min={0}
                            step={0.001}
                            className="w-24 text-right"
                            value={l.quantidade}
                            onChange={(e) =>
                              atualizarLinha(i, { quantidade: e.target.value })
                            }
                          />
                          <span className="text-xs text-muted-foreground w-10">
                            {prod?.unidade ?? ""}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <button
                          onClick={() => removerLinha(i)}
                          className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}

          {kit?.data?.saldoVirtual != null && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-muted text-sm">
              <Package className="w-4 h-4 text-muted-foreground" />
              <span className="text-muted-foreground">Saldo virtual atual:</span>
              <span className="font-mono font-semibold">{kit.data.saldoVirtual}</span>
              <span className="text-muted-foreground">kit(s) montáveis</span>
            </div>
          )}

          <div className="flex items-start gap-2 p-3 rounded-lg bg-warning/5 border border-warning/20 text-xs">
            <AlertTriangle className="w-3.5 h-3.5 text-warning mt-0.5 shrink-0" />
            <div className="text-muted-foreground">
              Kit aninhado (kit dentro de kit) não é suportado. Componentes precisam ser
              produtos SIMPLES. Estoque do kit é virtual — não tem saldo físico próprio.
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              className="gap-1.5"
              onClick={handleSalvar}
              disabled={salvar.isPending || linhas.length === 0}
            >
              <Save className="w-4 h-4" />
              {salvar.isPending ? "Salvando..." : "Salvar composição"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
