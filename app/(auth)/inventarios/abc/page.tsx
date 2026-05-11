"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { ChartPie, Trophy, Plus } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Badge,
  Skeleton,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Input,
  Label,
} from "@/components/ui/index"
import { Dialog } from "@/components/ui/forms"
import { toast } from "sonner"
import { formatCurrency } from "@/lib/utils"

type Classe = "A" | "B" | "C"

type Linha = {
  produtoId: string
  produtoNome: string
  produtoUnidade: string
  receita: number
  unidadesVendidas: number
  percentual: number
  percentualAcumulado: number
  classe: Classe
}

type Resp = {
  data: Linha[]
  sumario: { A: number; B: number; C: number; receitaTotal: number }
}

type Mercado = { id: string; nome: string; tipo: "MERCADO" | "CD" }

const CLASSE_VARIANT: Record<Classe, "destructive" | "warning" | "secondary"> = {
  A: "destructive",
  B: "warning",
  C: "secondary",
}

function api(path: string, opts?: RequestInit) {
  return fetch(path, { headers: { "Content-Type": "application/json" }, ...opts }).then((r) =>
    r.json()
  )
}

export default function InventarioABCPage() {
  const qc = useQueryClient()
  const router = useRouter()
  const [dias, setDias] = useState(90)
  const [criarOpen, setCriarOpen] = useState(false)
  const [form, setForm] = useState<{
    mercadoId: string
    classes: Set<Classe>
    diasHistorico: number
    observacao: string
  }>({ mercadoId: "", classes: new Set(["A"]), diasHistorico: 90, observacao: "" })

  const { data, isLoading } = useQuery<Resp>({
    queryKey: ["abc", dias],
    queryFn: () => api(`/api/inventarios/abc?dias=${dias}`),
  })

  const { data: mercadosResp } = useQuery<{ data: Mercado[] }>({
    queryKey: ["mercados", "all"],
    queryFn: () => api("/api/mercados"),
  })
  const mercados = mercadosResp?.data ?? []

  const criar = useMutation({
    mutationFn: () =>
      api("/api/inventarios/abc", {
        method: "POST",
        body: JSON.stringify({
          mercadoId: form.mercadoId,
          classes: [...form.classes],
          diasHistorico: form.diasHistorico,
          observacao: form.observacao || undefined,
        }),
      }),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error)
        return
      }
      toast.success(
        res.message ?? `Inventário criado — ${res.data.itens} item(ns)`
      )
      qc.invalidateQueries({ queryKey: ["inventarios"] })
      setCriarOpen(false)
      router.push("/inventarios")
    },
  })

  const linhas = data?.data ?? []

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Curva ABC e inventário rotativo</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Classifica produtos por receita (Pareto) — A: ~80%, B: 15%, C: 5%
          </p>
        </div>
        <div className="flex items-end gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Período (dias)</Label>
            <Input
              type="number"
              min={1}
              max={365}
              className="w-24"
              value={dias}
              onChange={(e) => setDias(Number(e.target.value) || 90)}
            />
          </div>
          <Button
            onClick={() => {
              setForm({
                mercadoId: mercados[0]?.id ?? "",
                classes: new Set(["A"]),
                diasHistorico: dias,
                observacao: "",
              })
              setCriarOpen(true)
            }}
            disabled={mercados.length === 0 || linhas.length === 0}
            className="gap-2"
          >
            <Plus className="w-4 h-4" /> Criar inventário rotativo
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(["A", "B", "C"] as Classe[]).map((c) => (
          <Card key={c}>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <Trophy className="w-5 h-5 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Classe {c}</p>
                  <p className="text-2xl font-bold font-mono">{data?.sumario?.[c] ?? "—"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <ChartPie className="w-5 h-5 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Receita período</p>
                <p className="text-lg font-bold">
                  {data?.sumario
                    ? formatCurrency(Number(data.sumario.receitaTotal))
                    : "—"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-10 rounded-lg" />
              ))}
            </div>
          ) : linhas.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <ChartPie className="w-10 h-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">Sem vendas no período</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>#</TableHead>
                  <TableHead>Produto</TableHead>
                  <TableHead className="text-right">Receita</TableHead>
                  <TableHead className="text-right">Unidades</TableHead>
                  <TableHead className="text-right">% receita</TableHead>
                  <TableHead className="text-right">% acumulado</TableHead>
                  <TableHead>Classe</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map((l, idx) => (
                  <TableRow key={l.produtoId}>
                    <TableCell className="text-muted-foreground text-xs font-mono">
                      {idx + 1}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{l.produtoNome}</div>
                      <div className="text-xs text-muted-foreground">{l.produtoUnidade}</div>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatCurrency(l.receita)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-muted-foreground">
                      {l.unidadesVendidas.toFixed(0)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {(l.percentual * 100).toFixed(2)}%
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-muted-foreground">
                      {(l.percentualAcumulado * 100).toFixed(2)}%
                    </TableCell>
                    <TableCell>
                      <Badge variant={CLASSE_VARIANT[l.classe]} className="text-xs">
                        {l.classe}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={criarOpen}
        onClose={() => setCriarOpen(false)}
        title="Criar inventário rotativo"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Local *</Label>
            <select
              className="w-full bg-card border border-border rounded-lg px-3 py-2 text-sm"
              value={form.mercadoId}
              onChange={(e) => setForm((p) => ({ ...p, mercadoId: e.target.value }))}
            >
              {mercados.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome} ({m.tipo})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label>Classes a contar *</Label>
            <div className="flex gap-2">
              {(["A", "B", "C"] as Classe[]).map((c) => {
                const ativo = form.classes.has(c)
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      const next = new Set(form.classes)
                      if (ativo) next.delete(c)
                      else next.add(c)
                      setForm((p) => ({ ...p, classes: next }))
                    }}
                    className={`flex-1 px-3 py-2 rounded-lg border text-sm transition-colors ${
                      ativo
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card text-foreground border-border hover:bg-muted"
                    }`}
                  >
                    Classe {c}
                  </button>
                )
              })}
            </div>
            <p className="text-[10px] text-muted-foreground">
              Recomendação: A mensal, B trimestral, C semestral
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>Histórico de classificação (dias)</Label>
            <Input
              type="number"
              min={7}
              max={365}
              value={form.diasHistorico}
              onChange={(e) =>
                setForm((p) => ({ ...p, diasHistorico: Number(e.target.value) || 90 }))
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label>Observação</Label>
            <Input
              value={form.observacao}
              onChange={(e) => setForm((p) => ({ ...p, observacao: e.target.value }))}
              placeholder="Ex: ciclo mensal classe A"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => setCriarOpen(false)}>
              Cancelar
            </Button>
            <Button
              className="flex-1"
              onClick={() => criar.mutate()}
              disabled={!form.mercadoId || form.classes.size === 0 || criar.isPending}
            >
              {criar.isPending ? "Criando..." : "Criar inventário"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
