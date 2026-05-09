import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { despacharPedido } from "@/lib/oms"

export const runtime = "nodejs"

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 })
  }

  const { id } = await params

  try {
    const result = await despacharPedido(session.tenant.id, id)
    return NextResponse.json({
      data: result.pedido,
      consumidas: result.consumidas,
    })
  } catch (err) {
    if (err instanceof Error && err.message.includes("não encontrado")) {
      return NextResponse.json({ error: err.message }, { status: 404 })
    }
    throw err
  }
}
