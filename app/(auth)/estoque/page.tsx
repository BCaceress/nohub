"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  BarChart3,
  AlertTriangle,
  ArrowUpCircle,
  ArrowDownCircle,
  RefreshCw,
  Filter,
  Plus,
  Package,
  Store,
  Search,
  TrendingDown,
  Zap,
  Warehouse,
  ArrowRightLeft,
  Download,
  Clock,
  Settings2,
} from "lucide-react";
import Link from "next/link";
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
import { Dialog, Select, Textarea } from "@/components/ui/forms";
import { toast } from "sonner";

interface Produto {
  id: string;
  nome: string;
  sku?: string;
  categoria?: string;
}
interface Mercado {
  id: string;
  nome: string;
  tipo: string;
  condominio?: string;
}
interface EstoqueItem {
  id: string;
  quantidade: number;
  minimo: number;
  quantidadeIdeal: number;
  ultimaReposicao?: string | null;
  diasParaZerar: number | null;
  produto: { id: string; nome: string; categoria?: string; sku?: string };
  mercado: { id: string; nome: string; tipo: string };
}

const TIPOS_MOVIMENTO = [
  {
    value: "ENTRADA",
    label: "↑ Entrada",
    desc: "Reposição / recebimento",
    icon: ArrowUpCircle,
    cor: "text-success",
  },
  {
    value: "SAIDA",
    label: "↓ Saída",
    desc: "Consumo / retirada",
    icon: ArrowDownCircle,
    cor: "text-warning",
  },
  {
    value: "AJUSTE",
    label: "⟳ Ajuste",
    desc: "Inventário / correção",
    icon: RefreshCw,
    cor: "text-primary",
  },
  {
    value: "PERDA",
    label: "✕ Perda",
    desc: "Quebra / vencimento",
    icon: TrendingDown,
    cor: "text-destructive",
  },
];

