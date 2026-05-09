"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Upload,
  Loader2,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Table, TableHeader, TableBody, TableRow, TableHead, TableCell, Badge } from "@/components/ui/index";
import { Select } from "@/components/ui/forms";
import { toast } from "sonner";

type Linha = Record<string, string | number | null | undefined>;

const CAMPOS_ALVO = [
  { value: "nome", label: "Nome (obrigatório)" },
  { value: "codigoBarras", label: "Código de barras" },
  { value: "sku", label: "SKU" },
  { value: "ncm", label: "NCM" },
  { value: "categoria", label: "Categoria" },
  { value: "unidade", label: "Unidade" },
  { value: "precoVenda", label: "Preço venda (obrigatório)" },
  { value: "precoCusto", label: "Preço custo" },
  { value: "estoqueMinimoMercado", label: "Estoque mín. mercado" },
  { value: "estoqueMinimoCD", label: "Estoque mín. CD" },
  { value: "quantidadeInicial", label: "Qtde inicial" },
  { value: "imagemUrl", label: "URL da imagem" },
  { value: "descricao", label: "Descrição" },
  { value: "_ignorar", label: "— ignorar coluna" },
] as const;

function detectarCampo(coluna: string): string {
  const c = coluna.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (/(nome|descric)/.test(c) && !c.includes("descric")) return "nome";
  if (/(barra|ean|gtin)/.test(c)) return "codigoBarras";
  if (c === "sku" || c.includes("codigo interno")) return "sku";
  if (c === "ncm") return "ncm";
  if (/categ/.test(c)) return "categoria";
  if (/unid/.test(c)) return "unidade";
  if (/(preco|valor).*venda|venda/.test(c)) return "precoVenda";
  if (/(preco|valor).*custo|custo/.test(c)) return "precoCusto";
  if (/min.*merc/.test(c)) return "estoqueMinimoMercado";
  if (/min.*cd/.test(c)) return "estoqueMinimoCD";
  if (/(qtde|quantidade|estoque inicial)/.test(c)) return "quantidadeInicial";
  if (/(image|foto|url)/.test(c)) return "imagemUrl";
  if (/descri/.test(c)) return "descricao";
  return "_ignorar";
}

