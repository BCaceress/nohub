import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { z } from "zod"

const vincularSchema = z.object({
  fornecedorId: z.string().min(1),
  produtoId: z.string().min(1),
  precoCusto: z.number().positive().optional(),
  leadTimeDias: z.number().int().positive().optional(),
})

const atualizarSchema = z.object({
  id: z.string().min(1),
  precoCusto: z.number().positive().optional().nullable(),
  leadTimeDias: z.number().int().positive().optional().nullable(),
  ativo: z.boolean().optional(),
})

// Verificar que o fornecedor pertence ao tenant
async function verificarFornecedor(tenantId: string, fornecedorId: string) {
  return db.fornecedor.findFirst({ where: { id: fornecedorId, tenantId } })
}

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const fornecedorId = request.nextUrl.searchParams.get("fornecedorId")
  if (!fornecedorId) return NextResponse.json({ error: "fornecedorId obrigatório" }, { status: 400 })

  const fornecedor = await verificarFornecedor(session.tenant.id, fornecedorId)
  if (!fornecedor) return NextResponse.json({ error: "Fornecedor não encontrado" }, { status: 404 })

  const vinculos = await db.fornecedorProduto.findMany({
    where: { fornecedorId },
    include: {
      produto: {
        select: { id: true, nome: true, sku: true, unidade: true, categoria: true, imagemUrl: true, precoCusto: true },
      },
    },
    orderBy: { produto: { nome: "asc" } },
  })

  return NextResponse.json({ data: vinculos })
}

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const body = await request.json()
  const parsed = vincularSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos" }, { status: 422 })
  }

  const { fornecedorId, produtoId, precoCusto, leadTimeDias } = parsed.data

  const fornecedor = await verificarFornecedor(session.tenant.id, fornecedorId)
  if (!fornecedor) return NextResponse.json({ error: "Fornecedor não encontrado" }, { status: 404 })

  const produto = await db.produto.findFirst({ where: { id: produtoId, tenantId: session.tenant.id } })
  if (!produto) return NextResponse.json({ error: "Produto não encontrado" }, { status: 404 })

  const vinculo = await db.fornecedorProduto.upsert({
    where: { fornecedorId_produtoId: { fornecedorId, produtoId } },
    create: { fornecedorId, produtoId, precoCusto, leadTimeDias },
    update: { precoCusto, leadTimeDias, ativo: true },
    include: { produto: { select: { id: true, nome: true, sku: true, unidade: true } } },
  })

  return NextResponse.json({ data: vinculo })
}

export async function PATCH(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const body = await request.json()
  const parsed = atualizarSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos" }, { status: 422 })
  }

  const { id, ...data } = parsed.data

  // Verificar que o vínculo pertence ao tenant via fornecedor
  const vinculo = await db.fornecedorProduto.findFirst({
    where: { id, fornecedor: { tenantId: session.tenant.id } },
  })
  if (!vinculo) return NextResponse.json({ error: "Vínculo não encontrado" }, { status: 404 })

  const atualizado = await db.fornecedorProduto.update({
    where: { id },
    data,
    include: { produto: { select: { id: true, nome: true, sku: true, unidade: true } } },
  })

  return NextResponse.json({ data: atualizado })
}

export async function DELETE(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const id = request.nextUrl.searchParams.get("id")
  if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 })

  const vinculo = await db.fornecedorProduto.findFirst({
    where: { id, fornecedor: { tenantId: session.tenant.id } },
  })
  if (!vinculo) return NextResponse.json({ error: "Vínculo não encontrado" }, { status: 404 })

  await db.fornecedorProduto.delete({ where: { id } })

  return NextResponse.json({ message: "Produto removido do fornecedor" })
}
