"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import Link from "next/link"
import {
  Package,
  Plus,
  Search,
  TrendingUp,
  Trash2,
  Tag,
  ShoppingCart,
  Coffee,
  Beer,
  Pizza,
  Apple,
  Beef,
  Fish,
  Carrot,
  Cake,
  Sandwich,
  Candy,
  IceCream,
  Milk,
  Wine,
  Droplets,
  Zap,
  Leaf,
  Flame,
  Star,
  Box,
  Archive,
  ShoppingBag,
  Truck,
  Store,
  Sparkles,
  Heart,
  Sun,
  Moon,
  Cloud,
  Snowflake,
  Shirt,
  Bath,
  Pill,
  Scissors,
  Wrench,
  Dumbbell,
  Baby,
  PawPrint,
  Flower2,
  Trees,
  Wheat,
  FileSpreadsheet,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Boxes,
  Download,
  CheckSquare,
  Square,
  Filter,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Badge,
  Input,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Skeleton,
} from "@/components/ui/index"
import { Dialog, Select } from "@/components/ui/forms"
import { AlertDialog } from "@/components/ui/alert-dialog"
import { formatCurrency } from "@/lib/utils"
import { categoryColor } from "@/lib/category-colors"
import { toast } from "sonner"
import {
  WizardCadastro,
  type ProdutoWizardPayload,
} from "@/components/produtos/wizard-cadastro"

const ICONE_MAP: Record<string, React.ElementType> = {
  Tag, ShoppingCart, Coffee, Beer, Pizza, Apple, Beef, Fish, Carrot, Cake,
  Sandwich, Candy, IceCream, Milk, Wine, Droplets, Zap, Leaf, Flame, Star,
  Package, Box, Archive, ShoppingBag, Truck, Store, Sparkles, Heart, Sun,
  Moon, Cloud, Snowflake, Shirt, Bath, Pill, Scissors, Wrench, Dumbbell,
  Baby, PawPrint, Flower2, Trees, Wheat,
}

function CategoriaIcone({ icone, cor }: { icone: string | null; cor: string | null }) {
  const Comp = ICONE_MAP[icone ?? ""] ?? Tag
  return <Comp size={11} style={{ color: categoryColor(cor) }} />
}

interface Produto {
  id: string
  nome: string
  sku?: string
  codigoBarras?: string
  descricao?: string
  categoria?: string
  unidade: string
  precoVenda: number
  precoCusto?: number
  margemLucro?: number
  imagemUrl?: string
  ativo: boolean
  tipo: "SIMPLES" | "KIT"
  ncm?: string
  cest?: string
  cfop?: string
  aliquotaIcms?: number
  estoqueMinimoMercado?: number
  estoqueMinimoCD?: number
  saldoTotal?: number
  incompleto?: boolean
}

interface Subcategoria { id: string; nome: string; cor: string | null; icone: string | null }
interface Categoria {
  id: string
  nome: string
  cor: string | null
  icone: string | null
  subcategorias: Subcategoria[]
}

type SortBy = "nome" | "sku" | "precoVenda" | "precoCusto" | "margemLucro" | "createdAt"
type FiltroSaude = "TODOS" | "INCOMPLETOS" | "SEM_CUSTO" | "SEM_FISCAL" | "SEM_IMAGEM"

