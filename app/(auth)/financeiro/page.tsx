"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { DollarSign, Plus, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, Wallet, Banknote } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge, Input, Label, Table, TableHeader, TableBody, TableRow, TableHead, TableCell, Skeleton } from "@/components/ui/index"
import { Dialog, Select } from "@/components/ui/forms"
import { formatCurrency, formatDate } from "@/lib/utils"
import { toast } from "sonner"

interface Transacao { id: string; tipo: string; valor: number; descricao: string; categoria?: string; canal?: string; competencia: string; conciliada: boolean }
interface Conta { id: string; nome: string; tipo: string; saldo: number; ativo: boolean }

const TIPO_CONTA_LABEL: Record<string, string> = {
  CAIXA: "Caixa",
  CORRENTE: "Conta Corrente",
  POUPANCA: "Poupança",
}

export default function FinanceiroPage() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [openConta, setOpenConta] = useState(false)
  const [form, setForm] = useState({ contaId: "", tipo: "RECEITA", valor: "", descricao: "", categoria: "", competencia: "" })
  const [contaForm, setContaForm] = useState({ nome: "", tipo: "CAIXA", saldo: "0" })

  const { data, isLoading } = useQuery<{ data: Transacao[] }>({
    queryKey: ["transacoes"],
    queryFn: () => fetch("/api/financeiro").then(r => r.json()),
  })

  const { data: contasData } = useQuery<{ data: Conta[] }>({
    queryKey: ["contas"],
    queryFn: () => fetch("/api/contas").then(r => r.json()),
  })

  const criar = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      fetch("/api/financeiro", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json()),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error ?? "Erro ao criar transação"); return }
      toast.success("Transação registrada!")
      qc.invalidateQueries({ queryKey: ["transacoes"] })
      qc.invalidateQueries({ queryKey: ["contas"] })
      setOpen(false)
    },
  })

  const criarConta = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      fetch("/api/contas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json()),
    onSuccess: (res) => {
      if (res.error) { toast.error(res.error); return }
      toast.success("Conta criada!")
      qc.invalidateQueries({ queryKey: ["contas"] })
      setOpenConta(false)
      setContaForm({ nome: "", tipo: "CAIXA", saldo: "0" })
    },
    onError: () => toast.error("Erro ao criar conta"),
  })

  const transacoes = data?.data ?? []
  const contas = contasData?.data ?? []
  const receitas = transacoes.filter(t => t.tipo === "RECEITA").reduce((s, t) => s + Number(t.valor), 0)
  const despesas = transacoes.filter(t => t.tipo === "DESPESA").reduce((s, t) => s + Number(t.valor), 0)

  return (
    <div className="p-4 sm:p-8 max-w-[1600px] mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Financeiro</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Fluxo de caixa, contas e transações</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="touch" onClick={() => setOpenConta(true)} className="gap-2">
            <Wallet className="w-4 h-4" /> Nova Conta
          </Button>
          <Button size="touch" onClick={() => setOpen(true)} className="gap-2 shadow-lg shadow-primary/20">
            <Plus className="w-4 h-4" /> Nova Transação
          </Button>
        </div>
      </div>

      {/* Contas financeiras */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Wallet className="w-4 h-4" /> Contas
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          {contas.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6">
              <Banknote className="w-8 h-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">Nenhuma conta cadastrada</p>
              <Button variant="outline" size="sm" onClick={() => setOpenConta(true)} className="gap-1.5 mt-1">
                <Plus className="w-3.5 h-3.5" /> Criar primeira conta
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {contas.map(c => (
                <div key={c.id} className={`rounded-lg border p-3 ${c.ativo ? "border-border bg-card" : "border-border bg-muted/40 opacity-60"}`}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-medium text-foreground">{c.nome}</span>
                    <Badge variant="secondary" className="text-xs">{TIPO_CONTA_LABEL[c.tipo] ?? c.tipo}</Badge>
                  </div>
                  <p className="text-lg font-bold text-foreground">{formatCurrency(Number(c.saldo))}</p>
                  {!c.ativo && <p className="text-xs text-muted-foreground mt-1">Inativa</p>}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Cards resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-success/30 bg-success/5">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Receitas</p>
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-success/10">
                <ArrowUpRight className="w-4 h-4 text-success" />
              </div>
            </div>
            <p className="text-2xl font-bold text-success">{formatCurrency(receitas)}</p>
          </CardContent>
        </Card>
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Despesas</p>
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-destructive/10">
                <ArrowDownRight className="w-4 h-4 text-destructive" />
              </div>
            </div>
            <p className="text-2xl font-bold text-destructive">{formatCurrency(despesas)}</p>
          </CardContent>
        </Card>
        <Card className={`${receitas - despesas >= 0 ? "border-primary/30 bg-primary/5" : "border-destructive/30 bg-destructive/5"}`}>
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Saldo</p>
              <div className={`flex items-center justify-center w-8 h-8 rounded-lg ${receitas - despesas >= 0 ? "bg-primary/10" : "bg-destructive/10"}`}>
                <DollarSign className={`w-4 h-4 ${receitas - despesas >= 0 ? "text-primary" : "text-destructive"}`} />
              </div>
            </div>
            <p className={`text-2xl font-bold ${receitas - despesas >= 0 ? "text-primary" : "text-destructive"}`}>{formatCurrency(receitas - despesas)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabela transações */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Lançamentos</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-12 rounded-lg" />)}</div>
          ) : transacoes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <DollarSign className="w-10 h-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">Nenhum lançamento registrado</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Descrição</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Canal</TableHead>
                  <TableHead>Competência</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transacoes.map(t => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {t.tipo === "RECEITA" ? <TrendingUp className="w-3.5 h-3.5 text-success shrink-0" /> : <TrendingDown className="w-3.5 h-3.5 text-destructive shrink-0" />}
                        <span className="font-medium text-foreground">{t.descricao}</span>
                      </div>
                    </TableCell>
                    <TableCell>{t.categoria ? <Badge variant="secondary" className="text-xs">{t.categoria}</Badge> : "—"}</TableCell>
                    <TableCell>{t.canal ? <Badge variant="info" className="text-xs">{t.canal}</Badge> : "—"}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">{formatDate(t.competencia)}</TableCell>
                    <TableCell className="text-right">
                      <span className={`font-semibold ${t.tipo === "RECEITA" ? "text-success" : "text-destructive"}`}>
                        {t.tipo === "RECEITA" ? "+" : "-"}{formatCurrency(Number(t.valor))}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={t.conciliada ? "success" : "secondary"} className="text-xs">
                        {t.conciliada ? "Conciliado" : "Pendente"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Nova Transação */}
      <Dialog open={open} onClose={() => setOpen(false)} title="Nova Transação">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="trans-tipo">Tipo</Label>
              <Select id="trans-tipo" size="touch" value={form.tipo} onChange={e => setForm(p => ({...p, tipo: e.target.value}))}>
                <option value="RECEITA">↑ Receita</option>
                <option value="DESPESA">↓ Despesa</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="trans-valor">Valor (R$)</Label>
              <Input id="trans-valor" size="touch" type="number" step="0.01" value={form.valor} onChange={e => setForm(p => ({...p, valor: e.target.value}))} placeholder="0,00" />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="trans-conta">Conta *</Label>
              <Select id="trans-conta" size="touch" value={form.contaId} onChange={e => setForm(p => ({...p, contaId: e.target.value}))}>
                <option value="">Selecione uma conta...</option>
                {contas.filter(c => c.ativo).map(c => (
                  <option key={c.id} value={c.id}>{c.nome} ({TIPO_CONTA_LABEL[c.tipo] ?? c.tipo})</option>
                ))}
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="trans-desc">Descrição *</Label>
              <Input id="trans-desc" size="touch" value={form.descricao} onChange={e => setForm(p => ({...p, descricao: e.target.value}))} placeholder="Ex: Venda mercado Bloco A" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="trans-cat">Categoria</Label>
              <Input id="trans-cat" size="touch" value={form.categoria} onChange={e => setForm(p => ({...p, categoria: e.target.value}))} placeholder="Vendas, Fornecedor..." />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="trans-comp">Competência</Label>
              <Input id="trans-comp" size="touch" type="date" value={form.competencia} onChange={e => setForm(p => ({...p, competencia: e.target.value}))} />
            </div>
          </div>
          <div className="flex flex-col-reverse sm:flex-row gap-2">
            <Button variant="outline" size="touch" className="flex-1" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button size="touch" className="flex-1" disabled={!form.descricao || !form.valor || !form.contaId || criar.isPending}
              onClick={() => criar.mutate({...form, valor: parseFloat(form.valor), competencia: form.competencia ? new Date(form.competencia) : new Date()})}>
              {criar.isPending ? "Salvando..." : "Registrar"}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Nova Conta */}
      <Dialog open={openConta} onClose={() => setOpenConta(false)} title="Nova Conta Financeira" description="Caixa do mercado, conta corrente bancária ou poupança.">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="conta-nome">Nome *</Label>
            <Input id="conta-nome" size="touch" value={contaForm.nome} onChange={e => setContaForm(p => ({...p, nome: e.target.value}))} placeholder="Ex: Caixa Bloco A, Itaú PJ..." autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="conta-tipo">Tipo *</Label>
              <Select id="conta-tipo" size="touch" value={contaForm.tipo} onChange={e => setContaForm(p => ({...p, tipo: e.target.value}))}>
                <option value="CAIXA">Caixa</option>
                <option value="CORRENTE">Conta Corrente</option>
                <option value="POUPANCA">Poupança</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="conta-saldo">Saldo inicial (R$)</Label>
              <Input id="conta-saldo" size="touch" type="number" step="0.01" value={contaForm.saldo} onChange={e => setContaForm(p => ({...p, saldo: e.target.value}))} placeholder="0,00" />
            </div>
          </div>
          <div className="flex flex-col-reverse sm:flex-row gap-2">
            <Button variant="outline" size="touch" className="flex-1" onClick={() => setOpenConta(false)}>Cancelar</Button>
            <Button size="touch" className="flex-1" disabled={!contaForm.nome || criarConta.isPending}
              onClick={() => criarConta.mutate({ nome: contaForm.nome, tipo: contaForm.tipo, saldo: parseFloat(contaForm.saldo || "0") })}>
              {criarConta.isPending ? "Criando..." : "Criar Conta"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
