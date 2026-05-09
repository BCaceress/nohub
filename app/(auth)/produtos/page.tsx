"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Link from "next/link";
import {
  Package,
  Plus,
  Search,
  TrendingUp,
  Pencil,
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
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Badge,
  Input,
  Label,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Skeleton,
} from "@/components/ui/index";
import { Dialog, Select } from "@/components/ui/forms";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { formatCurrency } from "@/lib/utils";
import { categoryColor } from "@/lib/category-colors";
import { toast } from "sonner";
import {
  WizardCadastro,
  type ProdutoWizardPayload,
} from "@/components/produtos/wizard-cadastro";

const ICONE_MAP: Record<string, React.ElementType> = {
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
  Package,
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
};

function CategoriaIcone({
  icone,
  cor,
}: {
  icone: string | null;
  cor: string | null;
}) {
  const Comp = ICONE_MAP[icone ?? ""] ?? Tag;
  return <Comp size={11} style={{ color: categoryColor(cor) }} />;
}

interface Produto {
  id: string;
  nome: string;
  sku?: string;
  codigoBarras?: string;
  descricao?: string;
  categoria?: string;
  unidade: string;
  precoVenda: number;
  precoCusto?: number;
  margemLucro?: number;
  imagemUrl?: string;
  ativo: boolean;
  ncm?: string;
  cest?: string;
  cfop?: string;
  aliquotaIcms?: number;
  estoqueMinimoMercado?: number;
  estoqueMinimoCD?: number;
}

interface Subcategoria {
  id: string;
  nome: string;
  cor: string | null;
  icone: string | null;
}
interface Categoria {
  id: string;
  nome: string;
  cor: string | null;
  icone: string | null;
  subcategorias: Subcategoria[];
}

