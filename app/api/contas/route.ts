import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { contaFinanceiraSchema } from "@/lib/validations"

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const contas = await db.contaFinanceira.findMany({
    where: { tenantId: session.tenant.id },
    select: { id: true, nome: true, tipo: true, saldo: true, ativo: true, createdAt: true },
    orderBy: [{ ativo: "desc" }, { tipo: "asc" }, { createdAt: "asc" }],
  })

  return NextResponse.json({
    data: contas.map(c => ({ ...c, saldo: Number(c.saldo) })),
  })
}

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const body = await request.json()
  const parsed = contaFinanceiraSchema.safeParse(body)
  if (!parsed.success) {
    const mensagem = Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos"
    return NextResponse.json({ error: mensagem }, { status: 422 })
  }

  const conta = await db.contaFinanceira.create({
    data: {
      tenantId: session.tenant.id,
      nome: parsed.data.nome,
      tipo: parsed.data.tipo,
      saldo: parsed.data.saldo,
      ativo: parsed.data.ativo,
    },
  })

  return NextResponse.json({
    data: { ...conta, saldo: Number(conta.saldo) },
  }, { status: 201 })
}
