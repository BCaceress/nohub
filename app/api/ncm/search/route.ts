import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import ibpt from "@/lib/ibpt-tabela.json"

interface NcmEntry {
  descricao: string
  aliquotaFederal: number
  aliquotaEstadual: number
  cest?: string
  cfopVenda: string
}

const tabela = (ibpt as { ncms: Record<string, NcmEntry> }).ncms

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const q = (searchParams.get("q") ?? "").trim().toLowerCase()
  const limitRaw = parseInt(searchParams.get("limit") ?? "20") || 20
  const limit = Math.min(50, Math.max(1, limitRaw))

  if (q.length < 2) {
    return NextResponse.json({ data: [] })
  }

  const apenasDigitos = /^\d+$/.test(q)
  const resultados: Array<{
    ncm: string
    descricao: string
    aliquotaFederal: number
    aliquotaEstadual: number
    cest: string | null
    cfopVenda: string
  }> = []

  for (const [ncm, entry] of Object.entries(tabela)) {
    if (resultados.length >= limit) break
    const matchCodigo = apenasDigitos && ncm.startsWith(q)
    const matchDescricao = !apenasDigitos && entry.descricao.toLowerCase().includes(q)
    if (matchCodigo || matchDescricao) {
      resultados.push({
        ncm,
        descricao: entry.descricao,
        aliquotaFederal: entry.aliquotaFederal,
        aliquotaEstadual: entry.aliquotaEstadual,
        cest: entry.cest ?? null,
        cfopVenda: entry.cfopVenda,
      })
    }
  }

  return NextResponse.json(
    { data: resultados },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  )
}
