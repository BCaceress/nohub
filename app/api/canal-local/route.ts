import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { canalLocalSchema } from "@/lib/validations"

export const runtime = "nodejs"

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const data = await db.canalLocal.findMany({
    where: { tenantId: session.tenant.id },
    include: {
      mercado: { select: { id: true, nome: true, tipo: true } },
    },
    orderBy: [{ canal: "asc" }, { prioridade: "asc" }],
  })

  return NextResponse.json({ data })
}

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const body = await request.json()
  const parsed = canalLocalSchema.safeParse(body)
  if (!parsed.success) {
    const msg = Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos"
    return NextResponse.json({ error: msg }, { status: 422 })
  }

  const mercado = await db.mercado.findFirst({
    where: { id: parsed.data.mercadoId, tenantId: session.tenant.id },
  })
  if (!mercado) {
    return NextResponse.json({ error: "Local não encontrado" }, { status: 404 })
  }

  try {
    const criado = await db.canalLocal.create({
      data: {
        tenantId: session.tenant.id,
        canal: parsed.data.canal,
        mercadoId: parsed.data.mercadoId,
        prioridade: parsed.data.prioridade,
        percentualMax: parsed.data.percentualMax,
        fatorSeguranca: parsed.data.fatorSeguranca,
        ativo: parsed.data.ativo,
      },
      include: { mercado: { select: { id: true, nome: true, tipo: true } } },
    })
    return NextResponse.json({ data: criado }, { status: 201 })
  } catch (err) {
    if (err instanceof Error && err.message.includes("Unique")) {
      return NextResponse.json(
        { error: "Já existe alocação deste canal para este local" },
        { status: 409 }
      )
    }
    throw err
  }
}

export async function PATCH(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 })

  const existente = await db.canalLocal.findFirst({
    where: { id, tenantId: session.tenant.id },
  })
  if (!existente) {
    return NextResponse.json({ error: "Alocação não encontrada" }, { status: 404 })
  }

  const body = await request.json()
  const partial = canalLocalSchema.partial().safeParse(body)
  if (!partial.success) {
    const msg = Object.values(partial.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos"
    return NextResponse.json({ error: msg }, { status: 422 })
  }

  const atualizado = await db.canalLocal.update({
    where: { id },
    data: partial.data,
    include: { mercado: { select: { id: true, nome: true, tipo: true } } },
  })
  return NextResponse.json({ data: atualizado })
}

export async function DELETE(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 })

  const existente = await db.canalLocal.findFirst({
    where: { id, tenantId: session.tenant.id },
  })
  if (!existente) {
    return NextResponse.json({ error: "Alocação não encontrada" }, { status: 404 })
  }

  await db.canalLocal.delete({ where: { id } })
  return NextResponse.json({ message: "Alocação removida" })
}
