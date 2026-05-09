"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Plus, Trash2, Radio, AlertTriangle, Power } from "lucide-react"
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
import { Dialog } from "@/components/ui/forms"
import { toast } from "sonner"

type Canal = "AUTONOMO" | "IFOOD" | "MERCADO_LIVRE"

type CanalLocal = {
  id: string
  canal: Canal
  mercadoId: string
  prioridade: number
  percentualMax: number | null
  fatorSeguranca: number
  ativo: boolean
  mercado: { id: string; nome: string; tipo: "MERCADO" | "CD" }
}

type Mercado = { id: string; nome: string; tipo: "MERCADO" | "CD" }

const CANAL_LABEL: Record<Canal, string> = {
  AUTONOMO: "Autônomo",
  IFOOD: "iFood",
  MERCADO_LIVRE: "Mercado Livre",
}

const CANAL_VARIANT: Record<Canal, "secondary" | "destructive" | "warning"> = {
  AUTONOMO: "secondary",
  IFOOD: "destructive",
  MERCADO_LIVRE: "warning",
}

const FORM_VAZIO = {
  canal: "IFOOD" as Canal,
  mercadoId: "",
  prioridade: 1,
  percentualMax: "",
  fatorSeguranca: "1",
  ativo: true,
}

function api(path: string, opts?: RequestInit) {
  return fetch(path, { headers: { "Content-Type": "application/json" }, ...opts }).then((r) =>
    r.json()
  )
}

