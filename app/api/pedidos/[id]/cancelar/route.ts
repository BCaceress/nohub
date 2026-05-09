import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { cancelarPedidoExterno } from "@/lib/oms"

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

  const pedido = await db.pedido.findFirst({
    where: { id, tenantId: session.tenant.id },
    select: { id: true, canal: true, externalId: true, status: true },
  })

  if (!pedido) {
    return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 })
  }
  if (pedido.status === "ENTREGUE") {
    return NextResponse.json(
      { error: "Pedido já entregue — use fluxo de devolução" },
      { status: 422 }
    )
  }

  const result = await cancelarPedidoExterno(
    session.tenant.id,
    pedido.canal,
    pedido.externalId
  )

  return NextResponse.json({
    data: result.pedido,
    liberadas: result.liberadas,
    consumidas: result.consumidas,
  })
}
