import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { kitSchema } from "@/lib/validations"
import { listarComponentes, saldoVirtualKit } from "@/lib/kits"

export const runtime = "nodejs"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { id } = await params
  const { searchParams } = new URL(request.url)
  const mercadoId = searchParams.get("mercadoId")

  const produto = await db.produto.findFirst({
    where: { id, tenantId: session.tenant.id },
    select: { id: true, nome: true, tipo: true },
  })
  if (!produto) return NextResponse.json({ error: "Produto não encontrado" }, { status: 404 })

  const componentes = await listarComponentes(db, id)

  let saldoVirtual: number | null = null
  if (mercadoId && produto.tipo === "KIT") {
    saldoVirtual = await saldoVirtualKit(db, id, mercadoId)
  }

  return NextResponse.json({
    data: {
      produto,
      componentes,
      saldoVirtual,
    },
  })
}

/**
 * PUT: substitui todos os componentes do kit (replace).
 * Marca o produto como tipo=KIT.
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { id } = await params

  const produto = await db.produto.findFirst({
    where: { id, tenantId: session.tenant.id },
  })
  if (!produto) return NextResponse.json({ error: "Produto não encontrado" }, { status: 404 })

  const body = await request.json()
  const parsed = kitSchema.safeParse(body)
  if (!parsed.success) {
    const msg = Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos"
    return NextResponse.json({ error: msg }, { status: 422 })
  }

  // Validações: componente não pode ser o próprio kit, todos do mesmo tenant, nenhum pode ser KIT
  const componenteIds = parsed.data.componentes.map((c) => c.produtoId)
  if (componenteIds.includes(id)) {
    return NextResponse.json(
      { error: "Kit não pode conter ele mesmo como componente" },
      { status: 422 }
    )
  }

  const componentesProdutos = await db.produto.findMany({
    where: { id: { in: componenteIds }, tenantId: session.tenant.id },
    select: { id: true, tipo: true, nome: true },
  })

  if (componentesProdutos.length !== componenteIds.length) {
    return NextResponse.json(
      { error: "Um ou mais componentes não pertencem ao tenant" },
      { status: 422 }
    )
  }

  const aninhado = componentesProdutos.find((p) => p.tipo === "KIT")
  if (aninhado) {
    return NextResponse.json(
      { error: `Componente "${aninhado.nome}" também é KIT — kits aninhados não suportados` },
      { status: 422 }
    )
  }

  // Replace atômico
  await db.$transaction(async (tx) => {
    await tx.kitComponente.deleteMany({ where: { kitId: id } })
    await tx.kitComponente.createMany({
      data: parsed.data.componentes.map((c) => ({
        kitId: id,
        produtoId: c.produtoId,
        quantidade: c.quantidade,
      })),
    })
    await tx.produto.update({
      where: { id },
      data: { tipo: "KIT" },
    })
  })

  const componentes = await listarComponentes(db, id)
  return NextResponse.json({ data: { componentes } })
}

/**
 * DELETE: remove todos componentes e volta tipo pra SIMPLES.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { id } = await params
  const produto = await db.produto.findFirst({
    where: { id, tenantId: session.tenant.id },
  })
  if (!produto) return NextResponse.json({ error: "Produto não encontrado" }, { status: 404 })

  await db.$transaction(async (tx) => {
    await tx.kitComponente.deleteMany({ where: { kitId: id } })
    await tx.produto.update({ where: { id }, data: { tipo: "SIMPLES" } })
  })

  return NextResponse.json({ message: "Kit desfeito — produto volta a SIMPLES" })
}
