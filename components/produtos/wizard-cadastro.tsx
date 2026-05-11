"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Barcode,
  Loader2,
  Check,
  ChevronLeft,
  ChevronRight,
  Tag,
  DollarSign,
  Receipt,
  Weight,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/index";
import { Select } from "@/components/ui/forms";
import { UploadImagem } from "@/components/produtos/upload-imagem";
import { cn } from "@/lib/utils";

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

export interface ProdutoWizardPayload {
  nome: string;
  sku?: string;
  codigoBarras?: string;
  categoria?: string;
  unidade: string;
  precoVenda: number;
  precoCusto?: number;
  imagemUrl?: string;
  ativo: boolean;
  ncm?: string;
  cest?: string;
  cfop?: string;
  aliquotaIcms?: number;
}

interface WizardCadastroProps {
  initial?: Partial<FormState>;
  modoEdicao?: boolean;
  onSalvar: (payload: ProdutoWizardPayload) => void;
  onCancel: () => void;
  enviando?: boolean;
}

interface FormState {
  // passo 1
  codigoBarras: string;
  nome: string;
  imagemUrl: string;
  // passo 2
  categoriaPaiNome: string;
  subcategoriaNome: string;
  unidade: string;
  sku: string;
  // passo 3 — armazenado em centavos como string de dígitos
  precoVenda: string;
  precoCusto: string;
  // passo 4
  ncm: string;
  cest: string;
  cfop: string;
  aliquotaIcms: string;
  // status
  ativo: boolean;
}

const formInicial: FormState = {
  codigoBarras: "",
  nome: "",
  imagemUrl: "",
  categoriaPaiNome: "",
  subcategoriaNome: "",
  unidade: "UN",
  sku: "",
  precoVenda: "",
  precoCusto: "",
  ncm: "",
  cest: "",
  cfop: "",
  aliquotaIcms: "",
  ativo: true,
};

const PASSOS = [
  { id: 0, nome: "Identificação", icone: Barcode },
  { id: 1, nome: "Categoria", icone: Tag },
  { id: 2, nome: "Preços", icone: DollarSign },
  { id: 3, nome: "Fiscal", icone: Receipt },
];

function abreviar(s: string, len = 3) {
  return (
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, len)
      .toUpperCase() || "PRD"
  );
}

function gerarSKUCategoria(catNome: string, subNome: string) {
  const seq = Math.floor(Math.random() * 9000 + 1000);
  if (catNome && subNome)
    return `${abreviar(catNome)}-${abreviar(subNome)}-${seq}`;
  if (catNome) return `${abreviar(catNome)}-${seq}`;
  return `PRD-${seq}`;
}

// ─── Money input (R$ 0,00) ────────────────────────────────────────
function digitsParaNumero(d: string): number {
  if (!d) return 0;
  return parseInt(d, 10) / 100;
}
function formatarBRL(d: string): string {
  if (!d) return "";
  return digitsParaNumero(d).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
function MoneyInput({
  id,
  value,
  onChange,
  className,
}: {
  id?: string;
  value: string;
  onChange: (digits: string) => void;
  className?: string;
}) {
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-medium">
        R$
      </span>
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        value={formatarBRL(value)}
        placeholder="0,00"
        onChange={(e) => {
          const dig = e.target.value.replace(/\D/g, "");
          onChange(dig);
        }}
        className={cn("pl-9", className)}
      />
    </div>
  );
}

