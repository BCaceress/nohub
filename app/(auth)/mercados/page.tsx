"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import React from "react"
import {
  Store, Plus, MapPin, Package, CheckCircle, XCircle,
  MoreVertical, Pencil, Trash2, PowerOff, AlertTriangle,
  Search, Loader2, Map, Navigation,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge, Input, Label, Skeleton } from "@/components/ui/index"
import { Dialog } from "@/components/ui/forms"
import { toast } from "sonner"

interface Mercado {
  id: string
  nome: string
  tipo: "MERCADO" | "CD"
  condominio?: string
  endereco?: string
  cidade?: string
  estado?: string
  cep?: string
  ativo: boolean
  _count?: { estoque: number }
}

const FORM_VAZIO = { nome: "", tipo: "MERCADO" as const, condominio: "", endereco: "", cidade: "", estado: "", cep: "" }

function api(path: string, opts?: RequestInit) {
  return fetch(path, { headers: { "Content-Type": "application/json" }, ...opts }).then(r => r.json())
}

export default function MercadosPage() {
  const qc = useQueryClient()
  const [openCriar, setOpenCriar] = useState(false)
  const [editando, setEditando] = useState<Mercado | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Mercado | null>(null)
  const [form, setForm] = useState(FORM_VAZIO)
  const [menuAberto, setMenuAberto] = useState<string | null>(null)

  const { data, isLoading } = useQuery<{ data: Mercado[] }>({
    queryKey: ["mercados", "MERCADO"],
    queryFn: () => api("/api/mercados?tipo=MERCADO"),
  })

  const criar = useMutation({
    mutationFn: (body: typeof form) => api("/api/mercados", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Mercado criado!")
      qc.invalidateQueries({ queryKey: ["mercados"] })
      setOpenCriar(false)
      setForm(FORM_VAZIO)
    },
  })

  const editar = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<typeof form> & { ativo?: boolean } }) =>
      api(`/api/mercados?id=${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Mercado atualizado!")
      qc.invalidateQueries({ queryKey: ["mercados"] })
      setEditando(null)
      setForm(FORM_VAZIO)
    },
  })

  const excluir = useMutation({
    mutationFn: (id: string) => api(`/api/mercados?id=${id}`, { method: "DELETE" }),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success(res.message ?? "Mercado removido")
      qc.invalidateQueries({ queryKey: ["mercados"] })
      setConfirmDelete(null)
    },
  })

  function abrirEdicao(m: Mercado) {
    setEditando(m)
    setForm({ nome: m.nome, tipo: "MERCADO", condominio: m.condominio ?? "", endereco: m.endereco ?? "", cidade: m.cidade ?? "", estado: m.estado ?? "", cep: m.cep ?? "" })
    setMenuAberto(null)
  }

  const mercados = data?.data ?? []

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-8" onClick={() => setMenuAberto(null)}>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Mercados Autônomos</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Pontos de venda em condomínios</p>
        </div>
        <Button onClick={() => { setForm(FORM_VAZIO); setOpenCriar(true) }} className="gap-2 shadow-lg shadow-primary/20">
          <Plus className="w-4 h-4" /> Novo Mercado
        </Button>
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-48 rounded-xl" />)}
        </div>
      ) : mercados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-muted">
            <Store className="w-8 h-8 text-muted-foreground" />
          </div>
          <div className="text-center">
            <p className="font-medium text-foreground">Nenhum mercado cadastrado</p>
            <p className="text-sm text-muted-foreground mt-1">Crie seu primeiro PDV autônomo em condomínio</p>
          </div>
          <Button onClick={() => { setForm(FORM_VAZIO); setOpenCriar(true) }} variant="outline" className="gap-2">
            <Plus className="w-4 h-4" /> Novo Mercado
          </Button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {mercados.map(m => (
            <Card key={m.id} className={`transition-all ${!m.ativo ? "opacity-60" : "hover:border-slate-700"}`}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`flex items-center justify-center w-10 h-10 rounded-xl ${m.ativo ? "bg-primary/10" : "bg-muted"}`}>
                      <Store className={`w-5 h-5 ${m.ativo ? "text-primary" : "text-muted-foreground"}`} />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 w-fit">
                        Mercado
                      </Badge>
                      <Badge variant={m.ativo ? "success" : "secondary"} className="text-xs">
                        {m.ativo
                          ? <><CheckCircle className="w-3 h-3 mr-1" />Ativo</>
                          : <><XCircle className="w-3 h-3 mr-1" />Inativo</>}
                      </Badge>
                    </div>
                  </div>

                  <div className="relative" onClick={e => e.stopPropagation()}>
                    <button
                      onClick={() => setMenuAberto(menuAberto === m.id ? null : m.id)}
                      className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {menuAberto === m.id && (
                      <div className="absolute right-0 top-8 z-10 min-w-[160px] bg-card border border-border rounded-xl shadow-xl py-1 text-sm">
                        <button
                          onClick={() => {
                            const address = [m.endereco, m.cidade, m.estado].filter(Boolean).join(", ")
                            window.open(`https://www.google.com/maps/search/${encodeURIComponent(address || m.nome)}`, "_blank")
                            setMenuAberto(null)
                          }}
                          className="flex items-center gap-2 w-full px-3 py-2 hover:bg-muted text-foreground"
                        >
                          <Map className="w-3.5 h-3.5" />Ver no mapa
                        </button>
                        <button
                          onClick={() => {
                            const address = [m.endereco, m.cidade, m.estado].filter(Boolean).join(", ")
                            window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address || m.nome)}`, "_blank")
                            setMenuAberto(null)
                          }}
                          className="flex items-center gap-2 w-full px-3 py-2 hover:bg-muted text-foreground"
                        >
                          <Navigation className="w-3.5 h-3.5" />Criar rota
                        </button>
                        <div className="h-px bg-border mx-2 my-1" />
                        <button
                          onClick={() => abrirEdicao(m)}
                          className="flex items-center gap-2 w-full px-3 py-2 hover:bg-muted text-foreground"
                        >
                          <Pencil className="w-3.5 h-3.5" />Editar
                        </button>
                        <button
                          onClick={() => { editar.mutate({ id: m.id, body: { ativo: !m.ativo } }); setMenuAberto(null) }}
                          className="flex items-center gap-2 w-full px-3 py-2 hover:bg-muted text-foreground"
                        >
                          <PowerOff className="w-3.5 h-3.5" />{m.ativo ? "Desativar" : "Reativar"}
                        </button>
                        <div className="h-px bg-border mx-2 my-1" />
                        <button
                          onClick={() => { setConfirmDelete(m); setMenuAberto(null) }}
                          className="flex items-center gap-2 w-full px-3 py-2 hover:bg-destructive/10 text-destructive"
                        >
                          <Trash2 className="w-3.5 h-3.5" />Excluir
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <h3 className="font-semibold text-foreground mb-1">{m.nome}</h3>
                {m.condominio && (
                  <p className="text-sm text-muted-foreground flex items-center gap-1.5 mb-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />{m.condominio}
                  </p>
                )}
                {(m.cidade || m.estado) && (
                  <p className="text-xs text-muted-foreground">{[m.cidade, m.estado].filter(Boolean).join(", ")}</p>
                )}

                <div className="flex items-center gap-1.5 mt-4 pt-4 border-t border-border">
                  <Package className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{m._count?.estoque ?? 0} produtos com estoque</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={openCriar} onClose={() => setOpenCriar(false)} title="Novo Mercado">
        <MercadoForm
          form={form}
          setForm={setForm}
          onCancel={() => setOpenCriar(false)}
          onSubmit={() => criar.mutate(form)}
          isPending={criar.isPending}
          submitLabel="Criar Mercado"
        />
      </Dialog>

      <Dialog open={!!editando} onClose={() => setEditando(null)} title="Editar Mercado">
        <MercadoForm
          form={form}
          setForm={setForm}
          onCancel={() => setEditando(null)}
          onSubmit={() => editando && editar.mutate({ id: editando.id, body: form })}
          isPending={editar.isPending}
          submitLabel="Salvar alterações"
        />
      </Dialog>

      <Dialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Excluir Mercado">
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3 rounded-lg bg-destructive/10 border border-destructive/20">
            <AlertTriangle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
            <p className="text-sm text-foreground">
              Deseja remover <span className="font-semibold">"{confirmDelete?.nome}"</span>?
              {(confirmDelete?._count?.estoque ?? 0) > 0 && (
                <> Este mercado possui {confirmDelete?._count?.estoque} registro(s) de estoque que também serão removidos.</>
              )}
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setConfirmDelete(null)}>Cancelar</Button>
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

type FormState = { nome: string; tipo: "MERCADO"; condominio: string; endereco: string; cidade: string; estado: string; cep: string }

function MercadoForm({
  form,
  setForm,
  onCancel,
  onSubmit,
  isPending,
  submitLabel,
}: {
  form: FormState
  setForm: React.Dispatch<React.SetStateAction<FormState>>
  onCancel: () => void
  onSubmit: () => void
  isPending: boolean
  submitLabel: string
}) {
  const [cepBuscando, setCepBuscando] = React.useState(false)
  const [cepStatus, setCepStatus] = React.useState<"idle" | "found" | "not_found">("idle")

  const f = (key: keyof FormState) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm(p => ({ ...p, [key]: e.target.value }))
      if (key === "cep") setCepStatus("idle")
    },
  })

  async function buscarCEP() {
    const limpo = form.cep.replace(/\D/g, "")
    if (limpo.length !== 8) { toast.error("CEP deve ter 8 dígitos"); return }
    setCepBuscando(true)
    setCepStatus("idle")
    try {
      const res = await fetch(`https://viacep.com.br/ws/${limpo}/json/`)
      const data = await res.json()
      if (data.erro) { setCepStatus("not_found"); toast.error("CEP não encontrado"); return }
      setForm(p => ({
        ...p,
        endereco: data.logradouro ? `${data.logradouro}${data.bairro ? `, ${data.bairro}` : ""}` : p.endereco,
        cidade: data.localidade || p.cidade,
        estado: data.uf || p.estado,
      }))
      setCepStatus("found")
      toast.success("Endereço preenchido automaticamente!")
    } catch {
      setCepStatus("not_found")
      toast.error("Erro ao buscar CEP. Verifique sua conexão.")
    } finally {
      setCepBuscando(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Nome *</Label>
        <Input {...f("nome")} placeholder="Ex: Mercado Bloco A, PDV Jardins" />
      </div>

      <div className="space-y-1.5">
        <Label>Condomínio</Label>
        <Input {...f("condominio")} placeholder="Ex: Condomínio Jardins" />
      </div>

      <div className="space-y-1.5">
        <Label>CEP *</Label>
        <div className="flex gap-1.5">
          <Input
            {...f("cep")}
            placeholder="00000-000"
            maxLength={9}
            className={cepStatus === "found" ? "border-success" : cepStatus === "not_found" ? "border-destructive" : ""}
            onKeyDown={e => e.key === "Enter" && buscarCEP()}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 px-3 gap-1.5"
            onClick={buscarCEP}
            disabled={cepBuscando || form.cep.replace(/\D/g, "").length !== 8}
          >
            {cepBuscando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            {cepBuscando ? "Buscando..." : "Buscar"}
          </Button>
        </div>
        {cepStatus === "found" && <p className="text-xs text-success">✓ Endereço preenchido automaticamente</p>}
      </div>

      <div className="space-y-1.5">
        <Label>Endereço</Label>
        <Input {...f("endereco")} placeholder="Rua X, 123 – Bairro" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Cidade</Label>
          <Input {...f("cidade")} placeholder="Gravataí" />
        </div>
        <div className="space-y-1.5">
          <Label>Estado</Label>
          <Input {...f("estado")} placeholder="RS" maxLength={2} />
        </div>
      </div>
      <div className="flex gap-3 pt-2">
        <Button variant="outline" className="flex-1" onClick={onCancel}>Cancelar</Button>
        <Button className="flex-1" onClick={onSubmit} disabled={!form.nome || isPending}>
          {isPending ? "Salvando..." : submitLabel}
        </Button>
      </div>
    </div>
  )
}