export default function ProdutosPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editando, setEditando] = useState<Produto | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Produto | null>(null);
  const [search, setSearch] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [mostrarInativos, setMostrarInativos] = useState(false);

  const { data, isLoading } = useQuery<{ data: Produto[] }>({
    queryKey: ["produtos", search, filtroCategoria, mostrarInativos],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (filtroCategoria) params.set("categoria", filtroCategoria);
      if (mostrarInativos) params.set("incluirInativos", "true");
      return fetch(`/api/produtos?${params}`).then((r) => r.json());
    },
  });

  const { data: catData } = useQuery<{ data: Categoria[] }>({
    queryKey: ["categorias"],
    queryFn: () => fetch("/api/categorias").then((r) => r.json()),
  });

  const categorias = catData?.data ?? [];

  const criar = useMutation({
    mutationFn: (body: ProdutoWizardPayload) =>
      fetch("/api/produtos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then((r) => r.json()),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(
          typeof res.error === "string" ? res.error : "Erro de validação",
        );
        return;
      }
      toast.success("Produto criado!");
      qc.invalidateQueries({ queryKey: ["produtos"] });
      fecharDialog();
    },
  });

  const atualizar = useMutation({
    mutationFn: ({ id, body }: { id: string; body: ProdutoWizardPayload }) =>
      fetch(`/api/produtos?id=${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then((r) => r.json()),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(
          typeof res.error === "string" ? res.error : "Erro de validação",
        );
        return;
      }
      toast.success("Produto atualizado!");
      qc.invalidateQueries({ queryKey: ["produtos"] });
      fecharDialog();
    },
  });

  const excluir = useMutation({
    mutationFn: (id: string) =>
      fetch(`/api/produtos?id=${id}`, { method: "DELETE" }).then((r) =>
        r.json(),
      ),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Produto desativado!");
      qc.invalidateQueries({ queryKey: ["produtos"] });
      setConfirmDelete(null);
    },
  });

  function abrirCriar() {
    setEditando(null);
    setOpen(true);
  }

  function abrirEditar(p: Produto) {
    setEditando(p);
    setOpen(true);
  }

  function fecharDialog() {
    setOpen(false);
    setEditando(null);
  }

  function wizardInitial(p: Produto | null) {
    if (!p) return undefined;
    let catPaiNome = "";
    let subNome = "";
    if (p.categoria) {
      const catPai = categorias.find((c) => c.nome === p.categoria);
      if (catPai) {
        catPaiNome = catPai.nome;
      } else {
        for (const c of categorias) {
          const sub = c.subcategorias.find((s) => s.nome === p.categoria);
          if (sub) {
            catPaiNome = c.nome;
            subNome = sub.nome;
            break;
          }
        }
      }
    }
    return {
      codigoBarras: p.codigoBarras ?? "",
      nome: p.nome,
      imagemUrl: p.imagemUrl ?? "",
      categoriaPaiNome: catPaiNome,
      subcategoriaNome: subNome,
      unidade: p.unidade,
      sku: p.sku ?? "",
      precoVenda: p.precoVenda
        ? String(Math.round(Number(p.precoVenda) * 100))
        : "",
      precoCusto: p.precoCusto
        ? String(Math.round(Number(p.precoCusto) * 100))
        : "",
      estoqueMinimoMercado: p.estoqueMinimoMercado
        ? String(p.estoqueMinimoMercado)
        : "",
      estoqueMinimoCD: p.estoqueMinimoCD ? String(p.estoqueMinimoCD) : "",
      porLocal: false,
      overrides: {},
      ncm: p.ncm ?? "",
      cest: p.cest ?? "",
      cfop: p.cfop ?? "",
      aliquotaIcms: p.aliquotaIcms ? String(p.aliquotaIcms) : "",
      ativo: p.ativo,
    };
  }

  function onSalvarWizard(payload: ProdutoWizardPayload) {
    if (editando) {
      atualizar.mutate({ id: editando.id, body: payload });
    } else {
      criar.mutate(payload);
    }
  }

  const produtos = data?.data ?? [];
  const isPending = criar.isPending || atualizar.isPending;

  function getCatInfo(nome?: string) {
    if (!nome) return null;
    return (
      categorias.find((c) => c.nome === nome) ??
      categorias.flatMap((c) => c.subcategorias).find((s) => s.nome === nome) ??
      null
    );
  }

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Produtos</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Catálogo completo de produtos
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" className="gap-2">
            <Link href="/produtos/importar">
              <FileSpreadsheet className="w-4 h-4" /> Importar planilha
            </Link>
          </Button>
          <Button
            onClick={abrirCriar}
            className="gap-2 shadow-lg shadow-primary/20"
          >
            <Plus className="w-4 h-4" /> Novo Produto
          </Button>
        </div>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, SKU ou código de barras..."
            className="pl-9"
          />
        </div>
        <div className="w-52">
          <Select
            value={filtroCategoria}
            onChange={(e) => setFiltroCategoria(e.target.value)}
          >
            <option value="">Todas as categorias</option>
            {categorias.flatMap((c) => [
              <option key={c.id} value={c.nome}>
                {c.nome}
              </option>,
              ...c.subcategorias.map((s) => (
                <option key={s.id} value={s.nome}>
                  ↳ {s.nome}
                </option>
              )),
            ])}
          </Select>
        </div>
        <Button
          variant={mostrarInativos ? "default" : "outline"}
          size="sm"
          className="whitespace-nowrap"
          onClick={() => setMostrarInativos((v) => !v)}
        >
          {mostrarInativos ? "Ocultar inativos" : "Ver inativos"}
        </Button>
      </div>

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
                {search
                  ? "Nenhum produto encontrado"
                  : "Nenhum produto cadastrado ainda"}
              </p>
              {!search && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={abrirCriar}
                  className="gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar produto
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Produto</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>SKU / Barras</TableHead>
                  <TableHead className="text-right">Custo</TableHead>
                  <TableHead className="text-right">Venda</TableHead>
                  <TableHead className="text-right">Margem</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {produtos.map((p) => {
                  const catInfo = getCatInfo(p.categoria);
                  return (
                    <TableRow
                      key={p.id}
                      className={!p.ativo ? "opacity-50" : ""}
                    >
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
                            <span className="font-medium text-foreground block">
                              {p.nome}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {p.unidade}
                            </span>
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
                            <CategoriaIcone
                              icone={catInfo?.icone ?? null}
                              cor={catInfo?.cor ?? null}
                            />
                            {p.categoria}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">
                            —
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="text-xs text-muted-foreground space-y-0.5">
                          {p.sku && <div className="font-mono">{p.sku}</div>}
                          {p.codigoBarras && <div>{p.codigoBarras}</div>}
                          {!p.sku && !p.codigoBarras && "—"}
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {p.precoCusto
                          ? formatCurrency(Number(p.precoCusto))
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-foreground">
                        {formatCurrency(Number(p.precoVenda))}
                      </TableCell>
                      <TableCell className="text-right">
                        {p.margemLucro ? (
                          <span
                            className={`text-xs font-medium flex items-center justify-end gap-0.5 ${Number(p.margemLucro) >= 30 ? "text-success" : Number(p.margemLucro) >= 15 ? "text-warning" : "text-destructive"}`}
                          >
                            <TrendingUp className="w-3 h-3" />
                            {Number(p.margemLucro).toFixed(1)}%
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={p.ativo ? "success" : "secondary"}
                          className="text-xs"
                        >
                          {p.ativo ? "Ativo" : "Inativo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                            onClick={() => abrirEditar(p)}
                            title="Editar"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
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
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={open}
        onClose={fecharDialog}
        title={editando ? "Editar Produto" : "Novo Produto"}
        className="max-w-3xl"
      >
        {open && (
          <WizardCadastro
            initial={wizardInitial(editando)}
            modoEdicao={!!editando}
            onSalvar={onSalvarWizard}
            onCancel={fecharDialog}
            enviando={isPending}
          />
        )}
      </Dialog>

      <AlertDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) excluir.mutate(confirmDelete.id);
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
    </div>
  );
}
