import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { inventarioSchema, inventarioItemContagemSchema } from "@/lib/validations"

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const mercadoId = searchParams.get("mercadoId")
  const id = searchParams.get("id")

  // Busca inventário específico com itens
  if (id) {
    const inventario = await db.inventario.findFirst({
      where: { id, tenantId: session.tenant.id },
      include: {
        mercado: { select: { id: true, nome: true, tipo: true } },
        itens: {
          include: {
            produto: { select: { id: true, nome: true, sku: true, unidade: true, categoria: true } },
          },
          orderBy: { produto: { nome: "asc" } },
        },
      },
    })
    if (!inventario) return NextResponse.json({ error: "Inventário não encontrado" }, { status: 404 })
    return NextResponse.json({ data: inventario })
  }

  const inventarios = await db.inventario.findMany({
    where: {
      tenantId: session.tenant.id,
      ...(mercadoId ? { mercadoId } : {}),
    },
    include: {
      mercado: { select: { id: true, nome: true, tipo: true } },
      _count: { select: { itens: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  })

  return NextResponse.json({ data: inventarios })
}

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const body = await request.json()
  const parsed = inventarioSchema.safeParse(body)

  if (!parsed.success) {
    const mensagem = Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos"
    return NextResponse.json({ error: mensagem }, { status: 422 })
  }

  const { mercadoId, observacao } = parsed.data

  const mercado = await db.mercado.findFirst({
    where: { id: mercadoId, tenantId: session.tenant.id, ativo: true },
  })
  if (!mercado) return NextResponse.json({ error: "Local não encontrado" }, { status: 404 })

  // Verificar se há inventário aberto para este local
  const aberto = await db.inventario.findFirst({
    where: { mercadoId, tenantId: session.tenant.id, status: "ABERTO" },
  })
  if (aberto) {
    return NextResponse.json({ error: "Já existe um inventário aberto para este local" }, { status: 422 })
  }

  // Snapshot das quantidades atuais do estoque
  const estoqueAtual = await db.estoque.findMany({
    where: { mercadoId },
    include: { produto: true },
  })

  const inventario = await db.inventario.create({
    data: {
      tenantId: session.tenant.id,
      mercadoId,
      observacao,
      itens: {
        create: estoqueAtual.map(e => ({
          produtoId: e.produtoId,
          quantidadeSistema: e.quantidade,
        })),
      },
    },
    include: {
      mercado: { select: { id: true, nome: true, tipo: true } },
      itens: {
        include: {
          produto: { select: { id: true, nome: true, sku: true, unidade: true, categoria: true } },
        },
        orderBy: { produto: { nome: "asc" } },
      },
    },
  })

  return NextResponse.json({ data: inventario }, { status: 201 })
}

export async function PATCH(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 })

  const inventario = await db.inventario.findFirst({
    where: { id, tenantId: session.tenant.id },
    include: { itens: true },
  })
  if (!inventario) return NextResponse.json({ error: "Inventário não encontrado" }, { status: 404 })
  if (inventario.status !== "ABERTO") {
    return NextResponse.json({ error: "Inventário já finalizado ou cancelado" }, { status: 422 })
  }

  const body = await request.json()
  const { action } = body

  // Salvar contagens parciais
  if (action === "contar") {
    const parsed = inventarioItemContagemSchema.safeParse(body)
    if (!parsed.success) {
      const mensagem = Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos"
      return NextResponse.json({ error: mensagem }, { status: 422 })
    }

    await db.$transaction(
      parsed.data.itens.map(item =>
        db.inventarioItem.update({
          where: { id: item.id },
          data: {
            quantidadeContada: item.quantidadeContada,
            diferenca: item.quantidadeContada - Number(
              inventario.itens.find(i => i.id === item.id)?.quantidadeSistema ?? 0
            ),
          },
        })
      )
    )

    const atualizado = await db.inventario.findFirst({
      where: { id },
      include: {
        mercado: { select: { id: true, nome: true, tipo: true } },
        itens: {
          include: {
            produto: { select: { id: true, nome: true, sku: true, unidade: true, categoria: true } },
          },
          orderBy: { produto: { nome: "asc" } },
        },
      },
    })

    return NextResponse.json({ data: atualizado })
  }

  // Finalizar: aplicar ajustes de estoque para itens com diferença
  if (action === "finalizar") {
    const itensComContagem = inventario.itens.filter(i => i.quantidadeContada !== null)

    if (itensComContagem.length === 0) {
      return NextResponse.json({ error: "Nenhuma contagem registrada" }, { status: 422 })
    }

    const itensDivergentes = itensComContagem.filter(i =>
      Number(i.diferenca ?? 0) !== 0
    )

    await db.$transaction(async (tx) => {
      for (const item of itensDivergentes) {
        const estoque = await tx.estoque.findFirst({
          where: { produtoId: item.produtoId, mercadoId: inventario.mercadoId },
        })
        if (!estoque) continue

        const novaQuantidade = Number(item.quantidadeContada)

        await tx.estoque.update({
          where: { id: estoque.id },
          data: { quantidade: novaQuantidade },
        })

        await tx.movimentoEstoque.create({
          data: {
            estoqueId: estoque.id,
            tipo: "AJUSTE",
            quantidade: Math.abs(Number(item.diferenca)),
            origem: "inventario",
            referenciaId: id,
            observacao: `Inventário — diferença: ${Number(item.diferenca) > 0 ? "+" : ""}${Number(item.diferenca)}`,
          },
        })

        await tx.inventarioItem.update({
          where: { id: item.id },
          data: { ajustado: true },
        })
      }

      await tx.inventario.update({
        where: { id },
        data: { status: "FINALIZADO", fechadoEm: new Date() },
      })
    })

    return NextResponse.json({ data: { id, status: "FINALIZADO", ajustes: itensDivergentes.length } })
  }

  // Cancelar
  if (action === "cancelar") {
    await db.inventario.update({
      where: { id },
      data: { status: "CANCELADO", fechadoEm: new Date() },
    })
    return NextResponse.json({ data: { id, status: "CANCELADO" } })
  }

  return NextResponse.json({ error: "Ação inválida. Use: contar | finalizar | cancelar" }, { status: 422 })
}
