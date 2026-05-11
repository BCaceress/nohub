"use client"

import { use, useState } from "react"
import Link from "next/link"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  ArrowLeft,
  Package,
  Warehouse,
  Receipt,
  Truck,
  Boxes,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Image as ImageIcon,
  Pencil,
  Save,
  X,
  ExternalLink,
  ShoppingCart,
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
import { Select } from "@/components/ui/forms"
import { toast } from "sonner"
import { formatCurrency, formatDateTime } from "@/lib/utils"

type Tab = "geral" | "estoque" | "fiscal" | "fornecedores" | "kit" | "vendas"

const TABS: Array<{ key: Tab; label: string; icon: any }> = [
  { key: "geral", label: "Geral", icon: Package },
  { key: "estoque", label: "Estoque", icon: Warehouse },
  { key: "fiscal", label: "Fiscal", icon: Receipt },
  { key: "fornecedores", label: "Fornecedores", icon: Truck },
  { key: "kit", label: "Kit", icon: Boxes },
  { key: "vendas", label: "Vendas", icon: TrendingUp },
]

function api(path: string, opts?: RequestInit) {
  return fetch(path, { headers: { "Content-Type": "application/json" }, ...opts }).then(
    (r) => r.json()
  )
}

export default function ProdutoDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const qc = useQueryClient()
  const [tab, setTab] = useState<Tab>("geral")

  const { data, isLoading } = useQuery<{ data: any }>({
    queryKey: ["produto-detalhe", id],
    queryFn: () => api(`/api/produtos/${id}`),
  })

  const patch = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api(`/api/produtos/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error)
        return
      }
      toast.success("Salvo!")
      qc.invalidateQueries({ queryKey: ["produto-detalhe", id] })
      qc.invalidateQueries({ queryKey: ["produtos"] })
    },
  })

  if (isLoading || !data?.data) {
    return (
      <div className="p-8 max-w-[1600px] mx-auto space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    )
  }

  const d = data.data
  const p = d.produto as {
    id: string
    nome: string
    sku: string | null
    codigoBarras: string | null
    descricao: string | null
    categoria: string | null
    unidade: string
    precoVenda: number
    precoCusto: number | null
    margemLucro: number | null
    imagemUrl: string | null
    ativo: boolean
    tipo: "SIMPLES" | "KIT"
    ncm: string | null
    cest: string | null
    cfop: string | null
    aliquotaIcms: number | null
    estoqueMinimoMercado: number | null
    estoqueMinimoCD: number | null
  }

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/produtos">
          <Button variant="ghost" size="sm" className="gap-1.5">
            <ArrowLeft className="w-4 h-4" /> Produtos
          </Button>
        </Link>
      </div>

      <header className="flex items-start gap-4">
        {p.imagemUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={p.imagemUrl}
            alt={p.nome}
            className="w-20 h-20 rounded-xl object-cover border border-border shrink-0"
          />
        ) : (
          <div className="w-20 h-20 rounded-xl bg-muted flex items-center justify-center shrink-0">
            <ImageIcon className="w-8 h-8 text-muted-foreground/40" />
          </div>
        )}
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold text-foreground">{p.nome}</h1>
            <Badge variant={p.ativo ? "success" : "secondary"} className="text-xs">
              {p.ativo ? "Ativo" : "Inativo"}
            </Badge>
            <Badge variant={p.tipo === "KIT" ? "info" : "secondary"} className="text-xs">
              {p.tipo}
            </Badge>
            {d.incompleto && (
              <Badge variant="warning" className="text-xs gap-1">
                <AlertTriangle className="w-3 h-3" /> Cadastro incompleto
              </Badge>
            )}
          </div>
          <div className="text-sm text-muted-foreground mt-1 flex items-center gap-3">
            {p.sku && <span className="font-mono">{p.sku}</span>}
            {p.codigoBarras && <span className="font-mono">{p.codigoBarras}</span>}
            {p.categoria && <span>{p.categoria}</span>}
            <span>{p.unidade}</span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 text-right">
          <Cartao label="Saldo total" valor={d.saldoTotal} formato="quantidade" />
          <Cartao
            label="Disponível"
            valor={d.saldoDisponivelTotal}
            formato="quantidade"
            destaque={d.saldoDisponivelTotal < d.saldoTotal}
          />
          <Cartao label="Venda" valor={Number(p.precoVenda)} formato="moeda" />
        </div>
      </header>

      <div className="border-b border-border">
        <nav className="flex gap-1 -mb-px">
          {TABS.map((t) => {
            const Icon = t.icon
            const ativo = tab === t.key
            const oculta = t.key === "kit" && p.tipo !== "KIT"
            if (oculta) return null
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  ativo
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            )
          })}
        </nav>
      </div>

      {tab === "geral" && (
        <AbaGeral produto={p} onSave={(body) => patch.mutate(body)} saving={patch.isPending} />
      )}
      {tab === "estoque" && <AbaEstoque estoque={d.estoque} produto={p} />}
      {tab === "fiscal" && (
        <AbaFiscal produto={p} onSave={(body) => patch.mutate(body)} saving={patch.isPending} />
      )}
      {tab === "fornecedores" && <AbaFornecedores fornecedores={d.fornecedores} />}
      {tab === "kit" && p.tipo === "KIT" && <AbaKit produtoId={p.id} kit={d.kit ?? []} />}
      {tab === "vendas" && (
        <AbaVendas
          resumo={d.vendasResumo}
          vendas={d.vendasRecentes}
          ocs={d.ocsRecentes}
        />
      )}
    </div>
  )
}

function Cartao({
  label,
  valor,
  formato,
  destaque,
}: {
  label: string
  valor: number
  formato: "moeda" | "quantidade"
  destaque?: boolean
}) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`text-lg font-bold font-mono ${destaque ? "text-warning" : ""}`}>
        {formato === "moeda"
          ? formatCurrency(valor)
          : valor.toFixed(3).replace(/\.?0+$/, "")}
      </p>
    </div>
  )
}

function AbaGeral({
  produto,
  onSave,
  saving,
}: {
  produto: any
  onSave: (body: Record<string, unknown>) => void
  saving: boolean
}) {
  const [edit, setEdit] = useState(false)
  const [form, setForm] = useState({
    nome: produto.nome,
    descricao: produto.descricao ?? "",
    sku: produto.sku ?? "",
    codigoBarras: produto.codigoBarras ?? "",
    unidade: produto.unidade,
    precoVenda: String(Number(produto.precoVenda)),
    precoCusto: produto.precoCusto != null ? String(Number(produto.precoCusto)) : "",
    ativo: produto.ativo,
  })

  function salvar() {
    onSave({
      nome: form.nome,
      descricao: form.descricao || undefined,
      sku: form.sku || undefined,
      codigoBarras: form.codigoBarras || undefined,
      unidade: form.unidade,
      precoVenda: Number(form.precoVenda),
      precoCusto: form.precoCusto ? Number(form.precoCusto) : undefined,
      ativo: form.ativo,
    })
    setEdit(false)
  }

  return (
    <Card>
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-foreground">Dados gerais</h2>
          {edit ? (
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setEdit(false)} className="gap-1">
                <X className="w-3.5 h-3.5" /> Cancelar
              </Button>
              <Button size="sm" onClick={salvar} disabled={saving} className="gap-1">
                <Save className="w-3.5 h-3.5" /> {saving ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setEdit(true)} className="gap-1">
              <Pencil className="w-3.5 h-3.5" /> Editar
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Campo label="Nome" valor={form.nome} edit={edit}
            input={<Input value={form.nome} onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))} />} />
          <Campo label="SKU" valor={form.sku || "—"} edit={edit}
            input={<Input value={form.sku} onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value }))} />} />
          <Campo label="Código de barras" valor={form.codigoBarras || "—"} edit={edit}
            input={<Input value={form.codigoBarras} onChange={(e) => setForm((p) => ({ ...p, codigoBarras: e.target.value }))} />} />
          <Campo label="Unidade" valor={form.unidade} edit={edit}
            input={
              <Select value={form.unidade} onChange={(e) => setForm((p) => ({ ...p, unidade: e.target.value }))}>
                <option value="UN">UN — Unidade</option>
                <option value="KG">KG — Quilograma</option>
                <option value="L">L — Litro</option>
                <option value="ML">ML — Mililitro</option>
                <option value="G">G — Grama</option>
                <option value="CX">CX — Caixa</option>
                <option value="PCT">PCT — Pacote</option>
              </Select>
            } />
          <Campo label="Preço venda" valor={formatCurrency(Number(form.precoVenda || 0))} edit={edit}
            input={<Input type="number" step="0.01" value={form.precoVenda} onChange={(e) => setForm((p) => ({ ...p, precoVenda: e.target.value }))} />} />
          <Campo label="Preço custo" valor={form.precoCusto ? formatCurrency(Number(form.precoCusto)) : "—"} edit={edit}
            input={<Input type="number" step="0.01" value={form.precoCusto} onChange={(e) => setForm((p) => ({ ...p, precoCusto: e.target.value }))} />} />
          <Campo label="Margem" valor={produto.margemLucro != null ? `${Number(produto.margemLucro).toFixed(2)}%` : "—"} edit={false} />
          <Campo label="Status" valor={form.ativo ? "Ativo" : "Inativo"} edit={edit}
            input={
              <Select value={String(form.ativo)} onChange={(e) => setForm((p) => ({ ...p, ativo: e.target.value === "true" }))}>
                <option value="true">Ativo</option>
                <option value="false">Inativo</option>
              </Select>
            } />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Descrição</Label>
          {edit ? (
            <textarea
              className="w-full bg-card border border-border rounded-lg px-3 py-2 text-sm min-h-[80px]"
              value={form.descricao}
              onChange={(e) => setForm((p) => ({ ...p, descricao: e.target.value }))}
            />
          ) : (
            <p className="text-sm text-foreground whitespace-pre-wrap">
              {form.descricao || <span className="text-muted-foreground">—</span>}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function Campo({
  label,
  valor,
  edit,
  input,
}: {
  label: string
  valor: string
  edit: boolean
  input?: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {edit && input ? input : <p className="text-sm font-medium">{valor}</p>}
    </div>
  )
}

function AbaEstoque({ estoque, produto }: { estoque: any[]; produto: any }) {
  if (produto.tipo === "KIT") {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Boxes className="w-4 h-4" /> Kit não possui estoque físico próprio. Saldo é
            virtual baseado nos componentes — veja na aba Kit.
          </div>
        </CardContent>
      </Card>
    )
  }

  if (estoque.length === 0) {
    return (
      <Card>
        <CardContent className="p-12 text-center text-sm text-muted-foreground">
          Sem registros de estoque — produto ainda não foi recebido em nenhum local.
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Local</TableHead>
              <TableHead className="text-right">Físico</TableHead>
              <TableHead className="text-right">Bloqueado</TableHead>
              <TableHead className="text-right">Disponível</TableHead>
              <TableHead className="text-right">Mínimo</TableHead>
              <TableHead className="text-right">Ideal</TableHead>
              <TableHead className="text-right">Ponto pedido</TableHead>
              <TableHead className="text-right">Custo médio</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {estoque.map((e) => {
              const ruptura = e.saldoDisponivel <= 0
              const baixo = !ruptura && e.saldoDisponivel <= e.minimo
              const status = ruptura ? "Ruptura" : baixo ? "Abaixo mín." : "OK"
              const variant = ruptura ? "destructive" : baixo ? "warning" : "success"
              return (
                <TableRow key={e.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{e.mercado.nome}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {e.mercado.tipo}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {e.quantidade.toFixed(3).replace(/\.?0+$/, "")}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm text-muted-foreground">
                    {e.bloqueado.toFixed(3).replace(/\.?0+$/, "")}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm font-semibold">
                    {e.saldoDisponivel.toFixed(3).replace(/\.?0+$/, "")}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm text-muted-foreground">
                    {e.minimo.toFixed(3).replace(/\.?0+$/, "")}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm text-muted-foreground">
                    {e.quantidadeIdeal.toFixed(3).replace(/\.?0+$/, "")}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm text-muted-foreground">
                    {e.pontoPedido.toFixed(3).replace(/\.?0+$/, "")}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm text-muted-foreground">
                    {formatCurrency(e.custoMedio)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={variant as any} className="text-xs">
                      {status}
                    </Badge>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

const CSOSN_OPCOES = [
  { value: "", label: "—" },
  { value: "101", label: "101 — Tributada com permissão de crédito" },
  { value: "102", label: "102 — Tributada sem permissão de crédito" },
  { value: "103", label: "103 — Isenção do ICMS na faixa receita bruta" },
  { value: "201", label: "201 — Tributada com permissão e ST" },
  { value: "202", label: "202 — Tributada sem permissão e ST" },
  { value: "203", label: "203 — Isenção e ST" },
  { value: "300", label: "300 — Imune" },
  { value: "400", label: "400 — Não tributada" },
  { value: "500", label: "500 — ICMS cobrado anteriormente por ST" },
  { value: "900", label: "900 — Outros" },
]

function AbaFiscal({
  produto,
  onSave,
  saving,
}: {
  produto: any
  onSave: (body: Record<string, unknown>) => void
  saving: boolean
}) {
  const [edit, setEdit] = useState(false)
  const [form, setForm] = useState({
    ncm: produto.ncm ?? "",
    cest: produto.cest ?? "",
    cfop: produto.cfop ?? "",
    aliquotaIcms:
      produto.aliquotaIcms != null ? String(Number(produto.aliquotaIcms)) : "",
  })

  function salvar() {
    onSave({
      ncm: form.ncm || undefined,
      cest: form.cest || undefined,
      cfop: form.cfop || undefined,
      aliquotaIcms: form.aliquotaIcms ? Number(form.aliquotaIcms) : undefined,
    })
    setEdit(false)
  }

  const completo = !!form.ncm && !!form.cfop

  return (
    <Card>
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-foreground">Dados fiscais (Simples Nacional)</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Necessários pra emissão de NFC-e/NF-e e classificação fiscal
            </p>
          </div>
          <div className="flex items-center gap-2">
            {completo ? (
              <Badge variant="success" className="text-xs gap-1">
                <CheckCircle className="w-3 h-3" /> Completo
              </Badge>
            ) : (
              <Badge variant="warning" className="text-xs gap-1">
                <AlertTriangle className="w-3 h-3" /> Incompleto
              </Badge>
            )}
            {edit ? (
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setEdit(false)}>Cancelar</Button>
                <Button size="sm" onClick={salvar} disabled={saving} className="gap-1">
                  <Save className="w-3.5 h-3.5" /> {saving ? "Salvando..." : "Salvar"}
                </Button>
              </div>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setEdit(true)} className="gap-1">
                <Pencil className="w-3.5 h-3.5" /> Editar
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs">NCM *</Label>
            {edit ? (
              <Input
                value={form.ncm}
                placeholder="0000.00.00"
                maxLength={10}
                onChange={(e) => setForm((p) => ({ ...p, ncm: e.target.value }))}
              />
            ) : (
              <p className="text-sm font-mono">{form.ncm || <span className="text-muted-foreground">—</span>}</p>
            )}
            <p className="text-[10px] text-muted-foreground">Nomenclatura Comum do Mercosul (8 dígitos)</p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">CEST</Label>
            {edit ? (
              <Input
                value={form.cest}
                placeholder="00.000.00"
                maxLength={10}
                onChange={(e) => setForm((p) => ({ ...p, cest: e.target.value }))}
              />
            ) : (
              <p className="text-sm font-mono">{form.cest || <span className="text-muted-foreground">—</span>}</p>
            )}
            <p className="text-[10px] text-muted-foreground">Obrigatório se produto sujeito a ST</p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">CFOP padrão *</Label>
            {edit ? (
              <Input
                value={form.cfop}
                placeholder="5102"
                maxLength={4}
                onChange={(e) => setForm((p) => ({ ...p, cfop: e.target.value }))}
              />
            ) : (
              <p className="text-sm font-mono">{form.cfop || <span className="text-muted-foreground">—</span>}</p>
            )}
            <p className="text-[10px] text-muted-foreground">Ex: 5102 venda intra-UF, 6102 interestadual</p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Alíquota ICMS (%)</Label>
            {edit ? (
              <Input
                type="number"
                step="0.01"
                value={form.aliquotaIcms}
                placeholder="18.00"
                onChange={(e) => setForm((p) => ({ ...p, aliquotaIcms: e.target.value }))}
              />
            ) : (
              <p className="text-sm font-mono">
                {form.aliquotaIcms ? `${form.aliquotaIcms}%` : <span className="text-muted-foreground">—</span>}
              </p>
            )}
            <p className="text-[10px] text-muted-foreground">No Simples Nacional usado pra cálculo informativo</p>
          </div>
        </div>

        <div className="border-t border-border pt-4">
          <Label className="text-xs">CSOSN sugerido (Simples Nacional)</Label>
          <Select className="mt-1.5" disabled={!edit} defaultValue="">
            {CSOSN_OPCOES.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
          <p className="text-[10px] text-muted-foreground mt-1">
            Hoje informativo — emissor de NFC-e usa este código no XML quando integrar Focus NF-e.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

function AbaFornecedores({ fornecedores }: { fornecedores: any[] }) {
  if (fornecedores.length === 0) {
    return (
      <Card>
        <CardContent className="p-12 text-center text-sm text-muted-foreground">
          Nenhum fornecedor vinculado.
          <div className="mt-3">
            <Link href="/fornecedores">
              <Button variant="outline" size="sm" className="gap-1.5">
                <ExternalLink className="w-3.5 h-3.5" /> Gerenciar fornecedores
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Fornecedor</TableHead>
              <TableHead>CNPJ</TableHead>
              <TableHead className="text-right">Preço custo</TableHead>
              <TableHead className="text-right">Lead time</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {fornecedores.map((f) => (
              <TableRow key={f.id}>
                <TableCell className="font-medium">{f.fornecedor.nome}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {f.fornecedor.cnpj ?? "—"}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {f.precoCusto != null ? formatCurrency(Number(f.precoCusto)) : "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-sm">
                  {f.leadTimeDias != null ? `${f.leadTimeDias} d` : "—"}
                </TableCell>
                <TableCell>
                  <Badge variant={f.ativo ? "success" : "secondary"} className="text-xs">
                    {f.ativo ? "Ativo" : "Inativo"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function AbaKit({ produtoId, kit }: { produtoId: string; kit: any[] }) {
  return (
    <Card>
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-foreground">Composição do kit</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Cada componente é baixado do estoque a cada venda do kit
            </p>
          </div>
          <Link href={`/produtos/${produtoId}/kit`}>
            <Button variant="outline" size="sm" className="gap-1.5">
              <Pencil className="w-3.5 h-3.5" /> Editar composição
            </Button>
          </Link>
        </div>

        {kit.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Kit sem componentes ainda.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Componente</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead className="text-right">Qtd por kit</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {kit.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.produto.nome}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {c.produto.sku ?? "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {Number(c.quantidade).toFixed(3).replace(/\.?0+$/, "")} {c.produto.unidade}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

function AbaVendas({ resumo, vendas, ocs }: { resumo: any; vendas: any[]; ocs: any[] }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Receita ({resumo.periodoDias}d)
            </p>
            <p className="text-xl font-bold">{formatCurrency(resumo.receita)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Unidades vendidas
            </p>
            <p className="text-xl font-bold font-mono">{resumo.unidades.toFixed(0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Transações
            </p>
            <p className="text-xl font-bold font-mono">{resumo.transacoes}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="px-6 py-3 border-b border-border flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold">Vendas recentes</h3>
          </div>
          {vendas.length === 0 ? (
            <div className="p-12 text-center text-sm text-muted-foreground">
              Sem vendas registradas
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Data</TableHead>
                  <TableHead>Local</TableHead>
                  <TableHead>Canal</TableHead>
                  <TableHead className="text-right">Qtd</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vendas.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(v.createdAt)}
                    </TableCell>
                    <TableCell className="text-sm">{v.mercado.nome}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px]">
                        {v.canal}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {Number(v.quantidade).toFixed(3).replace(/\.?0+$/, "")}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatCurrency(Number(v.valorTotal))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="px-6 py-3 border-b border-border flex items-center gap-2">
            <Truck className="w-4 h-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold">Ordens de compra</h3>
          </div>
          {ocs.length === 0 ? (
            <div className="p-12 text-center text-sm text-muted-foreground">
              Sem ordens de compra registradas
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Data</TableHead>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Qtd</TableHead>
                  <TableHead className="text-right">Recebida</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ocs.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(o.ordemCompra.createdAt)}
                    </TableCell>
                    <TableCell className="text-sm">{o.ordemCompra.fornecedor.nome}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px]">
                        {o.ordemCompra.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {Number(o.quantidade).toFixed(3).replace(/\.?0+$/, "")}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {o.quantidadeRecebida != null
                        ? Number(o.quantidadeRecebida).toFixed(3).replace(/\.?0+$/, "")
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
