import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const mercadoId = searchParams.get("mercadoId")

  // Busca estoque abaixo do mínimo apenas em mercados (não CDs)
  const alertas = await db.estoque.findMany({
    where: {
      mercado: {
        tenantId: session.tenant.id,
        tipo: "MERCADO",
        ativo: true,
        ...(mercadoId ? { id: mercadoId } : {}),
      },
      // quantidade <= minimo (Prisma não suporta campo vs campo direto — filtramos no JS)
    },
    include: {
      produto: {
        select: {
          id: true,
          nome: true,
          sku: true,
          unidade: true,
          fornecedores: {
            where: { ativo: true },
            include: {
              fornecedor: { select: { id: true, nome: true } },
            },
            orderBy: { precoCusto: "asc" },
            take: 1,
          },
        },
      },
      mercado: { select: { id: true, nome: true } },
    },
    orderBy: { produto: { nome: "asc" } },
  })

  // Filtra apenas os que estão abaixo do mínimo
  const abaixoMinimo = alertas.filter(e => Number(e.quantidade) <= Number(e.minimo))

  if (abaixoMinimo.length === 0) {
    return NextResponse.json({ data: [] })
  }

  // Para cada produto abaixo do mínimo, verifica estoque no CD
  const produtosIds = [...new Set(abaixoMinimo.map(e => e.produtoId))]

  const estoqueCDs = await db.estoque.findMany({
    where: {
      produtoId: { in: produtosIds },
      mercado: {
        tenantId: session.tenant.id,
        tipo: "CD",
        ativo: true,
      },
    },
    include: {
      mercado: { select: { id: true, nome: true } },
    },
  })

  // Agrupa estoque do CD por produtoId
  const cdMap = new Map<string, { quantidade: number; mercado: { id: string; nome: string } }[]>()
  for (const e of estoqueCDs) {
    const lista = cdMap.get(e.produtoId) ?? []
    lista.push({ quantidade: Number(e.quantidade), mercado: e.mercado })
    cdMap.set(e.produtoId, lista)
  }

  const resultado = abaixoMinimo.map(e => {
    const cdsComEstoque = (cdMap.get(e.produtoId) ?? []).filter(c => c.quantidade > 0)
    const fornecedor = e.produto.fornecedores[0]
    const quantidadeSugerida = Math.max(0, Number(e.minimo) - Number(e.quantidade))

    return {
      id: e.id,
      mercado: e.mercado,
      produto: {
        id: e.produto.id,
        nome: e.produto.nome,
        sku: e.produto.sku,
        unidade: e.produto.unidade,
      },
      quantidade: Number(e.quantidade),
      minimo: Number(e.minimo),
      deficit: quantidadeSugerida,
      ruptura: Number(e.quantidade) <= 0,
      sugestao: cdsComEstoque.length > 0 ? "TRANSFERENCIA" : "COMPRA",
      cdsDisponiveis: cdsComEstoque,
      fornecedor: fornecedor
        ? {
            id: fornecedor.fornecedor.id,
            nome: fornecedor.fornecedor.nome,
            precoCusto: fornecedor.precoCusto ? Number(fornecedor.precoCusto) : null,
            leadTimeDias: fornecedor.leadTimeDias,
          }
        : null,
    }
  })

  return NextResponse.json({ data: resultado })
}
