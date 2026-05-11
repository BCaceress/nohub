import { z } from "zod";
import { validarGTIN } from "@/lib/gtin";

// ─── Mercado ──────────────────────────────────────────────────────

export const mercadoSchema = z.object({
  nome: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  condominio: z.string().optional(),
  endereco: z.string().optional(),
  cidade: z.string().optional(),
  estado: z.string().max(2).optional(),
  cep: z
    .string()
    .regex(/^\d{5}-?\d{3}$/, "CEP inválido")
    .optional()
    .or(z.literal("")),
});

export const mercadoComTipoSchema = mercadoSchema.extend({
  tipo: z.enum(["MERCADO", "CD"]).default("MERCADO"),
});

export type MercadoInput = z.infer<typeof mercadoSchema>;
export type MercadoComTipoInput = z.infer<typeof mercadoComTipoSchema>;

// ─── Categoria ────────────────────────────────────────────────

export const categoriaSchema = z.object({
  nome: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  cor: z.string().optional(),
  icone: z.string().optional(),
  parentId: z.string().cuid().optional().nullable(),
  ativo: z.boolean().default(true),
});

export type CategoriaInput = z.infer<typeof categoriaSchema>;

// ─── Produto ────────────────────────────────────────────────────

export const overrideEstoqueSchema = z.object({
  mercadoId: z.string().cuid("ID de mercado inválido"),
  minimo: z.coerce.number().min(0).optional(),
  quantidadeInicial: z.coerce.number().min(0).optional(),
});

export const produtoSchema = z.object({
  sku: z.string().optional(),
  nome: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  descricao: z.string().optional(),
  codigoBarras: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (v) => validarGTIN(v),
      "Código de barras (GTIN) inválido — dígito verificador não confere",
    ),
  categoria: z.string().optional(),
  unidade: z.string().default("UN"),
  precoVenda: z.coerce.number().positive("Preço de venda deve ser positivo"),
  precoCusto: z.coerce.number().positive().optional(),
  imagemUrl: z.string().optional().or(z.literal("")), // aceita URL absoluta ou path relativo (/api/...)
  ativo: z.boolean().default(true),
  // Fiscal
  ncm: z
    .string()
    .regex(/^\d{8}$/, "NCM deve ter 8 dígitos")
    .optional()
    .or(z.literal("")),
  cest: z
    .string()
    .regex(/^\d{7}$/, "CEST deve ter 7 dígitos")
    .optional()
    .or(z.literal("")),
  cfop: z
    .string()
    .regex(/^\d{4}$/, "CFOP deve ter 4 dígitos")
    .optional()
    .or(z.literal("")),
  aliquotaIcms: z.coerce.number().min(0).max(100).optional(),
  origemSped: z
    .string()
    .regex(/^[0-8]$/, "Origem SPED é um dígito de 0 a 8")
    .optional()
    .or(z.literal("")),
  csosn: z
    .string()
    .regex(/^\d{3}$/, "CSOSN deve ter 3 dígitos")
    .optional()
    .or(z.literal("")),
  cstIcms: z
    .string()
    .regex(/^\d{2,3}$/, "CST ICMS inválido")
    .optional()
    .or(z.literal("")),
  cstPis: z
    .string()
    .regex(/^\d{2}$/, "CST PIS inválido")
    .optional()
    .or(z.literal("")),
  cstCofins: z
    .string()
    .regex(/^\d{2}$/, "CST COFINS inválido")
    .optional()
    .or(z.literal("")),
  // Logística
  pesoBruto: z.coerce.number().min(0).optional(),
  pesoLiquido: z.coerce.number().min(0).optional(),
  alturaCm: z.coerce.number().min(0).optional(),
  larguraCm: z.coerce.number().min(0).optional(),
  profundidadeCm: z.coerce.number().min(0).optional(),
  unidadeEmbalagem: z.string().optional(),
  fatorConversao: z.coerce.number().positive().optional(),
  // Estoque mínimo padrão por tipo (persistido no Produto)
  estoqueMinimoMercado: z.coerce.number().min(0).optional(),
  estoqueMinimoCD: z.coerce.number().min(0).optional(),
  // Estoque inicial (processado na API, não salvo no Produto)
  quantidadeInicial: z.coerce.number().min(0).optional(),
  estoqueMinimo: z.coerce.number().min(0).optional(), // legacy — fallback se min*Mercado/CD não vier
  overridesEstoque: z.array(overrideEstoqueSchema).optional(),
});

// Vincular produto a fornecedor (com código do fornecedor + embalagem)
export const fornecedorProdutoSchema = z.object({
  fornecedorId: z.string().cuid(),
  produtoId: z.string().cuid(),
  precoCusto: z.coerce.number().positive().optional(),
  leadTimeDias: z.coerce.number().int().min(0).optional(),
  codigoFornecedor: z.string().optional(),
  embalagemMinima: z.coerce.number().positive().optional(),
  ativo: z.boolean().default(true),
});

export type FornecedorProdutoInput = z.infer<typeof fornecedorProdutoSchema>;

export type ProdutoInput = z.infer<typeof produtoSchema>;
export type OverrideEstoqueInput = z.infer<typeof overrideEstoqueSchema>;

// ─── Estoque ──────────────────────────────────────────────────────

export const ajusteEstoqueSchema = z.object({
  mercadoId: z.string().cuid("ID de mercado inválido"),
  produtoId: z.string().cuid("ID de produto inválido"),
  quantidade: z.coerce.number(),
  tipo: z.enum(["ENTRADA", "SAIDA", "AJUSTE", "PERDA"]),
  observacao: z.string().optional(),
});

export const minimoEstoqueSchema = z.object({
  minimo: z.coerce.number().min(0),
});

