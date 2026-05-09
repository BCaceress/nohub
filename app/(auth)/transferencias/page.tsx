"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ArrowRightLeft,
  Plus,
  Package,
  Warehouse,
  Store,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Check,
  Printer,
  Truck,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, Input, Label, Skeleton } from "@/components/ui/index";
import { Dialog, Select, Textarea } from "@/components/ui/forms";
import { toast } from "sonner";
import { formatDate } from "@/lib/utils";

interface Mercado {
  id: string;
  nome: string;
  tipo: string;
  condominio?: string | null;
}
interface Produto {
  id: string;
  nome: string;
  sku?: string | null;
  unidade: string;
}
interface EstoqueItem {
  id: string;
  quantidade: number;
  minimo: number;
  produto: Produto;
  mercado: { id: string; nome: string };
}
interface TransferenciaItem {
  produto: Produto;
  quantidade: number;
}
interface Transferencia {
  id: string;
  createdAt: string;
  entregueEm?: string | null;
  status: "SEPARANDO" | "ENVIADO" | "ENTREGUE" | "CANCELADO";
  observacao?: string | null;
  origem: { id: string; nome: string; tipo: string };
  destino: { id: string; nome: string; tipo: string };
  itens: TransferenciaItem[];
}

const STATUS_CONFIG = {
  SEPARANDO: {
    label: "Separando",
    icon: Clock,
    color: "bg-warning/15 text-warning border-warning/30",
  },
  ENVIADO: {
    label: "Enviado",
    icon: Truck,
    color: "bg-primary/15 text-primary border-primary/30",
  },
  ENTREGUE: {
    label: "Entregue",
    icon: CheckCircle2,
    color: "bg-success/15 text-success border-success/30",
  },
  CANCELADO: {
    label: "Cancelado",
    icon: XCircle,
    color: "bg-muted text-muted-foreground border-border",
  },
} as const;

const PROXIMA_ACAO: Record<
  string,
  {
    label: string;
    status: string;
    variant?: "outline" | "default" | "destructive";
  }
> = {
  SEPARANDO: { label: "Marcar como Enviado", status: "ENVIADO" },
  ENVIADO: { label: "Confirmar Entrega", status: "ENTREGUE" },
};

function api(path: string, opts?: RequestInit) {
  return fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  }).then((r) => r.json());
}