export default function EstoquePage() {
  const qc = useQueryClient();
  const [filtroAlertas, setFiltroAlertas] = useState(false);
  const [filtroTipo, setFiltroTipo] = useState<"TODOS" | "CD" | "MERCADO">(
    "TODOS",
  );
  const [buscaProduto, setBuscaProduto] = useState("");
  const [openAjuste, setOpenAjuste] = useState(false);

  // Config de minimo/ideal por estoque
  const [openConfig, setOpenConfig] = useState<EstoqueItem | null>(null);
  const [configMinimo, setConfigMinimo] = useState("");
  const [configIdeal, setConfigIdeal] = useState("");

  // Form do ajuste
  const [produtoId, setProdutoId] = useState("");
  const [mercadoId, setMercadoId] = useState("");
  const [quantidade, setQuantidade] = useState("");
  const [tipo, setTipo] = useState("ENTRADA");
  const [observacao, setObservacao] = useState("");
  const [produtoSearch, setProdutoSearch] = useState("");

  // Reposição do CD
  const [openReposicao, setOpenReposicao] = useState<EstoqueItem | null>(null);
  const [cdOrigemId, setCdOrigemId] = useState("");
  const [qtdReposicao, setQtdReposicao] = useState("");

  const reporDoCD = useMutation({
    mutationFn: (body: any) =>
      fetch("/api/transferencias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then((r) => r.json()),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Transferência criada! Estoque repostado.");
      qc.invalidateQueries({ queryKey: ["estoque"] });
      setOpenReposicao(null);
      setCdOrigemId("");
      setQtdReposicao("");
    },
  });

  const salvarConfig = useMutation({
    mutationFn: ({
      id,
      minimo,
      quantidadeIdeal,
    }: {
      id: string;
      minimo: number;
      quantidadeIdeal: number;
    }) =>
      fetch(`/api/estoque/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ minimo, quantidadeIdeal }),
      }).then((r) => r.json()),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Configuração salva!");
      qc.invalidateQueries({ queryKey: ["estoque"] });
      setOpenConfig(null);
    },
  });

  function abrirConfig(item: EstoqueItem) {
    setConfigMinimo(String(Number(item.minimo) || ""));
    setConfigIdeal(String(Number(item.quantidadeIdeal) || ""));
    setOpenConfig(item);
  }

  function abrirReposicaoCD(item: EstoqueItem) {
    const sugestao = Math.max(
      1,
      Number(item.minimo) * 2 - Number(item.quantidade),
    );
    setQtdReposicao(String(Math.ceil(sugestao)));
    setCdOrigemId("");
    setOpenReposicao(item);
  }

  const { data, isLoading } = useQuery<{ data: EstoqueItem[] }>({
    queryKey: ["estoque", filtroAlertas],
    queryFn: () =>
      fetch(`/api/estoque?alertas=${filtroAlertas}`).then((r) => r.json()),
  });

  const { data: produtosData } = useQuery<{ data: Produto[] }>({
    queryKey: ["produtos"],
    queryFn: () => fetch("/api/produtos").then((r) => r.json()),
    enabled: openAjuste,
  });

  const { data: mercadosData } = useQuery<{ data: Mercado[] }>({
    queryKey: ["mercados"],
    queryFn: () => fetch("/api/mercados").then((r) => r.json()),
    enabled: openAjuste,
  });

  const { data: cdsData } = useQuery<{ data: Mercado[] }>({
    queryKey: ["mercados", "CD"],
    queryFn: () => fetch("/api/mercados?tipo=CD").then((r) => r.json()),
    enabled: !!openReposicao,
  });

  const registrarAjuste = useMutation({
    mutationFn: (body: any) =>
      fetch("/api/estoque", {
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
      toast.success("Movimentação registrada!");
      qc.invalidateQueries({ queryKey: ["estoque"] });
      resetForm();
      setOpenAjuste(false);
    },
  });

  function resetForm() {
    setProdutoId("");
    setMercadoId("");
    setQuantidade("");
    setTipo("ENTRADA");
    setObservacao("");
    setProdutoSearch("");
  }

  function exportarCSVReposicao() {
    const itens = estoques.filter(
      (e) => Number(e.quantidade) <= Number(e.minimo),
    );
    if (itens.length === 0) {
      toast.info("Nenhum produto abaixo do mínimo para exportar");
      return;
    }
    const header = [
      "Produto",
      "SKU",
      "Mercado",
      "Estoque Atual",
      "Mínimo",
      "Sugestão Reposição",
      "Duração Estimada",
    ];
    const rows = itens.map((e) => {
      const sugestao = Math.max(0, Number(e.minimo) * 2 - Number(e.quantidade));
      const duracao = e.diasParaZerar != null ? `${e.diasParaZerar} dias` : "—";
      return [
        e.produto.nome,
        e.produto.sku ?? "",
        e.mercado.nome,
        Number(e.quantidade),
        Number(e.minimo),
        sugestao,
        duracao,
      ];
    });
    const csv = [header, ...rows].map((r) => r.join(";")).join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reposicao-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function abrirComSugestao(item: EstoqueItem) {
    setProdutoId(item.produto.id);
    setMercadoId(item.mercado.id);
    setTipo("ENTRADA");
    setQuantidade("");
    setProdutoSearch(item.produto.nome);
    setOpenAjuste(true);
  }

  const estoques = data?.data ?? [];
  const alertas = estoques.filter(
    (e) => Number(e.quantidade) <= Number(e.minimo),
  );

  const produtosFiltrados = (produtosData?.data ?? []).filter(
    (p) =>
      !produtoSearch ||
      p.nome.toLowerCase().includes(produtoSearch.toLowerCase()) ||
      (p.sku ?? "").toLowerCase().includes(produtoSearch.toLowerCase()),
  );

  const mercados = mercadosData?.data ?? [];
  const cds = cdsData?.data ?? [];
  const produtoSelecionado = produtosData?.data?.find(
    (p) => p.id === produtoId,
  );

  // Estoque filtrado por busca e tipo
  const estoquesFiltrados = estoques
    .filter(
      (e) =>
        !buscaProduto ||
        e.produto.nome.toLowerCase().includes(buscaProduto.toLowerCase()),
    )
    .filter((e) => filtroTipo === "TODOS" || e.mercado.tipo === filtroTipo);

  const totalCD = estoques.filter((e) => e.mercado.tipo === "CD").length;
  const totalMercado = estoques.filter(
    (e) => e.mercado.tipo === "MERCADO",
  ).length;

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Estoque</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Controle de inventário por local
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={exportarCSVReposicao}
          >
            <Download className="w-4 h-4" />
            Exportar reposição
          </Button>
          <Link href="/transferencias">
            <Button variant="outline" className="gap-2">
              <ArrowRightLeft className="w-4 h-4" />
              Transferir
            </Button>
          </Link>
          <Button
            variant="outline"
            onClick={() => setFiltroAlertas(!filtroAlertas)}
            className={`gap-2 ${filtroAlertas ? "border-warning text-warning" : ""}`}
          >
            <Filter className="w-4 h-4" />
            {filtroAlertas ? "Ver todos" : "Só alertas"}
          </Button>
          <Button
            onClick={() => {
              resetForm();
              setOpenAjuste(true);
            }}
            className="gap-2 shadow-lg shadow-primary/20"
          >
            <Plus className="w-4 h-4" /> Nova movimentação
          </Button>
        </div>
      </div>

      {/* Tabs tipo de local */}
      <div className="flex gap-2">
        {(
          [
            { value: "TODOS", label: "Todos", count: estoques.length },
            { value: "CD", label: "CDs", count: totalCD, icon: Warehouse },
            {
              value: "MERCADO",
              label: "Mercados",
              count: totalMercado,
              icon: Store,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.value}
            onClick={() => setFiltroTipo(tab.value)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${filtroTipo === tab.value ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}
          >
            {"icon" in tab && <tab.icon className="w-3.5 h-3.5" />}
            {tab.label}
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] ${filtroTipo === tab.value ? "bg-primary-foreground/20 text-primary-foreground" : "bg-background text-muted-foreground"}`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Banner alertas */}
      {alertas.length > 0 && !filtroAlertas && (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">
                  {alertas.length} produto{alertas.length !== 1 ? "s" : ""}{" "}
                  abaixo do mínimo
                </p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {alertas.slice(0, 4).map((e) => (
                    <div key={e.id} className="flex items-center gap-1">
                      <button
                        onClick={() => abrirComSugestao(e)}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-l-lg bg-warning/15 border border-warning/30 text-xs text-warning hover:bg-warning/25 transition-colors"
                      >
                        <Zap className="w-3 h-3" />
                        {e.produto.nome} — {e.mercado.nome}
                        <span className="font-bold">
                          ({Number(e.quantidade)}↓{Number(e.minimo)})
                        </span>
                      </button>
                      {e.mercado.tipo === "MERCADO" && (
                        <button
                          onClick={() => abrirReposicaoCD(e)}
                          className="flex items-center gap-1 px-2 py-1 rounded-r-lg bg-primary/15 border border-primary/30 text-xs text-primary hover:bg-primary/25 transition-colors border-l-0"
                          title="Transferir do CD"
                        >
                          <Warehouse className="w-3 h-3" />
                          CD
                        </button>
                      )}
                    </div>
                  ))}
                  {alertas.length > 4 && (
                    <button
                      onClick={() => setFiltroAlertas(true)}
                      className="text-xs text-warning underline underline-offset-2"
                    >
                      +{alertas.length - 4} mais
                    </button>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Busca */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={buscaProduto}
          onChange={(e) => setBuscaProduto(e.target.value)}
          placeholder="Filtrar produto..."
          className="pl-9"
        />
      </div>

      {/* Tabela */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          ) : estoquesFiltrados.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <BarChart3 className="w-10 h-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                {filtroAlertas
                  ? "Nenhum alerta de reposição!"
                  : buscaProduto
                    ? "Nenhum produto encontrado"
                    : "Nenhum estoque registrado"}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Produto</TableHead>
                  <TableHead>Mercado</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-right">Qtd atual</TableHead>
                  <TableHead className="text-right">Mínimo</TableHead>
                  <TableHead className="text-right">Ideal</TableHead>
                  <TableHead className="text-right">Duração</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                  <TableHead className="text-right">Ação rápida</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {estoquesFiltrados.map((e) => {
                  const critico = Number(e.quantidade) <= Number(e.minimo);
                  const baixo = Number(e.quantidade) <= Number(e.minimo) * 1.5;
                  return (
                    <TableRow key={e.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center shrink-0">
                            <Package className="w-3.5 h-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <span className="font-medium text-foreground block text-sm">
                              {e.produto.nome}
                            </span>
                            {e.produto.sku && (
                              <span className="text-[11px] text-muted-foreground font-mono">
                                {e.produto.sku}
                              </span>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-muted-foreground text-sm">
                          {e.mercado.tipo === "CD" ? (
                            <Warehouse className="w-3.5 h-3.5 shrink-0 text-accent" />
                          ) : (
                            <Store className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{e.mercado.nome}</span>
                          {e.mercado.tipo === "CD" && (
                            <Badge
                              variant="secondary"
                              className="text-[10px] px-1.5 py-0"
                            >
                              CD
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {e.produto.categoria ? (
                          <Badge variant="secondary" className="text-xs">
                            {e.produto.categoria}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <span
                          className={`font-bold text-base ${critico ? "text-destructive" : baixo ? "text-warning" : "text-success"}`}
                        >
                          {Number(e.quantidade)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground text-sm">
                        {Number(e.minimo) || "—"}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground text-sm">
                        {Number(e.quantidadeIdeal) > 0 ? (
                          <span className="text-info font-medium">
                            {Number(e.quantidadeIdeal)}
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {e.diasParaZerar != null ? (
                          <span
                            className={`text-xs font-medium flex items-center justify-end gap-1 ${e.diasParaZerar <= 3 ? "text-destructive" : e.diasParaZerar <= 7 ? "text-warning" : "text-muted-foreground"}`}
                          >
                            <Clock className="w-3 h-3" />
                            {e.diasParaZerar}d
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground/40">
                            —
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {critico ? (
                          <Badge
                            variant="destructive"
                            className="text-xs gap-1 animate-pulse"
                          >
                            <AlertTriangle className="w-3 h-3" />
                            Crítico
                          </Badge>
                        ) : baixo ? (
                          <Badge variant="warning" className="text-xs">
                            Baixo
                          </Badge>
                        ) : (
                          <Badge variant="success" className="text-xs">
                            Normal
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 gap-1.5 text-xs text-muted-foreground hover:text-foreground px-2"
                            onClick={() => abrirConfig(e)}
                            title="Configurar mínimo e ideal"
                          >
                            <Settings2 className="w-3.5 h-3.5" />
                            Config
                          </Button>
                          {e.mercado.tipo === "MERCADO" && critico && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 gap-1.5 text-xs text-primary hover:text-primary hover:bg-primary/10 px-2"
                              onClick={() => abrirReposicaoCD(e)}
                              title="Transferir do CD"
                            >
                              <Warehouse className="w-3.5 h-3.5" />
                              CD
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 gap-1.5 text-xs text-muted-foreground hover:text-primary px-2"
                            onClick={() => abrirComSugestao(e)}
                          >
                            <ArrowUpCircle className="w-3.5 h-3.5" />
                            Repor
                          </Button>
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

      {/* Dialog movimentação — com dropdowns reais */}
      <Dialog
        open={openAjuste}
        onClose={() => {
          setOpenAjuste(false);
          resetForm();
        }}
        title="Registrar Movimentação"
      >
        <div className="space-y-5">
          {/* Tipo — cards clicáveis */}
          <div>
            <Label className="mb-2 block">Tipo de movimentação</Label>
            <div className="grid grid-cols-2 gap-2">
              {TIPOS_MOVIMENTO.map((t) => {
                const Icon = t.icon;
                const ativo = tipo === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setTipo(t.value)}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all ${ativo ? "border-primary bg-primary/10" : "border-border hover:border-muted-foreground/40 hover:bg-muted/30"}`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${ativo ? "text-primary" : t.cor}`}
                    />
                    <div>
                      <p
                        className={`text-sm font-medium ${ativo ? "text-primary" : "text-foreground"}`}
                      >
                        {t.label}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {t.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Produto — com busca inline */}
          <div className="space-y-1.5">
            <Label>Produto</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                value={produtoSearch}
                onChange={(e) => {
                  setProdutoSearch(e.target.value);
                  if (!e.target.value) setProdutoId("");
                }}
                placeholder="Buscar produto por nome ou SKU..."
                className="pl-9"
              />
            </div>
            {produtoSearch && !produtoId && produtosFiltrados.length > 0 && (
              <div className="border border-border rounded-xl bg-card shadow-lg max-h-40 overflow-y-auto">
                {produtosFiltrados.slice(0, 8).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-muted/50 text-left transition-colors"
                    onClick={() => {
                      setProdutoId(p.id);
                      setProdutoSearch(p.nome);
                    }}
                  >
                    <Package className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <span className="text-sm text-foreground flex-1">
                      {p.nome}
                    </span>
                    {p.sku && (
                      <span className="text-[10px] text-muted-foreground font-mono">
                        {p.sku}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
            {produtoId && produtoSelecionado && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/10 border border-primary/20">
                <Package className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="text-sm text-foreground flex-1 font-medium">
                  {produtoSelecionado.nome}
                </span>
                <button
                  onClick={() => {
                    setProdutoId("");
                    setProdutoSearch("");
                  }}
                  className="text-muted-foreground hover:text-foreground text-xs"
                >
                  ✕
                </button>
              </div>
            )}
          </div>

          {/* Mercado */}
          <div className="space-y-1.5">
            <Label>Mercado</Label>
            <Select
              value={mercadoId}
              onChange={(e) => setMercadoId(e.target.value)}
            >
              <option value="">Selecione o mercado...</option>
              {mercados.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                  {m.condominio ? ` — ${m.condominio}` : ""}
                </option>
              ))}
            </Select>
          </div>

          {/* Quantidade */}
          <div className="space-y-1.5">
            <Label>
              Quantidade
              {tipo === "AJUSTE" && (
                <span className="text-xs text-muted-foreground ml-1.5">
                  (valor final do estoque)
                </span>
              )}
            </Label>
            <Input
              type="number"
              step="1"
              min="0"
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
              placeholder={
                tipo === "AJUSTE"
                  ? "Quantidade total em estoque"
                  : "Quantidade a movimentar"
              }
              className="text-lg font-bold"
            />
            {/* Sugestões rápidas de quantidade */}
            {tipo !== "AJUSTE" && (
              <div className="flex gap-1.5">
                {[1, 5, 10, 12, 24].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuantidade(String(q))}
                    className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${quantidade === String(q) ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-muted-foreground/40"}`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Observação */}
          <div className="space-y-1.5">
            <Label>
              Observação{" "}
              <span className="text-muted-foreground font-normal">
                (opcional)
              </span>
            </Label>
            <Textarea
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Fornecedor, nota fiscal, motivo da perda..."
              rows={2}
            />
          </div>

          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setOpenAjuste(false);
                resetForm();
              }}
            >
              Cancelar
            </Button>
            <Button
              className="flex-1"
              disabled={
                !produtoId ||
                !mercadoId ||
                !quantidade ||
                registrarAjuste.isPending
              }
              onClick={() =>
                registrarAjuste.mutate({
                  produtoId,
                  mercadoId,
                  quantidade: parseFloat(quantidade),
                  tipo,
                  observacao: observacao || undefined,
                })
              }
            >
              {registrarAjuste.isPending ? "Salvando..." : "Registrar"}
            </Button>
          </div>
        </div>
      </Dialog>
      {/* Dialog Repor do CD */}
      <Dialog
        open={!!openReposicao}
        onClose={() => setOpenReposicao(null)}
        title="Repor do CD"
      >
        {openReposicao && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-muted/50 border border-border">
              <p className="text-xs text-muted-foreground mb-1">
                Produto a repor
              </p>
              <p className="font-semibold text-foreground">
                {openReposicao.produto.nome}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Destino:{" "}
                <span className="text-foreground font-medium">
                  {openReposicao.mercado.nome}
                </span>
                {" · "}Estoque atual:{" "}
                <span className="text-destructive font-semibold">
                  {Number(openReposicao.quantidade)}
                </span>
                {" · "}Mínimo: {Number(openReposicao.minimo)}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>CD de origem *</Label>
              {cds.length === 0 ? (
                <p className="text-sm text-warning">Nenhum CD cadastrado.</p>
              ) : (
                <Select
                  value={cdOrigemId}
                  onChange={(e) => setCdOrigemId(e.target.value)}
                >
                  <option value="">Selecione o CD...</option>
                  {cds.map((cd) => (
                    <option key={cd.id} value={cd.id}>
                      {cd.nome}
                    </option>
                  ))}
                </Select>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Quantidade a transferir *</Label>
              <Input
                type="number"
                min="1"
                step="1"
                value={qtdReposicao}
                onChange={(e) => setQtdReposicao(e.target.value)}
                placeholder="Qtd"
              />
              <p className="text-xs text-muted-foreground">
                Sugestão:{" "}
                {Math.max(
                  1,
                  Math.ceil(
                    Number(openReposicao.minimo) * 2 -
                      Number(openReposicao.quantidade),
                  ),
                )}{" "}
                un. para atingir 2× o mínimo
              </p>
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setOpenReposicao(null)}
              >
                Cancelar
              </Button>
              <Button
                className="flex-1 gap-1.5"
                disabled={
                  !cdOrigemId ||
                  !qtdReposicao ||
                  reporDoCD.isPending ||
                  cds.length === 0
                }
                onClick={() =>
                  reporDoCD.mutate({
                    origemId: cdOrigemId,
                    destinoId: openReposicao.mercado.id,
                    itens: [
                      {
                        produtoId: openReposicao.produto.id,
                        quantidade: parseFloat(qtdReposicao),
                      },
                    ],
                    observacao: `Reposição automática — estoque mínimo atingido`,
                  })
                }
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                {reporDoCD.isPending ? "Transferindo..." : "Transferir do CD"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
      {/* Dialog Configurar mínimo e ideal */}
      <Dialog
        open={!!openConfig}
        onClose={() => setOpenConfig(null)}
        title={
          openConfig ? `Configurar — ${openConfig.produto.nome}` : "Configurar"
        }
      >
        {openConfig && (
          <div className="space-y-5">
            <div className="p-3 rounded-xl bg-muted/50 border border-border text-sm">
              <span className="text-muted-foreground">Local: </span>
              <span className="font-medium">{openConfig.mercado.nome}</span>
              <span
                className={`ml-2 text-xs px-1.5 py-0.5 rounded-full ${openConfig.mercado.tipo === "CD" ? "bg-accent/20 text-accent" : "bg-muted text-muted-foreground"}`}
              >
                {openConfig.mercado.tipo}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="cfg-minimo">Quantidade mínima</Label>
                <Input
                  id="cfg-minimo"
                  type="number"
                  min="0"
                  step="1"
                  value={configMinimo}
                  onChange={(e) => setConfigMinimo(e.target.value)}
                  placeholder="0"
                />
                <p className="text-[11px] text-muted-foreground">
                  Alerta quando estoque cair abaixo deste valor.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cfg-ideal">Quantidade ideal</Label>
                <Input
                  id="cfg-ideal"
                  type="number"
                  min="0"
                  step="1"
                  value={configIdeal}
                  onChange={(e) => setConfigIdeal(e.target.value)}
                  placeholder="0"
                />
                <p className="text-[11px] text-muted-foreground">
                  Meta de reposição — quanto quer ter em estoque.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setOpenConfig(null)}
              >
                Cancelar
              </Button>
              <Button
                className="flex-1"
                disabled={salvarConfig.isPending}
                onClick={() =>
                  salvarConfig.mutate({
                    id: openConfig.id,
                    minimo: parseFloat(configMinimo) || 0,
                    quantidadeIdeal: parseFloat(configIdeal) || 0,
                  })
                }
              >
                {salvarConfig.isPending ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
