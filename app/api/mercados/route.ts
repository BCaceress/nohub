import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { mercadoComTipoSchema } from "@/lib/validations"
import { PLAN_LIMITS } from "@/lib/subscription"

export async function PATCH(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 })

  const mercado = await db.mercado.findFirst({
    where: { id, tenantId: session.tenant.id },
  })
  if (!mercado) return NextResponse.json({ error: "Mercado não encontrado" }, { status: 404 })

  const body = await request.json()
  const parsed = mercadoComTipoSchema.partial().safeParse(body)

  if (!parsed.success) {
    const mensagem = Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos"
    return NextResponse.json({ error: mensagem }, { status: 422 })
  }

  const atualizado = await db.mercado.update({
    where: { id },
    data: { ...parsed.data, ...(typeof body.ativo === "boolean" ? { ativo: body.ativo } : {}) },
    include: { _count: { select: { estoque: true } } },
  })

  return NextResponse.json({ data: atualizado })
}

export async function DELETE(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 })

  const mercado = await db.mercado.findFirst({
    where: { id, tenantId: session.tenant.id },
    include: { _count: { select: { estoque: true, vendas: true } } },
  })
  if (!mercado) return NextResponse.json({ error: "Mercado não encontrado" }, { status: 404 })

  if (mercado._count.vendas > 0) {
    await db.mercado.update({ where: { id }, data: { ativo: false } })
    return NextResponse.json({ message: "Mercado desativado (possui vendas registradas)" })
  }

  await db.mercado.delete({ where: { id } })
  return NextResponse.json({ message: "Mercado excluído" })
}

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const tipo = searchParams.get("tipo") // "MERCADO" | "CD" | null

  const mercados = await db.mercado.findMany({
    where: {
      tenantId: session.tenant.id,
      ...(tipo ? { tipo: tipo as any } : {}),
    },
    include: {
      _count: { select: { estoque: true } },
    },
    orderBy: [{ tipo: "asc" }, { createdAt: "desc" }],
  })

  return NextResponse.json({ data: mercados })
}

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  // Verificar limite de mercados do plano
  const limits = PLAN_LIMITS[session.tenant.plan]
  const totalMercados = await db.mercado.count({
    where: { tenantId: session.tenant.id, ativo: true },
  })

  if (totalMercados >= limits.maxMercados) {
    return NextResponse.json(
      { error: `Seu plano permite no máximo ${limits.maxMercados} mercado(s). Faça upgrade para continuar.` },
      { status: 403 }
    )
  }

  const body = await request.json()
  const parsed = mercadoComTipoSchema.safeParse(body)

  if (!parsed.success) {
    const erros = parsed.error.flatten()
    const mensagem = Object.values(erros.fieldErrors).flat()[0] ?? "Dados inválidos"
    return NextResponse.json({ error: mensagem }, { status: 422 })
  }

  const mercado = await db.mercado.create({
    data: {
      ...parsed.data,
      tenantId: session.tenant.id,
    },
  })

  return NextResponse.json({ data: mercado }, { status: 201 })
}
