import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { expirarReservas } from "@/lib/estoque"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  const auth = req.headers.get("authorization")
  const secret = process.env.CRON_SECRET

  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const inicio = Date.now()
  const liberadas = await expirarReservas(db)
  const duracaoMs = Date.now() - inicio

  return NextResponse.json({
    ok: true,
    liberadas,
    duracaoMs,
    timestamp: new Date().toISOString(),
  })
}