// ─── Venda ────────────────────────────────────────────────────────

export const vendaSchema = z.object({
  mercadoId: z.string().cuid("ID de mercado inválido"),
  produtoId: z.string().cuid("ID de produto inválido"),
  quantidade: z.coerce.number().positive("Quantidade deve ser positiva"),
  valorUnitario: z.coerce.number().positive("Valor unitário deve ser positivo"),
  desconto: z.coerce
    .number()
    .min(0, "Desconto não pode ser negativo")
    .default(0),
  canal: z.enum(["AUTONOMO", "IFOOD", "MERCADO_LIVRE"]).default("AUTONOMO"),
  formaPagamento: z
    .enum(["PIX", "CARTAO_DEBITO", "CARTAO_CREDITO"])
    .default("PIX"),
  contaId: z.string().cuid().optional(),
});

export type VendaInput = z.infer<typeof vendaSchema>;

// ─── Fornecedor ───────────────────────────────────────────────────

export const fornecedorSchema = z.object({
  nome: z.string().min(2),
  cnpj: z
    .string()
    .regex(/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/, "CNPJ inválido")
    .optional()
    .or(z.literal("")),
  email: z.string().email("Email inválido").optional().or(z.literal("")),
  telefone: z.string().optional(),
  contato: z.string().optional(),
  endereco: z.string().optional(),
});

export type FornecedorInput = z.infer<typeof fornecedorSchema>;

// ─── Ordem de Compra ──────────────────────────────────────────────

export const ordemCompraItemSchema = z.object({
  produtoId: z.string().cuid(),
  quantidade: z.coerce.number().positive(),
  valorUnitario: z.coerce.number().positive(),
});

export const ordemCompraSchema = z.object({
  fornecedorId: z.string().cuid(),
  observacao: z.string().optional(),
  previsaoEntrega: z.coerce.date().optional(),
  itens: z.array(ordemCompraItemSchema).min(1, "Adicione pelo menos 1 item"),
});

export type OrdemCompraInput = z.infer<typeof ordemCompraSchema>;

// ─── Conta Financeira ─────────────────────────────────────────────

export const contaFinanceiraSchema = z.object({
  nome: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  tipo: z.enum(["CORRENTE", "CAIXA", "POUPANCA"]).default("CAIXA"),
  saldo: z.coerce.number().default(0),
  ativo: z.boolean().default(true),
});

export type ContaFinanceiraInput = z.infer<typeof contaFinanceiraSchema>;

// ─── Transação Financeira ─────────────────────────────────────────

export const transacaoSchema = z.object({
  contaId: z.string().cuid(),
  tipo: z.enum(["RECEITA", "DESPESA"]),
  valor: z.coerce.number().positive(),
  descricao: z.string().min(2),
  categoria: z.string().optional(),
  competencia: z.coerce.date(),
});

export type TransacaoInput = z.infer<typeof transacaoSchema>;

// ─── Transferência de Estoque ─────────────────────────────────────

export const transferenciaItemSchema = z.object({
  produtoId: z.string().cuid(),
  quantidade: z.coerce.number().positive("Quantidade deve ser positiva"),
});

export const transferenciaSchema = z.object({
  origemId: z.string().cuid("ID de origem inválido"),
  destinoId: z.string().cuid("ID de destino inválido"),
  itens: z.array(transferenciaItemSchema).min(1, "Adicione pelo menos 1 item"),
  observacao: z.string().optional(),
});

export type TransferenciaInput = z.infer<typeof transferenciaSchema>;

// ─── Inventário ───────────────────────────────────────────────────

export const inventarioSchema = z.object({
  mercadoId: z.string().cuid("ID de local inválido"),
  observacao: z.string().optional(),
});

export const inventarioItemContagemSchema = z.object({
  itens: z
    .array(
      z.object({
        id: z.string().cuid(),
        quantidadeContada: z.coerce.number().min(0),
      }),
    )
    .min(1),
});

export type InventarioInput = z.infer<typeof inventarioSchema>;

// ─── Reserva de estoque ───────────────────────────────────────────

export const reservarSchema = z.object({
  estoqueId: z.string().cuid("ID de estoque inválido"),
  quantidade: z.coerce.number().positive("Quantidade deve ser positiva"),
  canal: z.enum(["AUTONOMO", "IFOOD", "MERCADO_LIVRE"]),
  pedidoId: z.string().cuid().optional(),
  expiraEm: z.coerce.date().optional(),
});

export type ReservarInput = z.infer<typeof reservarSchema>;

// ─── Canal × Local (alocação virtual) ─────────────────────────────

export const canalLocalSchema = z.object({
  canal: z.enum(["AUTONOMO", "IFOOD", "MERCADO_LIVRE"]),
  mercadoId: z.string().cuid("ID de local inválido"),
  prioridade: z.coerce.number().int().min(1).default(1),
  percentualMax: z.coerce.number().min(0).max(100).optional(),
  fatorSeguranca: z.coerce.number().min(0).max(1).default(1),
  ativo: z.boolean().default(true),
});

export type CanalLocalInput = z.infer<typeof canalLocalSchema>;

// ─── Kit / Combo ──────────────────────────────────────────────────

export const kitComponenteSchema = z.object({
  produtoId: z.string().cuid("ID de produto inválido"),
  quantidade: z.coerce.number().positive("Quantidade deve ser positiva"),
});

export const kitSchema = z.object({
  componentes: z
    .array(kitComponenteSchema)
    .min(1, "Adicione pelo menos 1 componente"),
});

export type KitInput = z.infer<typeof kitSchema>;
export type KitComponenteInput = z.infer<typeof kitComponenteSchema>;