export default function TransferenciasPage() {
  const qc = useQueryClient();
  const [openNova, setOpenNova] = useState(false);
  const [expandida, setExpandida] = useState<string | null>(null);
  const [filtroStatus, setFiltroStatus] = useState("");

  // Form
  const [origemId, setOrigemId] = useState("");
  const [destinoId, setDestinoId] = useState("");
  const [observacao, setObservacao] = useState("");
  const [selecionados, setSelecionados] = useState<Record<string, string>>({});

  const { data: transferenciasData, isLoading } = useQuery<{
    data: Transferencia[];
  }>({
    queryKey: ["transferencias", filtroStatus],
    queryFn: () =>
      api(
        `/api/transferencias${filtroStatus ? `?status=${filtroStatus}` : ""}`,
      ),
  });

  const { data: mercadosData } = useQuery<{ data: Mercado[] }>({
    queryKey: ["mercados"],
    queryFn: () => api("/api/mercados"),
    enabled: openNova,
  });

  const { data: estoqueData } = useQuery<{ data: EstoqueItem[] }>({
    queryKey: ["estoque-origem", origemId],
    queryFn: () => api(`/api/estoque?mercadoId=${origemId}`),
    enabled: openNova && !!origemId,
  });

  const criar = useMutation({
    mutationFn: (body: any) =>
      api("/api/transferencias", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Transferência criada — status: Separando");
      qc.invalidateQueries({ queryKey: ["transferencias"] });
      qc.invalidateQueries({ queryKey: ["estoque"] });
      resetForm();
      setOpenNova(false);
    },
  });

  const avancarStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api(`/api/transferencias?id=${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: (res, vars) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      const cfg = STATUS_CONFIG[vars.status as keyof typeof STATUS_CONFIG];
      toast.success(`Transferência marcada como ${cfg.label}`);
      qc.invalidateQueries({ queryKey: ["transferencias"] });
      qc.invalidateQueries({ queryKey: ["estoque"] });
    },
  });

  function resetForm() {
    setOrigemId("");
    setDestinoId("");
    setObservacao("");
    setSelecionados({});
  }

  function toggleProduto(produtoId: string) {
    setSelecionados((prev) => {
      const next = { ...prev };
      if (next[produtoId] !== undefined) {
        delete next[produtoId];
      } else {
        next[produtoId] = "1";
      }
      return next;
    });
  }

  function submitTransferencia() {
    const itens = Object.entries(selecionados)
      .filter(([, q]) => parseFloat(q) > 0)
      .map(([produtoId, quantidade]) => ({
        produtoId,
        quantidade: parseFloat(quantidade),
      }));

    if (!itens.length) {
      toast.error("Selecione ao menos 1 produto");
      return;
    }
    criar.mutate({
      origemId,
      destinoId,
      itens,
      observacao: observacao || undefined,
    });
  }

  function imprimirRomaneio(t: Transferencia) {
    const conteudo = `
      <html><head><title>Romaneio de Transferência</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
        h2 { margin: 0 0 4px; font-size: 18px; }
        p { margin: 2px 0; font-size: 13px; color: #555; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; }
        th { text-align: left; font-size: 12px; text-transform: uppercase; color: #888; border-bottom: 1px solid #ddd; padding: 6px 8px; }
        td { padding: 8px; border-bottom: 1px solid #eee; font-size: 13px; }
        .qtd { font-weight: bold; text-align: right; }
        .footer { margin-top: 32px; font-size: 12px; color: #999; border-top: 1px solid #eee; padding-top: 12px; }
        .assinatura { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; margin-top: 24px; }
        .linha-assinatura { border-top: 1px solid #333; padding-top: 4px; font-size: 12px; color: #555; margin-top: 48px; }
        @media print { .no-print { display: none; } }
      </style></head>
      <body>
        <h2>Romaneio de Transferência</h2>
        <p>Origem: <strong>${t.origem.nome}</strong></p>
        <p>Destino: <strong>${t.destino.nome}</strong></p>
        <p>Data: ${new Date(t.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
        <p>Status: <strong>${STATUS_CONFIG[t.status].label}</strong></p>
        ${t.observacao ? `<p>Obs: ${t.observacao}</p>` : ""}
        <table>
          <thead><tr><th>#</th><th>Produto</th><th>SKU</th><th style="text-align:right">Quantidade</th><th style="text-align:right">Unidade</th></tr></thead>
          <tbody>
            ${t.itens
              .map(
                (item, i) => `
              <tr>
                <td>${i + 1}</td>
                <td>${item.produto.nome}</td>
                <td style="font-family:monospace;font-size:11px">${item.produto.sku ?? "—"}</td>
                <td class="qtd">${item.quantidade}</td>
                <td style="text-align:right;color:#666">${item.produto.unidade}</td>
              </tr>`,
              )
              .join("")}
          </tbody>
        </table>
        <div class="assinatura">
          <div><div class="linha-assinatura">Separado por</div></div>
          <div><div class="linha-assinatura">Conferido por</div></div>
        </div>
        <div class="footer">NoHub &bull; ${new Date().toLocaleString("pt-BR")}</div>
      </body></html>`;
    const win = window.open("", "_blank", "width=800,height=600");
    if (!win) {
      toast.error("Permita popups para imprimir o romaneio");
      return;
    }
    win.document.write(conteudo);
    win.document.close();
    win.focus();
    win.print();
  }

  const transferencias = transferenciasData?.data ?? [];
  const mercados = mercadosData?.data ?? [];
  const estoqueOrigem = estoqueData?.data ?? [];

  const cds = mercados.filter((m) => m.tipo === "CD");
  const mercadosPDV = mercados.filter((m) => m.tipo === "MERCADO");
  const destinosDisponiveis = mercados.filter((m) => m.id !== origemId);
  const origemNome = mercados.find((m) => m.id === origemId)?.nome;
  const produtosOrigemComEstoque = estoqueOrigem.filter(
    (e) => Number(e.quantidade) > 0,
  );

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Transferências</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Aloque produtos do CD para os mercados
          </p>
        </div>
        <Button
          onClick={() => {
            resetForm();
            setOpenNova(true);
          }}
          className="gap-2 shadow-lg shadow-primary/20"
        >
          <Plus className="w-4 h-4" />
          Nova Transferência
        </Button>
      </div>

      {/* Banner fluxo */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-4">
          <div className="flex items-center gap-6 text-sm">
            {[
              { icon: Package, label: "Compra", sub: "Fornecedor" },
              null,
              {
                icon: Warehouse,
                label: "CD",
                sub: "Centro de Distribuição",
                accent: "accent",
              },
              null,
              {
                icon: Truck,
                label: "Separando",
                sub: "Aguardando envio",
                accent: "warning",
              },
              null,
              {
                icon: Store,
                label: "Mercado",
                sub: "Ponto de venda",
                accent: "success",
              },
            ].map((item, i) =>
              item === null ? (
                <ArrowRightLeft
                  key={i}
                  className="w-4 h-4 text-muted-foreground shrink-0"
                />
              ) : (
                <div key={i} className="flex items-center gap-2">
                  <div
                    className={`w-8 h-8 rounded-lg bg-${item.accent ?? "primary"}/20 flex items-center justify-center`}
                  >
                    <item.icon
                      className={`w-4 h-4 text-${item.accent ?? "primary"}`}
                    />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">{item.label}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {item.sub}
                    </p>
                  </div>
                </div>
              ),
            )}
          </div>
        </CardContent>
      </Card>

      {/* Filtros de status */}
      <div className="flex gap-2 flex-wrap">
        {["", "SEPARANDO", "ENVIADO", "ENTREGUE", "CANCELADO"].map((s) => (
          <button
            key={s}
            onClick={() => setFiltroStatus(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
              filtroStatus === s
                ? "bg-primary text-white border-primary"
                : "text-muted-foreground border-border hover:border-slate-600 hover:text-foreground"
            }`}
          >
            {s === ""
              ? "Todos"
              : STATUS_CONFIG[s as keyof typeof STATUS_CONFIG].label}
          </button>
        ))}
      </div>

      {/* Lista */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : transferencias.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <ArrowRightLeft className="w-10 h-10 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">
            Nenhuma transferência encontrada
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              resetForm();
              setOpenNova(true);
            }}
            className="gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Criar transferência
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {transferencias.map((t) => {
            const aberta = expandida === t.id;
            const cfg = STATUS_CONFIG[t.status];
            const proxima = PROXIMA_ACAO[t.status];
            const StatusIcon = cfg.icon;
            return (
              <Card
                key={t.id}
                className="transition-all hover:border-slate-700"
              >
                <CardContent className="p-0">
                  <div
                    className="flex items-center gap-4 p-4 cursor-pointer"
                    onClick={() => setExpandida(aberta ? null : t.id)}
                  >
                    <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-muted shrink-0">
                      <ArrowRightLeft className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-foreground">
                          {t.origem.nome}
                        </span>
                        <ArrowRightLeft className="w-3.5 h-3.5 text-muted-foreground" />
                        <span className="font-semibold text-foreground">
                          {t.destino.nome}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${cfg.color}`}
                        >
                          <StatusIcon className="w-3 h-3" />
                          {cfg.label}
                        </span>
                        <Badge variant="secondary" className="text-xs">
                          {t.itens.length} produto(s)
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {formatDate(t.createdAt)}
                      </p>
                    </div>
                    {aberta ? (
                      <ChevronUp className="w-4 h-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    )}
                  </div>

                  {aberta && (
                    <div className="border-t border-border px-4 pb-4 pt-3 space-y-2">
                      {t.itens.map((item, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between text-sm"
                        >
                          <div className="flex items-center gap-2">
                            <Package className="w-3.5 h-3.5 text-muted-foreground" />
                            <span className="text-foreground">
                              {item.produto.nome}
                            </span>
                            {item.produto.sku && (
                              <span className="text-muted-foreground font-mono text-xs">
                                {item.produto.sku}
                              </span>
                            )}
                          </div>
                          <span className="font-medium text-foreground">
                            {Number(item.quantidade)} {item.produto.unidade}
                          </span>
                        </div>
                      ))}
                      {t.observacao && (
                        <p className="text-xs text-muted-foreground pt-1">
                          Obs: {t.observacao}
                        </p>
                      )}
                      {t.entregueEm && (
                        <p className="text-xs text-success pt-1">
                          Entregue em{" "}
                          {new Date(t.entregueEm).toLocaleString("pt-BR")}
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-2 gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 text-xs"
                          onClick={() => imprimirRomaneio(t)}
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Romaneio
                        </Button>
                        <div className="flex gap-2">
                          {t.status !== "ENTREGUE" &&
                            t.status !== "CANCELADO" && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="gap-1.5 text-xs text-destructive border-destructive/30 hover:bg-destructive/10"
                                disabled={avancarStatus.isPending}
                                onClick={() =>
                                  avancarStatus.mutate({
                                    id: t.id,
                                    status: "CANCELADO",
                                  })
                                }
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Cancelar
                              </Button>
                            )}
                          {proxima && (
                            <Button
                              size="sm"
                              className="gap-1.5 text-xs"
                              disabled={avancarStatus.isPending}
                              onClick={() =>
                                avancarStatus.mutate({
                                  id: t.id,
                                  status: proxima.status,
                                })
                              }
                            >
                              {proxima.status === "ENVIADO" ? (
                                <Truck className="w-3.5 h-3.5" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              {proxima.label}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal nova transferência */}
      <Dialog
        open={openNova}
        onClose={() => {
          setOpenNova(false);
          resetForm();
        }}
        title="Nova Transferência"
      >
        <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          {cds.length === 0 && (
            <div className="flex items-start gap-3 p-3 rounded-lg bg-warning/10 border border-warning/20">
              <AlertTriangle className="w-4 h-4 text-warning mt-0.5 shrink-0" />
              <p className="text-sm text-warning">
                Nenhum CD cadastrado. Crie um{" "}
                <strong>Centro de Distribuição</strong> em Mercados antes de
                transferir.
              </p>
            </div>
          )}

          <div className="p-3 rounded-lg bg-muted/30 border border-border text-xs text-muted-foreground">
            A transferência sai do estoque de origem imediatamente. O estoque de
            destino é atualizado ao confirmar a entrega.
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Origem *</Label>
              <Select
                value={origemId}
                onChange={(e) => {
                  setOrigemId(e.target.value);
                  setSelecionados({});
                }}
              >
                <option value="">Selecione...</option>
                {cds.length > 0 && (
                  <optgroup label="CDs">
                    {cds.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nome}
                      </option>
                    ))}
                  </optgroup>
                )}
                {mercadosPDV.length > 0 && (
                  <optgroup label="Mercados">
                    {mercadosPDV.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nome}
                      </option>
                    ))}
                  </optgroup>
                )}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Destino *</Label>
              <Select
                value={destinoId}
                onChange={(e) => setDestinoId(e.target.value)}
                disabled={!origemId}
              >
                <option value="">Selecione...</option>
                {destinosDisponiveis.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.tipo === "CD" ? "📦 " : "🏪 "}
                    {m.nome}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {origemId && (
            <div className="space-y-2">
              <Label>
                Produtos em{" "}
                <span className="text-foreground font-semibold">
                  {origemNome}
                </span>
                {Object.keys(selecionados).length > 0 && (
                  <span className="ml-2 text-primary text-xs">
                    {Object.keys(selecionados).length} selecionado(s)
                  </span>
                )}
              </Label>

              {produtosOrigemComEstoque.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  Nenhum produto com estoque neste local
                </p>
              ) : (
                <div className="border border-border rounded-xl overflow-hidden divide-y divide-border">
                  {produtosOrigemComEstoque.map((e) => {
                    const sel = selecionados[e.produto.id] !== undefined;
                    return (
                      <div
                        key={e.id}
                        className={`flex items-center gap-3 px-3 py-2.5 transition-colors ${sel ? "bg-primary/5" : "hover:bg-muted/30"}`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleProduto(e.produto.id)}
                          className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${sel ? "bg-primary border-primary" : "border-border hover:border-primary/50"}`}
                        >
                          {sel && <Check className="w-3 h-3 text-white" />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-medium text-foreground">
                            {e.produto.nome}
                          </span>
                          {e.produto.sku && (
                            <span className="ml-2 text-xs text-muted-foreground font-mono">
                              {e.produto.sku}
                            </span>
                          )}
                          <span className="ml-2 text-xs text-muted-foreground">
                            Disp:{" "}
                            <strong className="text-success">
                              {Number(e.quantidade)}
                            </strong>{" "}
                            {e.produto.unidade}
                          </span>
                        </div>
                        {sel && (
                          <Input
                            type="number"
                            min="0.001"
                            max={String(e.quantidade)}
                            step="1"
                            value={selecionados[e.produto.id]}
                            onChange={(ev) =>
                              setSelecionados((prev) => ({
                                ...prev,
                                [e.produto.id]: ev.target.value,
                              }))
                            }
                            className="w-20 h-7 text-sm text-center"
                            onClick={(ev) => ev.stopPropagation()}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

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
              placeholder="Motivo da transferência, responsável..."
              rows={2}
            />
          </div>

          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setOpenNova(false);
                resetForm();
              }}
            >
              Cancelar
            </Button>
            <Button
              className="flex-1"
              disabled={
                !origemId ||
                !destinoId ||
                Object.keys(selecionados).length === 0 ||
                criar.isPending
              }
              onClick={submitTransferencia}
            >
              {criar.isPending ? "Criando..." : "Criar Transferência"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
