import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { classificarABC, criarInventarioRotativo, type ClasseABC } from "@/lib/inventario-rotativo"

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const dias = Number(searchParams.get("dias") ?? "90")

  const linhas = await classificarABC(db, session.tenant.id, {
    dias: Number.isFinite(dias) && dias > 0 ? dias : 90,
  })

  const sumario = {
    A: linhas.filter((l) => l.classe === "A").length,
    B: linhas.filter((l) => l.classe === "B").length,
    C: linhas.filter((l) => l.classe === "C").length,
    receitaTotal: linhas.reduce((s, l) => s + l.receita, 0),
  }

  return NextResponse.json({ data: linhas, sumario })
}

/**
 * POST: cria inventário rotativo pra subset de classes.
 * body: { mercadoId: string, classes: ("A"|"B"|"C")[], diasHistorico?: number, observacao?: string }
 */
export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const body = await request.json().catch(() => ({})) as {
    mercadoId?: string
    classes?: string[]
    diasHistorico?: number
    observacao?: string
  }

  if (!body.mercadoId) {
    return NextResponse.json({ error: "mercadoId obrigatório" }, { status: 422 })
  }
  const classesValidas: ClasseABC[] = ["A", "B", "C"]
  const classes = (body.classes ?? []).filter((c): c is ClasseABC =>
    classesValidas.includes(c as ClasseABC)
  )
  if (classes.length === 0) {
    return NextResponse.json({ error: "Selecione ao menos uma classe (A/B/C)" }, { status: 422 })
  }

  const mercado = await db.mercado.findFirst({
    where: { id: body.mercadoId, tenantId: session.tenant.id },
  })
  if (!mercado) {
    return NextResponse.json({ error: "Local não encontrado" }, { status: 404 })
  }

  const result = await db.$transaction((tx) =>
    criarInventarioRotativo(tx, {
      tenantId: session.tenant.id,
      mercadoId: body.mercadoId!,
      classes,
      diasHistorico: body.diasHistorico,
      observacao: body.observacao,
    })
  )

  if (result.itens === 0) {
    return NextResponse.json({
      data: result,
      message: "Inventário criado vazio — sem produtos com vendas no período",
    })
  }

  return NextResponse.json({ data: result }, { status: 201 })
}