export default function ProdutosPage() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<Produto | null>(null)
  const [bulkConfirm, setBulkConfirm] = useState<"ativar" | "desativar" | null>(null)

  const [search, setSearch] = useState("")
  const [filtroCategoria, setFiltroCategoria] = useState("")
  const [filtroTipo, setFiltroTipo] = useState<"" | "SIMPLES" | "KIT">("")
  const [filtroSaude, setFiltroSaude] = useState<FiltroSaude>("TODOS")
  const [mostrarInativos, setMostrarInativos] = useState(false)
  const [sortBy, setSortBy] = useState<SortBy>("nome")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc")
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(50)
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set())

  const queryKey = [
    "produtos",
    search,
    filtroCategoria,
    filtroTipo,
    filtroSaude,
    mostrarInativos,
    sortBy,
    sortOrder,
    page,
    perPage,
  ]

  const { data, isLoading } = useQuery<{
    data: Produto[]
    page: number
    perPage: number
    total: number
    totalPages: number
  }>({
    queryKey,
    queryFn: () => {
      const params = new URLSearchParams()
      if (search) params.set("search", search)
      if (filtroCategoria) params.set("categoria", filtroCategoria)
      if (filtroTipo) params.set("tipo", filtroTipo)
      if (mostrarInativos) params.set("incluirInativos", "true")
      if (filtroSaude === "INCOMPLETOS") params.set("incompletos", "true")
      if (filtroSaude === "SEM_CUSTO") params.set("semCusto", "true")
      if (filtroSaude === "SEM_FISCAL") params.set("semFiscal", "true")
      if (filtroSaude === "SEM_IMAGEM") params.set("semImagem", "true")
      params.set("sortBy", sortBy)
      params.set("sortOrder", sortOrder)
      params.set("page", String(page))
      params.set("perPage", String(perPage))
      return fetch(`/api/produtos?${params}`).then((r) => r.json())
    },
  })

  const { data: catData } = useQuery<{ data: Categoria[] }>({
    queryKey: ["categorias"],
    queryFn: () => fetch("/api/categorias").then((r) => r.json()),
  })
  const categorias = catData?.data ?? []

  const criar = useMutation({
    mutationFn: (body: ProdutoWizardPayload) =>
      fetch("/api/produtos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then((r) => r.json()),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(typeof res.error === "string" ? res.error : "Erro de validação")
        return
      }
      toast.success("Produto criado!")
      qc.invalidateQueries({ queryKey: ["produtos"] })
      setOpen(false)
    },
  })

  const excluir = useMutation({
    mutationFn: (id: string) =>
      fetch(`/api/produtos?id=${id}`, { method: "DELETE" }).then((r) => r.json()),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error)
        return
      }
      toast.success("Produto desativado!")
      qc.invalidateQueries({ queryKey: ["produtos"] })
      setConfirmDelete(null)
    },
  })

  const bulkUpdate = useMutation({
    mutationFn: async ({ ids, ativo }: { ids: string[]; ativo: boolean }) => {
      // Faz N PATCHs em paralelo
      const results = await Promise.all(
        ids.map((id) =>
          fetch(`/api/produtos/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ativo }),
          }).then((r) => r.json())
        )
      )
      return results
    },
    onSuccess: (results, variables) => {
      const erros = results.filter((r) => r.error).length
      if (erros > 0) toast.error(`${erros} falharam`)
      else
        toast.success(
          `${variables.ids.length} produto(s) ${
            variables.ativo ? "ativados" : "desativados"
          }`
        )
      qc.invalidateQueries({ queryKey: ["produtos"] })
      setSelecionados(new Set())
      setBulkConfirm(null)
    },
  })

  const produtos = data?.data ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1

  function toggleSort(by: SortBy) {
    if (sortBy === by) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc")
    } else {
      setSortBy(by)
      setSortOrder("asc")
    }
    setPage(1)
  }

  function toggleSelecionado(id: string) {
    setSelecionados((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleTodos() {
    if (produtos.every((p) => selecionados.has(p.id))) {
      setSelecionados((prev) => {
        const next = new Set(prev)
        for (const p of produtos) next.delete(p.id)
        return next
      })
    } else {
      setSelecionados((prev) => {
        const next = new Set(prev)
        for (const p of produtos) next.add(p.id)
        return next
      })
    }
  }

  function getCatInfo(nome?: string) {
    if (!nome) return null
    return (
      categorias.find((c) => c.nome === nome) ??
      categorias.flatMap((c) => c.subcategorias).find((s) => s.nome === nome) ??
      null
    )
  }

  const todosSelecionadosNaPagina =
    produtos.length > 0 && produtos.every((p) => selecionados.has(p.id))

  function exportarCSV() {
    if (produtos.length === 0) {
      toast.error("Nada pra exportar")
      return
    }
    const cols = [
      "id", "nome", "sku", "codigoBarras", "categoria", "tipo", "unidade",
      "precoVenda", "precoCusto", "margemLucro", "saldoTotal", "ncm", "cest",
      "cfop", "aliquotaIcms", "ativo",
    ]
    const escape = (v: unknown) => {
      if (v == null) return ""
      const s = String(v).replace(/"/g, '""')
      return /[",\n]/.test(s) ? `"${s}"` : s
    }
    const lines = [
      cols.join(","),
      ...produtos.map((p) =>
        cols.map((c) => escape((p as any)[c])).join(",")
      ),
    ]
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `produtos-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const idsSelecionados = useMemo(() => [...selecionados], [selecionados])

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Produtos</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Catálogo completo — clique numa linha pra abrir detalhes
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2" onClick={exportarCSV}>
            <Download className="w-4 h-4" /> Exportar CSV
          </Button>
          <Button asChild variant="outline" className="gap-2">
            <Link href="/produtos/importar">
              <FileSpreadsheet className="w-4 h-4" /> Importar planilha
            </Link>
          </Button>
          <Button onClick={() => setOpen(true)} className="gap-2 shadow-lg shadow-primary/20">
            <Plus className="w-4 h-4" /> Novo Produto
          </Button>
        </div>
      </div>

      <div className="flex gap-3 flex-wrap items-center">
        <div className="relative flex-1 min-w-[260px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Buscar por nome, SKU ou código de barras..."
            className="pl-9"
          />
        </div>
        <div className="w-48">
          <Select
            value={filtroCategoria}
            onChange={(e) => {
              setFiltroCategoria(e.target.value)
              setPage(1)
            }}
          >
            <option value="">Todas as categorias</option>
            {categorias.flatMap((c) => [
              <option key={c.id} value={c.nome}>{c.nome}</option>,
              ...c.subcategorias.map((s) => (
                <option key={s.id} value={s.nome}>↳ {s.nome}</option>
              )),
            ])}
          </Select>
        </div>
        <div className="w-32">
          <Select
            value={filtroTipo}
            onChange={(e) => {
              setFiltroTipo(e.target.value as any)
              setPage(1)
            }}
          >
            <option value="">Todos tipos</option>
            <option value="SIMPLES">Simples</option>
            <option value="KIT">Kit</option>
          </Select>
        </div>
        <div className="w-44">
          <Select
            value={filtroSaude}
            onChange={(e) => {
              setFiltroSaude(e.target.value as FiltroSaude)
              setPage(1)
            }}
          >
            <option value="TODOS">Saúde: todos</option>
            <option value="INCOMPLETOS">Incompletos</option>
            <option value="SEM_CUSTO">Sem custo</option>
            <option value="SEM_FISCAL">Sem NCM</option>
            <option value="SEM_IMAGEM">Sem imagem</option>
          </Select>
        </div>
        <Button
          variant={mostrarInativos ? "default" : "outline"}
          size="sm"
          onClick={() => {
            setMostrarInativos((v) => !v)
            setPage(1)
          }}
        >
          {mostrarInativos ? "Ocultar inativos" : "Ver inativos"}
        </Button>
      </div>

      {selecionados.size > 0 && (
        <div className="flex items-center gap-3 p-3 rounded-lg bg-primary/10 border border-primary/20">
          <Filter className="w-4 h-4 text-primary" />
          <span className="text-sm text-foreground">
            {selecionados.size} selecionado(s)
          </span>
          <div className="flex gap-2 ml-auto">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setBulkConfirm("ativar")}
              disabled={bulkUpdate.isPending}
            >
              Ativar
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setBulkConfirm("desativar")}
              disabled={bulkUpdate.isPending}
              className="text-destructive"
            >
              Desativar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelecionados(new Set())}
            >
              Limpar
            </Button>
          </div>
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          ) : produtos.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Package className="w-10 h-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                {search || filtroCategoria || filtroTipo || filtroSaude !== "TODOS"
                  ? "Nenhum produto encontrado"
                  : "Nenhum produto cadastrado ainda"}
              </p>
              {!search && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setOpen(true)}
                  className="gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Adicionar produto
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-10">
                    <button
                      onClick={toggleTodos}
                      className="text-muted-foreground hover:text-foreground"
                      title="Selecionar todos"
                    >
                      {todosSelecionadosNaPagina ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  </TableHead>
                  <SortableHead
                    label="Produto"
                    by="nome"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onClick={toggleSort}
                  />
                  <TableHead>Categoria</TableHead>
                  <SortableHead
                    label="SKU"
                    by="sku"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onClick={toggleSort}
                  />
                  <TableHead className="text-right">Saldo</TableHead>
                  <SortableHead
                    label="Custo"
                    by="precoCusto"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onClick={toggleSort}
                    align="right"
                  />
                  <SortableHead
                    label="Venda"
                    by="precoVenda"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onClick={toggleSort}
                    align="right"
                  />
                  <SortableHead
                    label="Margem"
                    by="margemLucro"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onClick={toggleSort}
                    align="right"
                  />
                  <TableHead>Tipo</TableHead>
                  <TableHead>Saúde</TableHead>
                  <TableHead className="text-right w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {produtos.map((p) => {
                  const catInfo = getCatInfo(p.categoria)
                  const sel = selecionados.has(p.id)
                  return (
                    <TableRow
                      key={p.id}
                      className={!p.ativo ? "opacity-50 cursor-pointer" : "cursor-pointer"}
                      onClick={(e) => {
                        // Bloqueia navegação se clicou no checkbox/ações
                        const t = e.target as HTMLElement
                        if (t.closest("button") || t.closest("a")) return
                        window.location.href = `/produtos/${p.id}`
                      }}
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => toggleSelecionado(p.id)}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          {sel ? (
                            <CheckSquare className="w-4 h-4 text-primary" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          {p.imagemUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.imagemUrl}
                              alt={p.nome}
                              className="w-9 h-9 rounded-lg object-cover shrink-0 border border-border"
                            />
                          ) : (
                            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-muted shrink-0">
                              <Package className="w-4 h-4 text-muted-foreground" />
                            </div>
                          )}
                          <div>
                            <span className="font-medium text-foreground block">{p.nome}</span>
                            <span className="text-xs text-muted-foreground">{p.unidade}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {p.categoria ? (
                          <Badge
                            variant="secondary"
                            className="text-xs gap-1"
                            style={
                              catInfo
                                ? {
                                    backgroundColor: catInfo.cor + "22",
                                    color: catInfo.cor ?? undefined,
                                    borderColor: catInfo.cor + "44",
                                  }
                                : {}
                            }
                          >
                            <CategoriaIcone icone={catInfo?.icone ?? null} cor={catInfo?.cor ?? null} />
                            {p.categoria}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="text-xs text-muted-foreground space-y-0.5">
                          {p.sku && <div className="font-mono">{p.sku}</div>}
                          {p.codigoBarras && <div>{p.codigoBarras}</div>}
                          {!p.sku && !p.codigoBarras && "—"}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        {p.tipo === "KIT" ? (
                          <span className="text-muted-foreground">virtual</span>
                        ) : (
                          (p.saldoTotal ?? 0).toFixed(3).replace(/\.?0+$/, "")
                        )}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {p.precoCusto ? formatCurrency(Number(p.precoCusto)) : "—"}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-foreground">
                        {formatCurrency(Number(p.precoVenda))}
                      </TableCell>
                      <TableCell className="text-right">
                        {p.margemLucro ? (
                          <span
                            className={`text-xs font-medium flex items-center justify-end gap-0.5 ${
                              Number(p.margemLucro) >= 30
                                ? "text-success"
                                : Number(p.margemLucro) >= 15
                                ? "text-warning"
                                : "text-destructive"
                            }`}
                          >
                            <TrendingUp className="w-3 h-3" />
                            {Number(p.margemLucro).toFixed(1)}%
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={p.tipo === "KIT" ? "info" : "secondary"}
                          className="text-[10px] gap-1"
                        >
                          {p.tipo === "KIT" && <Boxes className="w-3 h-3" />}
                          {p.tipo}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {!p.ativo ? (
                          <Badge variant="secondary" className="text-xs">Inativo</Badge>
                        ) : p.incompleto ? (
                          <Badge variant="warning" className="text-xs gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Incompleto
                          </Badge>
                        ) : (
                          <Badge variant="success" className="text-xs">OK</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        {p.ativo && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                            onClick={() => setConfirmDelete(p)}
                            title="Desativar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm">
        <div className="text-muted-foreground">
          {total > 0 && (
            <>
              Mostrando {(page - 1) * perPage + 1}–
              {Math.min(page * perPage, total)} de {total}
            </>
          )}
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={String(perPage)}
            onChange={(e) => {
              setPerPage(Number(e.target.value))
              setPage(1)
            }}
            className="w-24"
          >
            <option value="25">25 / pág</option>
            <option value="50">50 / pág</option>
            <option value="100">100 / pág</option>
            <option value="200">200 / pág</option>
          </Select>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              className="h-8 w-8 p-0"
              disabled={page === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="px-3 text-sm font-mono">
              {page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-8 w-8 p-0"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={open} onClose={() => setOpen(false)} title="Novo Produto" className="max-w-3xl">
        {open && (
          <WizardCadastro
            modoEdicao={false}
            onSalvar={(payload) => criar.mutate(payload)}
            onCancel={() => setOpen(false)}
            enviando={criar.isPending}
          />
        )}
      </Dialog>

      <AlertDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) excluir.mutate(confirmDelete.id)
        }}
        title="Desativar produto?"
        description={
          confirmDelete
            ? `"${confirmDelete.nome}" será ocultado do catálogo. Os dados são preservados e podem ser reativados depois.`
            : undefined
        }
        confirmText="Desativar"
        cancelText="Cancelar"
        variant="destructive"
        loading={excluir.isPending}
      />

      <AlertDialog
        open={!!bulkConfirm}
        onClose={() => setBulkConfirm(null)}
        onConfirm={() => {
          if (!bulkConfirm) return
          bulkUpdate.mutate({
            ids: idsSelecionados,
            ativo: bulkConfirm === "ativar",
          })
        }}
        title={
          bulkConfirm === "ativar"
            ? `Ativar ${selecionados.size} produto(s)?`
            : `Desativar ${selecionados.size} produto(s)?`
        }
        description={
          bulkConfirm === "ativar"
            ? "Os produtos voltam a aparecer no catálogo."
            : "Os produtos ficam ocultos. Dados preservados."
        }
        confirmText={bulkConfirm === "ativar" ? "Ativar" : "Desativar"}
        cancelText="Cancelar"
        variant={bulkConfirm === "desativar" ? "destructive" : undefined}
        loading={bulkUpdate.isPending}
      />
    </div>
  )
}

function SortableHead({
  label,
  by,
  sortBy,
  sortOrder,
  onClick,
  align,
}: {
  label: string
  by: SortBy
  sortBy: SortBy
  sortOrder: "asc" | "desc"
  onClick: (by: SortBy) => void
  align?: "right"
}) {
  const ativo = sortBy === by
  const Icon = ativo ? (sortOrder === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown
  return (
    <TableHead className={align === "right" ? "text-right" : ""}>
      <button
        onClick={() => onClick(by)}
        className={`inline-flex items-center gap-1 hover:text-foreground transition-colors ${
          ativo ? "text-foreground" : ""
        } ${align === "right" ? "ml-auto" : ""}`}
      >
        {label}
        <Icon className="w-3 h-3" />
      </button>
    </TableHead>
  )
}