export default function CanaisPage() {
  const qc = useQueryClient()
  const [openCriar, setOpenCriar] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<CanalLocal | null>(null)
  const [form, setForm] = useState(FORM_VAZIO)

  const { data, isLoading } = useQuery<{ data: CanalLocal[] }>({
    queryKey: ["canal-local"],
    queryFn: () => api("/api/canal-local"),
  })

  const { data: mercadosData } = useQuery<{ data: Mercado[] }>({
    queryKey: ["mercados", "all"],
    queryFn: () => api("/api/mercados"),
  })

  const criar = useMutation({
    mutationFn: (body: typeof FORM_VAZIO) => {
      const payload = {
        canal: body.canal,
        mercadoId: body.mercadoId,
        prioridade: Number(body.prioridade),
        percentualMax: body.percentualMax === "" ? undefined : Number(body.percentualMax),
        fatorSeguranca: Number(body.fatorSeguranca),
        ativo: body.ativo,
      }
      return api("/api/canal-local", { method: "POST", body: JSON.stringify(payload) })
    },
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error)
        return
      }
      toast.success("Alocação criada!")
      qc.invalidateQueries({ queryKey: ["canal-local"] })
      setOpenCriar(false)
      setForm(FORM_VAZIO)
    },
  })

  const togglAtivo = useMutation({
    mutationFn: ({ id, ativo }: { id: string; ativo: boolean }) =>
      api(`/api/canal-local?id=${id}`, {
        method: "PATCH",
        body: JSON.stringify({ ativo }),
      }),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error)
        return
      }
      qc.invalidateQueries({ queryKey: ["canal-local"] })
    },
  })

  const excluir = useMutation({
    mutationFn: (id: string) => api(`/api/canal-local?id=${id}`, { method: "DELETE" }),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error)
        return
      }
      toast.success("Alocação removida")
      qc.invalidateQueries({ queryKey: ["canal-local"] })
      setConfirmDelete(null)
    },
  })

  const aloc = data?.data ?? []
  const mercados = mercadosData?.data ?? []

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Canais × Locais</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Define qual estoque cada canal de venda consome — prioridade e fator de segurança
          </p>
        </div>
        <Button
          onClick={() => {
            setForm({
              ...FORM_VAZIO,
              mercadoId: mercados[0]?.id ?? "",
            })
            setOpenCriar(true)
          }}
          className="gap-2"
          disabled={mercados.length === 0}
        >
          <Plus className="w-4 h-4" /> Nova alocação
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          ) : aloc.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Radio className="w-10 h-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">Nenhuma alocação configurada</p>
              <p className="text-xs text-muted-foreground/60 max-w-md text-center">
                Sem alocação, fallback escolhe o primeiro estoque com saldo &gt; 0.
                Configure pra controlar prioridade entre múltiplos locais.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Canal</TableHead>
                  <TableHead>Local</TableHead>
                  <TableHead className="text-right">Prioridade</TableHead>
                  <TableHead className="text-right">% Máx.</TableHead>
                  <TableHead className="text-right">Fator</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-24"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {aloc.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <Badge variant={CANAL_VARIANT[a.canal]} className="text-xs">
                        {CANAL_LABEL[a.canal]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{a.mercado.nome}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {a.mercado.tipo}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">{a.prioridade}</TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {a.percentualMax != null ? `${Number(a.percentualMax).toFixed(0)}%` : "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {Number(a.fatorSeguranca).toFixed(3)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={a.ativo ? "success" : "secondary"} className="text-xs">
                        {a.ativo ? "Ativo" : "Inativo"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => togglAtivo.mutate({ id: a.id, ativo: !a.ativo })}
                          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"
                          title={a.ativo ? "Desativar" : "Ativar"}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setConfirmDelete(a)}
                          className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive"
                          title="Excluir"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={openCriar} onClose={() => setOpenCriar(false)} title="Nova alocação canal × local">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Canal *</Label>
            <select
              className="w-full bg-card border border-border rounded-lg px-3 py-2 text-sm"
              value={form.canal}
              onChange={(e) => setForm((p) => ({ ...p, canal: e.target.value as Canal }))}
            >
              <option value="AUTONOMO">Autônomo (PDV / mercado)</option>
              <option value="IFOOD">iFood</option>
              <option value="MERCADO_LIVRE">Mercado Livre</option>
            </select>
          </div>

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

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Prioridade *</Label>
              <Input
                type="number"
                min={1}
                value={form.prioridade}
                onChange={(e) =>
                  setForm((p) => ({ ...p, prioridade: Number(e.target.value) }))
                }
              />
              <p className="text-[10px] text-muted-foreground">Menor = atendido primeiro</p>
            </div>
            <div className="space-y-1.5">
              <Label>% Máx.</Label>
              <Input
                type="number"
                min={0}
                max={100}
                placeholder="ilimitado"
                value={form.percentualMax}
                onChange={(e) => setForm((p) => ({ ...p, percentualMax: e.target.value }))}
              />
              <p className="text-[10px] text-muted-foreground">% do físico alocado</p>
            </div>
            <div className="space-y-1.5">
              <Label>Fator segurança</Label>
              <Input
                type="number"
                min={0}
                max={1}
                step={0.01}
                value={form.fatorSeguranca}
                onChange={(e) => setForm((p) => ({ ...p, fatorSeguranca: e.target.value }))}
              />
              <p className="text-[10px] text-muted-foreground">0.95 = publica 95%</p>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => setOpenCriar(false)}>
              Cancelar
            </Button>
            <Button
              className="flex-1"
              onClick={() => criar.mutate(form)}
              disabled={!form.mercadoId || criar.isPending}
            >
              {criar.isPending ? "Salvando..." : "Criar alocação"}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Excluir alocação">
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3 rounded-lg bg-destructive/10 border border-destructive/20">
            <AlertTriangle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
            <p className="text-sm text-foreground">
              Remover alocação{" "}
              <span className="font-semibold">
                {confirmDelete && CANAL_LABEL[confirmDelete.canal]} → {confirmDelete?.mercado.nome}
              </span>
              ? Pedidos novos voltam a usar fallback.
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setConfirmDelete(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              disabled={excluir.isPending}
              onClick={() => confirmDelete && excluir.mutate(confirmDelete.id)}
            >
              {excluir.isPending ? "Removendo..." : "Excluir"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
