import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { produtoSchema } from "@/lib/validations"
import { getSaldoDisponivel } from "@/lib/estoque"

export const runtime = "nodejs"

const HISTORICO_DIAS = 30

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { id } = await params

  const produto = await db.produto.findFirst({
    where: { id, tenantId: session.tenant.id },
  })
  if (!produto) {
    return NextResponse.json({ error: "Produto não encontrado" }, { status: 404 })
  }

  const desde = new Date(Date.now() - HISTORICO_DIAS * 24 * 60 * 60 * 1000)

  const [estoques, fornecedores, kit, vendasResumo, vendasRecentes, ocsRecentes] =
    await Promise.all([
      db.estoque.findMany({
        where: { produtoId: id, mercado: { tenantId: session.tenant.id } },
        include: {
          mercado: { select: { id: true, nome: true, tipo: true, ativo: true } },
        },
      }),
      db.fornecedorProduto.findMany({
        where: { produtoId: id, fornecedor: { tenantId: session.tenant.id } },
        include: {
          fornecedor: { select: { id: true, nome: true, cnpj: true, ativo: true } },
        },
        orderBy: { precoCusto: "asc" },
      }),
      produto.tipo === "KIT"
        ? db.kitComponente.findMany({
            where: { kitId: id },
            include: {
              produto: {
                select: { id: true, nome: true, sku: true, unidade: true, tipo: true },
              },
            },
            orderBy: { createdAt: "asc" },
          })
        : null,
      db.venda.aggregate({
        where: { produtoId: id, tenantId: session.tenant.id, createdAt: { gte: desde } },
        _sum: { quantidade: true, valorTotal: true },
        _count: true,
      }),
      db.venda.findMany({
        where: { produtoId: id, tenantId: session.tenant.id },
        include: { mercado: { select: { id: true, nome: true } } },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      db.ordemCompraItem.findMany({
        where: {
          produtoId: id,
          ordemCompra: { tenantId: session.tenant.id },
        },
        include: {
          ordemCompra: {
            select: {
              id: true,
              status: true,
              createdAt: true,
              fornecedor: { select: { id: true, nome: true } },
            },
          },
        },
        orderBy: { ordemCompra: { createdAt: "desc" } },
        take: 10,
      }),
    ])

  // Enriquece estoque com saldo disponível
  const estoqueDetalhado = await Promise.all(
    estoques.map(async (e) => ({
      id: e.id,
      mercado: e.mercado,
      quantidade: Number(e.quantidade),
      bloqueado: Number(e.bloqueado),
      minimo: Number(e.minimo),
      quantidadeIdeal: Number(e.quantidadeIdeal),
      pontoPedido: Number(e.pontoPedido),
      custoMedio: Number(e.custoMedio),
      ultimaReposicao: e.ultimaReposicao,
      saldoDisponivel: await getSaldoDisponivel(db, e.id),
    }))
  )

  const saldoTotal = estoqueDetalhado.reduce((s, e) => s + e.quantidade, 0)
  const saldoDisponivelTotal = estoqueDetalhado.reduce(
    (s, e) => s + e.saldoDisponivel,
    0
  )

  return NextResponse.json({
    data: {
      produto,
      estoque: estoqueDetalhado,
      fornecedores,
      kit,
      vendasResumo: {
        unidades: Number(vendasResumo._sum.quantidade ?? 0),
        receita: Number(vendasResumo._sum.valorTotal ?? 0),
        transacoes: vendasResumo._count,
        periodoDias: HISTORICO_DIAS,
      },
      vendasRecentes,
      ocsRecentes,
      saldoTotal,
      saldoDisponivelTotal,
      incompleto:
        produto.precoCusto == null || produto.ncm == null || produto.imagemUrl == null,
    },
  })
}

/**
 * PATCH: update parcial. Aceita subset de produtoSchema.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { id } = await params

  const produto = await db.produto.findFirst({
    where: { id, tenantId: session.tenant.id },
  })
  if (!produto) {
    return NextResponse.json({ error: "Produto não encontrado" }, { status: 404 })
  }

  const body = await request.json()
  const parsed = produtoSchema.partial().safeParse(body)
  if (!parsed.success) {
    const msg =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos"
    return NextResponse.json({ error: msg }, { status: 422 })
  }

  const {
    quantidadeInicial: _qi,
    estoqueMinimo: _em,
    overridesEstoque: _ov,
    estoqueMinimoMercado,
    estoqueMinimoCD,
    ...dados
  } = parsed.data

  let margemLucro: number | null | undefined
  const novoCusto = dados.precoCusto !== undefined ? dados.precoCusto : produto.precoCusto
  const novaVenda = dados.precoVenda !== undefined ? dados.precoVenda : produto.precoVenda
  if (novoCusto && novaVenda) {
    margemLucro = ((Number(novaVenda) - Number(novoCusto)) / Number(novoCusto)) * 100
  }

  // "" → null em campos string opcionais
  const STRING_NULLABLE = [
    "imagemUrl", "ncm", "cest", "cfop", "origemSped", "csosn",
    "cstIcms", "cstPis", "cstCofins", "unidadeEmbalagem",
    "descricao", "sku", "codigoBarras", "categoria",
  ] as const
  const dadosNorm: Record<string, unknown> = { ...dados }
  for (const k of STRING_NULLABLE) {
    if (dadosNorm[k] === "") dadosNorm[k] = null
  }

  const atualizado = await db.produto.update({
    where: { id },
    data: {
      ...dadosNorm,
      ...(margemLucro !== undefined ? { margemLucro } : {}),
      ...(estoqueMinimoMercado !== undefined
        ? { estoqueMinimoMercado: estoqueMinimoMercado ?? null }
        : {}),
      ...(estoqueMinimoCD !== undefined
        ? { estoqueMinimoCD: estoqueMinimoCD ?? null }
        : {}),
    },
  })

  return NextResponse.json({ data: atualizado })
}
