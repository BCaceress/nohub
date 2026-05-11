import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { getCoberturaProdutos } from "@/lib/cobertura"

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const mercadoId = searchParams.get("mercadoId") ?? undefined
  const dias = Number(searchParams.get("dias") ?? "30")

  const linhas = await getCoberturaProdutos(db, session.tenant.id, {
    mercadoId,
    dias: Number.isFinite(dias) && dias > 0 ? dias : 30,
  })

  const sumario = {
    rupturaIminente: linhas.filter((l) => l.status === "RUPTURA_IMINENTE").length,
    atencao: linhas.filter((l) => l.status === "ATENCAO").length,
    ok: linhas.filter((l) => l.status === "OK").length,
    semConsumo: linhas.filter((l) => l.status === "SEM_CONSUMO").length,
  }

  return NextResponse.json({ data: linhas, sumario })
}
