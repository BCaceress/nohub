import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { fornecedorSchema } from "@/lib/validations"

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const search = searchParams.get("search") ?? ""
  const incluirInativos = searchParams.get("incluirInativos") === "true"

  const fornecedores = await db.fornecedor.findMany({
    where: {
      tenantId: session.tenant.id,
      ...(incluirInativos ? {} : { ativo: true }),
      ...(search
        ? {
            OR: [
              { nome: { contains: search, mode: "insensitive" } },
              { cnpj: { contains: search } },
              { contato: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      _count: { select: { ordensCompra: true } },
    },
    orderBy: { nome: "asc" },
  })

  return NextResponse.json({ data: fornecedores })
}

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const body = await request.json()
  const parsed = fornecedorSchema.safeParse(body)

  if (!parsed.success) {
    const mensagem = Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos"
    return NextResponse.json({ error: mensagem }, { status: 422 })
  }

  if (parsed.data.cnpj) {
    const existente = await db.fornecedor.findFirst({
      where: { tenantId: session.tenant.id, cnpj: parsed.data.cnpj },
    })
    if (existente) {
      return NextResponse.json({ error: "Já existe um fornecedor com este CNPJ" }, { status: 409 })
    }
  }

  const fornecedor = await db.fornecedor.create({
    data: {
      ...parsed.data,
      cnpj: parsed.data.cnpj || null,
      email: parsed.data.email || null,
      tenantId: session.tenant.id,
    },
    include: { _count: { select: { ordensCompra: true } } },
  })

  return NextResponse.json({ data: fornecedor }, { status: 201 })
}

export async function PATCH(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 })

  const fornecedor = await db.fornecedor.findFirst({
    where: { id, tenantId: session.tenant.id },
  })
  if (!fornecedor) return NextResponse.json({ error: "Fornecedor não encontrado" }, { status: 404 })

  const body = await request.json()

  // Suporte a toggle de ativo sem passar pelo schema completo
  if ("ativo" in body && Object.keys(body).length === 1) {
    const atualizado = await db.fornecedor.update({
      where: { id },
      data: { ativo: body.ativo },
      include: { _count: { select: { ordensCompra: true } } },
    })
    return NextResponse.json({ data: atualizado })
  }

  const parsed = fornecedorSchema.partial().safeParse(body)
  if (!parsed.success) {
    const mensagem = Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos"
    return NextResponse.json({ error: mensagem }, { status: 422 })
  }

  if (parsed.data.cnpj) {
    const conflito = await db.fornecedor.findFirst({
      where: { tenantId: session.tenant.id, cnpj: parsed.data.cnpj, id: { not: id } },
    })
    if (conflito) return NextResponse.json({ error: "Já existe um fornecedor com este CNPJ" }, { status: 409 })
  }

  const atualizado = await db.fornecedor.update({
    where: { id },
    data: {
      ...parsed.data,
      cnpj: parsed.data.cnpj === "" ? null : parsed.data.cnpj,
      email: parsed.data.email === "" ? null : parsed.data.email,
    },
    include: { _count: { select: { ordensCompra: true } } },
  })

  return NextResponse.json({ data: atualizado })
}

export async function DELETE(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 })

  const fornecedor = await db.fornecedor.findFirst({
    where: { id, tenantId: session.tenant.id },
    include: { _count: { select: { ordensCompra: true } } },
  })
  if (!fornecedor) return NextResponse.json({ error: "Fornecedor não encontrado" }, { status: 404 })

  if (fornecedor._count.ordensCompra > 0) {
    // Soft delete para preservar histórico
    await db.fornecedor.update({ where: { id }, data: { ativo: false } })
    return NextResponse.json({ message: "Fornecedor desativado (possui ordens de compra vinculadas)" })
  }

  await db.fornecedor.delete({ where: { id } })
  return NextResponse.json({ message: "Fornecedor excluído" })
}