export default function ImportarProdutosPage() {
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [colunas, setColunas] = useState<string[]>([]);
  const [mapeamento, setMapeamento] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<{
    criados: number;
    falhas: { linha: number; erro: string }[];
  } | null>(null);

  const lerArquivo = useCallback(async (file: File) => {
    setResultado(null);
    setLinhas([]);
    setColunas([]);
    setMapeamento({});

    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext === "csv") {
      Papa.parse<Linha>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (res) => {
          aplicarDados(res.data, Object.keys(res.data[0] ?? {}));
        },
        error: (err) => toast.error(`Erro CSV: ${err.message}`),
      });
    } else if (ext === "xlsx" || ext === "xls") {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const dados = XLSX.utils.sheet_to_json<Linha>(ws, { defval: "" });
      aplicarDados(dados, Object.keys(dados[0] ?? {}));
    } else {
      toast.error("Use .csv, .xlsx ou .xls");
    }
  }, []);

  const aplicarDados = (dados: Linha[], cols: string[]) => {
    if (dados.length === 0) {
      toast.error("Planilha vazia");
      return;
    }
    setLinhas(dados);
    setColunas(cols);
    const auto: Record<string, string> = {};
    cols.forEach((c) => (auto[c] = detectarCampo(c)));
    setMapeamento(auto);
  };

  const produtosMapeados = useMemo(() => {
    return linhas.map((linha) => {
      const out: Record<string, unknown> = {};
      for (const col of colunas) {
        const alvo = mapeamento[col];
        if (!alvo || alvo === "_ignorar") continue;
        const valor = linha[col];
        if (valor === undefined || valor === null || valor === "") continue;
        out[alvo] = String(valor).trim();
      }
      return out;
    });
  }, [linhas, colunas, mapeamento]);

  const camposObrigatoriosOk = useMemo(() => {
    const usados = new Set(Object.values(mapeamento));
    return usados.has("nome") && usados.has("precoVenda");
  }, [mapeamento]);

  const importar = useCallback(async () => {
    if (!camposObrigatoriosOk) {
      toast.error("Mapeie pelo menos `nome` e `precoVenda`");
      return;
    }
    setEnviando(true);
    setResultado(null);
    try {
      const resp = await fetch("/api/produtos/importar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ produtos: produtosMapeados }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        toast.error(data.error ?? "Falha");
        return;
      }
      setResultado(data);
      toast.success(`${data.criados} produtos importados`);
    } catch {
      toast.error("Erro de rede");
    } finally {
      setEnviando(false);
    }
  }, [produtosMapeados, camposObrigatoriosOk]);

  return (
    <div className="container max-w-5xl mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/produtos"
            className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-4 h-4" /> Voltar para produtos
          </Link>
          <h1 className="text-2xl font-bold mt-1">Importar produtos</h1>
          <p className="text-sm text-muted-foreground">
            Suporta CSV e Excel (.xlsx). Mapeie colunas → campos do produto.
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          <Label htmlFor="arquivo">Selecione planilha</Label>
          <Input
            id="arquivo"
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) lerArquivo(file);
            }}
          />
          {linhas.length > 0 && (
            <p className="text-xs text-muted-foreground mt-2">
              <FileSpreadsheet className="w-3 h-3 inline mr-1" />
              {linhas.length} linhas detectadas, {colunas.length} colunas
            </p>
          )}
        </CardContent>
      </Card>

      {colunas.length > 0 && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <h2 className="font-semibold">Mapeamento de colunas</h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Coluna da planilha</TableHead>
                  <TableHead>Campo do produto</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {colunas.map((col) => (
                  <TableRow key={col}>
                    <TableCell className="font-mono text-xs">{col}</TableCell>
                    <TableCell>
                      <Select
                        value={mapeamento[col] ?? "_ignorar"}
                        onChange={(e) =>
                          setMapeamento((prev) => ({
                            ...prev,
                            [col]: e.target.value,
                          }))
                        }
                      >
                        {CAMPOS_ALVO.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {!camposObrigatoriosOk && (
              <p className="text-xs text-destructive">
                <AlertCircle className="w-3 h-3 inline mr-1" />
                Mapeie pelo menos `nome` e `precoVenda` para importar.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {linhas.length > 0 && (
        <Card>
          <CardContent className="p-6 space-y-3">
            <h2 className="font-semibold">Pré-visualização (primeiras 10 linhas)</h2>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {colunas.map((c) => (
                      <TableHead key={c} className="whitespace-nowrap">
                        {c}
                        <div className="text-[10px] text-muted-foreground normal-case font-normal">
                          → {CAMPOS_ALVO.find((x) => x.value === mapeamento[c])?.label ?? "—"}
                        </div>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {linhas.slice(0, 10).map((l, i) => (
                    <TableRow key={i}>
                      {colunas.map((c) => (
                        <TableCell key={c} className="text-xs whitespace-nowrap">
                          {String(l[c] ?? "")}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex justify-end">
              <Button
                onClick={importar}
                disabled={enviando || !camposObrigatoriosOk}
              >
                {enviando ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                Importar {produtosMapeados.length} produtos
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {resultado && (
        <Card>
          <CardContent className="p-6 space-y-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-success" />
              <span className="font-semibold">
                {resultado.criados} produtos criados
              </span>
              {resultado.falhas.length > 0 && (
                <Badge variant="destructive">
                  {resultado.falhas.length} falhas
                </Badge>
              )}
            </div>
            {resultado.falhas.length > 0 && (
              <div className="border rounded-md p-3 max-h-60 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Linha</TableHead>
                      <TableHead>Erro</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {resultado.falhas.map((f, i) => (
                      <TableRow key={i}>
                        <TableCell>{f.linha}</TableCell>
                        <TableCell className="text-destructive text-xs">
                          {f.erro}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
