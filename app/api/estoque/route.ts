import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { ajusteEstoqueSchema } from "@/lib/validations"
import { classificarValidade, type ItemValidade } from "@/lib/estoque"

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const mercadoId = searchParams.get("mercadoId")
  const alertas = searchParams.get("alertas") === "true"
  const validade = searchParams.get("validade") === "true"
  const diasValidade = parseInt(searchParams.get("dias") ?? "30")

  // Alertas de validade: retorna lotes vencendo + buckets (vencidos / hoje / 7d / 30d)
  if (validade) {
    const limite = new Date(Date.now() + diasValidade * 24 * 60 * 60 * 1000)
    const movimentos = await db.movimentoEstoque.findMany({
      where: {
        tipo: "ENTRADA",
        dataValidade: { not: null, lte: limite },
        estoque: {
          mercado: {
            tenantId: session.tenant.id,
            ...(mercadoId ? { id: mercadoId } : {}),
          },
        },
      },
      include: {
        estoque: {
          include: {
            produto: { select: { id: true, nome: true, sku: true, unidade: true } },
            mercado: { select: { id: true, nome: true } },
          },
        },
      },
      orderBy: { dataValidade: "asc" },
    })

    const hoje = new Date()
    hoje.setHours(0, 0, 0, 0)

    const itens: ItemValidade[] = movimentos.map(m => {
      const dv = m.dataValidade ? new Date(m.dataValidade) : null
      const dvDia = dv ? new Date(dv.getFullYear(), dv.getMonth(), dv.getDate()) : null
      const diasRestantes = dvDia
        ? Math.round((dvDia.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24))
        : null
      return {
        id: m.id,
        produto: m.estoque.produto,
        mercado: m.estoque.mercado,
        lote: m.lote,
        quantidade: Number(m.quantidade),
        dataValidade: m.dataValidade,
        diasRestantes,
      }
    })

    const buckets = classificarValidade(itens)

    return NextResponse.json({
      data: itens,
      buckets,
      totais: {
        vencidos: buckets.vencidos.length,
        vencemHoje: buckets.vencemHoje.length,
        vence7d: buckets.vence7d.length,
        vence30d: buckets.vence30d.length,
      },
    })
  }

  const [estoques, vendasRecentes] = await Promise.all([
    db.estoque.findMany({
      where: {
        mercado: { tenantId: session.tenant.id },
        ...(mercadoId ? { mercadoId } : {}),
      },
      include: { produto: true, mercado: true },
      orderBy: { produto: { nome: "asc" } },
    }),
    // Vendas dos últimos 14 dias para calcular previsão de ruptura
    db.venda.groupBy({
      by: ["produtoId", "mercadoId"],
      where: {
        tenantId: session.tenant.id,
        createdAt: { gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
      },
      _sum: { quantidade: true },
    }),
  ])

  const vendasMap = new Map(
    vendasRecentes.map(v => [`${v.produtoId}:${v.mercadoId}`, Number(v._sum.quantidade ?? 0)])
  )

  const resultado = estoques
    .filter(e => !alertas || Number(e.quantidade) <= Number(e.minimo))
    .map(e => {
      const totalVendido14d = vendasMap.get(`${e.produtoId}:${e.mercadoId}`) ?? 0
      const mediaVendasDia = totalVendido14d / 14
      const diasParaZerar = mediaVendasDia > 0
        ? Math.round(Number(e.quantidade) / mediaVendasDia)
        : null
      return { ...e, diasParaZerar }
    })

  return NextResponse.json({ data: resultado })
}

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const body = await request.json()
  const parsed = ajusteEstoqueSchema.safeParse(body)

  if (!parsed.success) {
    const erros = parsed.error.flatten()
    const mensagem = Object.values(erros.fieldErrors).flat()[0] ?? "Dados inválidos"
    return NextResponse.json({ error: mensagem }, { status: 422 })
  }

  const { mercadoId, produtoId, quantidade, tipo, observacao } = parsed.data

  const mercado = await db.mercado.findFirst({
    where: { id: mercadoId, tenantId: session.tenant.id },
  })
  if (!mercado) return NextResponse.json({ error: "Mercado não encontrado" }, { status: 404 })

  const estoque = await db.estoque.upsert({
    where: { produtoId_mercadoId: { produtoId, mercadoId } },
    create: { produtoId, mercadoId, quantidade: 0 },
    update: {},
  })

  const delta =
    tipo === "ENTRADA" ? quantidade
    : tipo === "SAIDA" || tipo === "PERDA" ? -quantidade
    : quantidade

  const novaQuantidade =
    tipo === "AJUSTE"
      ? quantidade
      : Number(estoque.quantidade) + delta

  const [estoqueAtualizado] = await db.$transaction([
    db.estoque.update({
      where: { id: estoque.id },
      data: {
        quantidade: novaQuantidade,
        ...(tipo === "ENTRADA" ? { ultimaReposicao: new Date() } : {}),
      },
    }),
    db.movimentoEstoque.create({
      data: {
        estoqueId: estoque.id,
        tipo,
        quantidade,
        origem: "manual",
        observacao,
      },
    }),
  ])

  return NextResponse.json({ data: estoqueAtualizado })
}