export function WizardCadastro({
  initial,
  modoEdicao = false,
  onSalvar,
  onCancel,
  enviando,
}: WizardCadastroProps) {
  const [passo, setPasso] = useState(0);
  const [form, setForm] = useState<FormState>({ ...formInicial, ...initial });
  const [imagemFile, setImagemFile] = useState<File | null>(null);
  const [eanBuscando, setEanBuscando] = useState(false);
  const [ncmBuscando, setNcmBuscando] = useState(false);
  const [enviandoFinal, setEnviandoFinal] = useState(false);

  const { data: catData } = useQuery<{ data: Categoria[] }>({
    queryKey: ["categorias"],
    queryFn: () => fetch("/api/categorias").then((r) => r.json()),
  });
  const categorias = catData?.data ?? [];

  const catPai = categorias.find((c) => c.nome === form.categoriaPaiNome);
  const subcategorias = catPai?.subcategorias ?? [];
  const categoriaEfetiva = form.subcategoriaNome || form.categoriaPaiNome;

  const set = useCallback(
    (k: keyof FormState, v: FormState[keyof FormState]) => {
      setForm((p) => ({ ...p, [k]: v }));
    },
    [],
  );

  const margemCalc = useMemo(() => {
    const v = digitsParaNumero(form.precoVenda);
    const c = digitsParaNumero(form.precoCusto);
    if (!v || !c) return null;
    return (((v - c) / c) * 100).toFixed(1);
  }, [form.precoVenda, form.precoCusto]);

  const buscarEAN = async () => {
    const ean = form.codigoBarras.trim();
    if (!ean) return;
    setEanBuscando(true);
    try {
      const r = await fetch(`/api/ean/${encodeURIComponent(ean)}?tipo=desc`);
      if (r.status === 404) {
        toast.error("EAN não encontrado");
        return;
      }
      if (!r.ok) {
        toast.error("Erro ao consultar EAN");
        return;
      }
      const j = await r.json();
      // Imagem fica como preview proxy. Persistência no Blob ocorre só no submit.
      setForm((p) => ({
        ...p,
        nome: j.Nome || p.nome,
        ncm: j.Ncm || p.ncm,
        imagemUrl:
          p.imagemUrl || `/api/ean/${encodeURIComponent(ean)}?tipo=gtin`,
      }));
      // Limpa arquivo arrastado se EAN preencheu URL
      setImagemFile(null);
      toast.success("Produto encontrado!");
    } finally {
      setEanBuscando(false);
    }
  };

  const buscarNCM = async () => {
    const ncm = form.ncm.replace(/\D/g, "");
    if (ncm.length !== 8) return;
    setNcmBuscando(true);
    try {
      const r = await fetch(`/api/ncm/${ncm}`);
      const j = await r.json();
      if (j.encontrado) {
        setForm((p) => ({
          ...p,
          cest: p.cest || j.cest || "",
          cfop: p.cfop || j.cfopVenda || "",
          aliquotaIcms: p.aliquotaIcms || String(j.aliquotaEstadual ?? ""),
        }));
        toast.success(`NCM identificado: ${j.descricao}`);
      } else {
        toast.info("NCM não está na tabela IBPT local");
      }
    } catch {
      toast.error("Erro ao consultar NCM");
    } finally {
      setNcmBuscando(false);
    }
  };

  const skuPodeGerar =
    !!form.categoriaPaiNome &&
    (subcategorias.length === 0 || !!form.subcategoriaNome);

  // Auto-gera SKU quando ambas categorias selecionadas (ou pai sem subs).
  // Não sobrescreve SKU já editado pelo usuário.
  useEffect(() => {
    if (modoEdicao) return;
    if (!skuPodeGerar) return;
    if (
      form.sku &&
      !/^[A-Z]{3,}-/.test(form.sku) &&
      !form.sku.startsWith("PRD-")
    )
      return; // usuário customizou
    setForm((p) => ({
      ...p,
      sku: gerarSKUCategoria(p.categoriaPaiNome, p.subcategoriaNome),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.categoriaPaiNome, form.subcategoriaNome, skuPodeGerar]);

  function gerarSKUManual() {
    if (!skuPodeGerar) {
      toast.error("Escolha categoria e subcategoria primeiro");
      return;
    }
    set("sku", gerarSKUCategoria(form.categoriaPaiNome, form.subcategoriaNome));
  }

  const validarPasso = (p: number): string | null => {
    if (p === 0) {
      if (!form.nome || form.nome.length < 2) return "Nome obrigatório";
    }
    if (p === 1) {
      if (!form.categoriaPaiNome) return "Escolha uma categoria";
      if (subcategorias.length > 0 && !form.subcategoriaNome)
        return "Escolha uma subcategoria";
    }
    if (p === 2) {
      if (!form.precoVenda || digitsParaNumero(form.precoVenda) <= 0)
        return "Preço de venda obrigatório";
    }
    return null;
  };

  const proximo = () => {
    const erro = validarPasso(passo);
    if (erro) {
      toast.error(erro);
      return;
    }
    setPasso((p) => Math.min(p + 1, PASSOS.length - 1));
  };

  // Persiste a imagem (upload local ou EAN) no Blob no momento do submit.
  // Retorna a URL final ou null em caso de falha (mantém a anterior).
  async function persistirImagem(): Promise<string | undefined> {
    // 1) Upload de arquivo arrastado
    if (imagemFile) {
      const fd = new FormData();
      fd.append("file", imagemFile);
      const r = await fetch("/api/upload/produto-imagem", {
        method: "POST",
        body: fd,
      });
      const j = await r.json();
      if (!r.ok) {
        toast.error(j.error ?? "Falha ao salvar imagem");
        return undefined;
      }
      return j.url as string;
    }

    // 2) Imagem vinda do EAN (proxy /api/ean/{cod}?tipo=gtin) — copia pro Blob
    const matchEan = form.imagemUrl.match(/^\/api\/ean\/([^/?]+)\?tipo=gtin$/);
    if (matchEan) {
      const ean = matchEan[1];
      const r = await fetch(`/api/ean/${ean}/baixar`, { method: "POST" });
      const j = await r.json();
      if (!r.ok) {
        toast.error(j.error ?? "Falha ao salvar imagem do EAN");
        return undefined;
      }
      return j.url as string;
    }

    // 3) URL externa ou vazio — usa como está
    return form.imagemUrl || undefined;
  }

  const salvar = async () => {
    for (let i = 0; i <= PASSOS.length - 1; i++) {
      const erro = validarPasso(i);
      if (erro) {
        toast.error(erro);
        setPasso(i);
        return;
      }
    }

    setEnviandoFinal(true);
    try {
      const imagemFinal = await persistirImagem();
      onSalvar({
        nome: form.nome,
        sku: form.sku || undefined,
        codigoBarras: form.codigoBarras || undefined,
        categoria: categoriaEfetiva || undefined,
        unidade: form.unidade,
        precoVenda: digitsParaNumero(form.precoVenda),
        precoCusto: form.precoCusto
          ? digitsParaNumero(form.precoCusto)
          : undefined,
        imagemUrl: imagemFinal,
        ativo: modoEdicao ? form.ativo : true,
        ncm: form.ncm || undefined,
        cest: form.cest || undefined,
        cfop: form.cfop || undefined,
        aliquotaIcms: form.aliquotaIcms
          ? parseFloat(form.aliquotaIcms)
          : undefined,
      });
    } finally {
      setEnviandoFinal(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Stepper */}
      <ol className="flex items-center gap-1 text-xs">
        {PASSOS.map((p) => {
          const Icon = p.icone;
          const ativoEtapa = passo === p.id;
          const concluido = passo > p.id;
          return (
            <li
              key={p.id}
              className={cn(
                "flex-1 flex items-center gap-2 px-3 py-2 rounded-md border transition-colors cursor-pointer",
                ativoEtapa
                  ? "border-primary bg-primary/10 text-primary"
                  : concluido
                    ? "border-success/30 bg-success/10 text-success"
                    : "border-border text-muted-foreground",
              )}
              onClick={() => setPasso(p.id)}
            >
              {concluido ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Icon className="w-3.5 h-3.5" />
              )}
              <span className="font-medium hidden sm:inline">{p.nome}</span>
            </li>
          );
        })}
      </ol>

      {/* Passo 1 — Identificação */}
      {passo === 0 && (
        <div className="space-y-4">
          <div>
            <Label htmlFor="ean">Código de barras (EAN/GTIN)</Label>
            <div className="flex gap-2 mt-1">
              <Input
                id="ean"
                value={form.codigoBarras}
                onChange={(e) => set("codigoBarras", e.target.value)}
                placeholder="7891234567895"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    buscarEAN();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                onClick={buscarEAN}
                disabled={eanBuscando || !form.codigoBarras}
              >
                {eanBuscando ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Barcode className="w-4 h-4" />
                )}
                Buscar
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Auto-preenche nome, NCM. Imagem é baixada e salva no Blob.
            </p>
          </div>

          <div>
            <Label htmlFor="nome">Nome do produto *</Label>
            <Input
              id="nome"
              value={form.nome}
              onChange={(e) => set("nome", e.target.value)}
              placeholder="Coca-Cola 350ml lata"
              className="mt-1"
            />
          </div>

          <div>
            <Label>Imagem</Label>
            <UploadImagem
              value={form.imagemUrl}
              onChange={(url) => set("imagemUrl", url)}
              onFile={(file) => setImagemFile(file)}
              uploadImediato={false}
              className="mt-1"
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              Imagem é salva no Blob ao finalizar o cadastro.
            </p>
            <div className="mt-2">
              <Label
                htmlFor="img-url"
                className="text-xs text-muted-foreground"
              >
                Ou cole URL externa
              </Label>
              <Input
                id="img-url"
                value={form.imagemUrl}
                onChange={(e) => {
                  set("imagemUrl", e.target.value);
                  setImagemFile(null);
                }}
                placeholder="https://..."
                size="sm"
                className="mt-1"
              />
            </div>
          </div>
        </div>
      )}

      {/* Passo 2 — Categoria */}
      {passo === 1 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Categoria *</Label>
              <Select
                value={form.categoriaPaiNome}
                onChange={(e) => {
                  set("categoriaPaiNome", e.target.value);
                  set("subcategoriaNome", "");
                }}
                className="mt-1"
              >
                <option value="">— escolher —</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.nome}>
                    {c.nome}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>
                Subcategoria{" "}
                {subcategorias.length > 0 && (
                  <span className="text-destructive">*</span>
                )}
              </Label>
              <Select
                value={form.subcategoriaNome}
                onChange={(e) => set("subcategoriaNome", e.target.value)}
                disabled={!form.categoriaPaiNome || subcategorias.length === 0}
                className="mt-1"
              >
                <option value="">
                  {!form.categoriaPaiNome
                    ? "— escolha categoria primeiro —"
                    : subcategorias.length === 0
                      ? "— sem subcategoria —"
                      : "— escolher —"}
                </option>
                {subcategorias.map((s) => (
                  <option key={s.id} value={s.nome}>
                    {s.nome}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="unid">Unidade</Label>
            <Select
              id="unid"
              value={form.unidade}
              onChange={(e) => set("unidade", e.target.value)}
              className="mt-1"
            >
              <option value="UN">UN — Unidade</option>
              <option value="KG">KG — Quilograma</option>
              <option value="L">L — Litro</option>
              <option value="CX">CX — Caixa</option>
              <option value="PCT">PCT — Pacote</option>
              <option value="FD">FD — Fardo</option>
            </Select>
          </div>

          <div>
            <Label htmlFor="sku">SKU interno</Label>
            <div className="flex gap-2 mt-1">
              <Input
                id="sku"
                value={form.sku}
                onChange={(e) => set("sku", e.target.value)}
                placeholder={
                  skuPodeGerar
                    ? "BEB-REFR-1234"
                    : "Selecione categoria e subcategoria"
                }
                disabled={!skuPodeGerar}
              />
              <Button
                type="button"
                variant="outline"
                onClick={gerarSKUManual}
                disabled={!skuPodeGerar}
              >
                Regenerar
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {skuPodeGerar
                ? "Gerado a partir da categoria. Edite se quiser."
                : "SKU é gerado automaticamente após escolher categoria e subcategoria."}
            </p>
          </div>
        </div>
      )}

      {/* Passo 3 — Preços */}
      {passo === 2 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="custo">Preço de custo</Label>
              <MoneyInput
                id="custo"
                value={form.precoCusto}
                onChange={(d) => set("precoCusto", d)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="venda">Preço de venda *</Label>
              <MoneyInput
                id="venda"
                value={form.precoVenda}
                onChange={(d) => set("precoVenda", d)}
                className="mt-1"
              />
            </div>
          </div>
          {margemCalc !== null && (
            <div className="rounded-md border p-3 bg-muted/30">
              <span className="text-xs text-muted-foreground">
                Margem calculada
              </span>
              <div
                className={cn(
                  "text-lg font-semibold",
                  parseFloat(margemCalc) >= 30
                    ? "text-success"
                    : parseFloat(margemCalc) >= 15
                      ? "text-warning"
                      : "text-destructive",
                )}
              >
                {margemCalc}%
              </div>
            </div>
          )}
        </div>
      )}

      {/* Passo 4 — Fiscal */}
      {passo === 3 && (
        <div className="space-y-4">
          <div>
            <Label htmlFor="ncm">NCM</Label>
            <div className="flex gap-2 mt-1">
              <Input
                id="ncm"
                value={form.ncm}
                onChange={(e) => set("ncm", e.target.value)}
                onBlur={buscarNCM}
                placeholder="22021000"
                maxLength={10}
              />
              <Button
                type="button"
                variant="outline"
                onClick={buscarNCM}
                disabled={
                  ncmBuscando || form.ncm.replace(/\D/g, "").length !== 8
                }
              >
                {ncmBuscando ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Receipt className="w-4 h-4" />
                )}
                Identificar
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              8 dígitos. Preenche CEST/CFOP/ICMS via tabela IBPT.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label htmlFor="cest">CEST</Label>
              <Input
                id="cest"
                value={form.cest}
                onChange={(e) => set("cest", e.target.value)}
                placeholder="0301000"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="cfop">CFOP venda</Label>
              <Input
                id="cfop"
                value={form.cfop}
                onChange={(e) => set("cfop", e.target.value)}
                placeholder="5102"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="icms">Alíquota ICMS (%)</Label>
              <Input
                id="icms"
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={form.aliquotaIcms}
                onChange={(e) => set("aliquotaIcms", e.target.value)}
                placeholder="18.00"
                className="mt-1"
              />
            </div>
          </div>

          {modoEdicao && (
            <div className="flex items-center gap-2 pt-3 border-t">
              <input
                id="ativo"
                type="checkbox"
                checked={form.ativo}
                onChange={(e) => set("ativo", e.target.checked)}
              />
              <Label htmlFor="ativo">Produto ativo</Label>
            </div>
          )}
        </div>
      )}

      {/* Navegação */}
      <div className="flex items-center justify-between pt-4 border-t">
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={enviando}
        >
          Cancelar
        </Button>

        <div className="flex gap-2">
          {passo > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setPasso((p) => p - 1)}
              disabled={enviando}
            >
              <ChevronLeft className="w-4 h-4" /> Voltar
            </Button>
          )}
          {passo < PASSOS.length - 1 ? (
            <Button type="button" onClick={proximo} disabled={enviando}>
              Próximo <ChevronRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button
              type="button"
              onClick={salvar}
              disabled={enviando || enviandoFinal}
            >
              {enviando || enviandoFinal ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              {enviandoFinal
                ? "Salvando imagem…"
                : modoEdicao
                  ? "Salvar alterações"
                  : "Cadastrar produto"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
