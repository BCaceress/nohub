import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { calcularSugestoesOC, gerarOCsAutomaticas } from "@/lib/reposicao"

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const mercadoId = searchParams.get("mercadoId") ?? undefined
  const dias = Number(searchParams.get("dias") ?? "30")

  const sugestoes = await calcularSugestoesOC(db, session.tenant.id, {
    mercadoId,
    dias: Number.isFinite(dias) && dias > 0 ? dias : 30,
  })

  return NextResponse.json({ data: sugestoes })
}

/**
 * POST: gera OCs em RASCUNHO a partir das sugestões atuais (ou de uma seleção).
 * body opcional: { produtoIds?: string[], mercadoId?: string, dias?: number }
 */
export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const { produtoIds, mercadoId, dias } = body as {
    produtoIds?: string[]
    mercadoId?: string
    dias?: number
  }

  let sugestoes = await calcularSugestoesOC(db, session.tenant.id, {
    mercadoId,
    dias: typeof dias === "number" && dias > 0 ? dias : 30,
  })

  if (Array.isArray(produtoIds) && produtoIds.length > 0) {
    const setIds = new Set(produtoIds)
    sugestoes = sugestoes.filter((s) => setIds.has(s.produtoId))
  }

  if (sugestoes.length === 0) {
    return NextResponse.json({
      data: { ordensCriadas: [], ignorados: [] },
      message: "Nenhuma sugestão aplicável",
    })
  }

  const result = await db.$transaction((tx) =>
    gerarOCsAutomaticas(tx, session.tenant.id, sugestoes)
  )

  return NextResponse.json({ data: result })
}
