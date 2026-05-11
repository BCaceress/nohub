import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db, withSerializable } from "@/lib/db"
import { transferenciaSchema } from "@/lib/validations"
import { getSaldoDisponivel } from "@/lib/estoque"
import { criarRascunhoNFeTransferencia } from "@/lib/fiscal"

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const origemId = searchParams.get("origemId")
  const status = searchParams.get("status")

  const transferencias = await db.transferencia.findMany({
    where: {
      tenantId: session.tenant.id,
      ...(origemId ? { origemId } : {}),
      ...(status ? { status: status as any } : {}),
    },
    include: {
      origem: { select: { id: true, nome: true, tipo: true } },
      destino: { select: { id: true, nome: true, tipo: true } },
      itens: {
        include: {
          produto: { select: { id: true, nome: true, sku: true, unidade: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  })

  return NextResponse.json({ data: transferencias })
}

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const body = await request.json()
  const parsed = transferenciaSchema.safeParse(body)

  if (!parsed.success) {
    const mensagem = Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos"
    return NextResponse.json({ error: mensagem }, { status: 422 })
  }

  const { origemId, destinoId, itens, observacao } = parsed.data

  if (origemId === destinoId) {
    return NextResponse.json({ error: "Origem e destino não podem ser iguais" }, { status: 422 })
  }

  const [origem, destino] = await Promise.all([
    db.mercado.findFirst({ where: { id: origemId, tenantId: session.tenant.id, ativo: true } }),
    db.mercado.findFirst({ where: { id: destinoId, tenantId: session.tenant.id, ativo: true } }),
  ])

  if (!origem) return NextResponse.json({ error: "Local de origem não encontrado" }, { status: 404 })
  if (!destino) return NextResponse.json({ error: "Local de destino não encontrado" }, { status: 404 })

  let transferencia
  try {
    transferencia = await withSerializable(async (tx) => {
      const estoqueOrigem = await tx.estoque.findMany({
        where: {
          mercadoId: origemId,
          produtoId: { in: itens.map((i) => i.produtoId) },
        },
      })
      const estoqueMap = new Map(estoqueOrigem.map((e) => [e.produtoId, e]))

      // Lock pessimista em todos os registros origem (ordenado pra evitar deadlock)
      const ids = [...estoqueMap.values()]
        .map((e) => e.id)
        .sort()
      for (const id of ids) {
        await tx.$queryRaw`SELECT id FROM "Estoque" WHERE id = ${id} FOR UPDATE`
      }

      // Valida disponibilidade considerando reservas
      for (const item of itens) {
        const est = estoqueMap.get(item.produtoId)
        if (!est) {
          throw new HttpError(
            422,
            `Produto ${item.produtoId} sem estoque na origem`
          )
        }
        const disponivel = await getSaldoDisponivel(tx, est.id)
        if (disponivel < item.quantidade) {
          const produto = await tx.produto.findFirst({
            where: { id: item.produtoId },
            select: { nome: true },
          })
          throw new HttpError(
            422,
            `Estoque insuficiente para "${produto?.nome ?? item.produtoId}" na origem (disponível ${disponivel})`
          )
        }
      }

      const t = await tx.transferencia.create({
        data: {
          tenantId: session.tenant.id,
          origemId,
          destinoId,
          status: "SEPARANDO",
          observacao,
          itens: {
            create: itens.map((i) => ({
              produtoId: i.produtoId,
              quantidade: i.quantidade,
            })),
          },
        },
        include: {
          origem: { select: { id: true, nome: true, tipo: true } },
          destino: { select: { id: true, nome: true, tipo: true } },
          itens: {
            include: {
              produto: { select: { id: true, nome: true, sku: true, unidade: true } },
            },
          },
        },
      })

      for (const item of itens) {
        const estOrigem = estoqueMap.get(item.produtoId)!

        await tx.estoque.update({
          where: { id: estOrigem.id },
          data: { quantidade: { decrement: item.quantidade } },
        })

        await tx.movimentoEstoque.create({
          data: {
            estoqueId: estOrigem.id,
            tipo: "TRANSFERENCIA",
            quantidade: item.quantidade,
            origem: "transferencia_saida",
            referenciaId: t.id,
            observacao: observacao ?? `Transferência → ${destino.nome}`,
          },
        })
      }

      return t
    })
  } catch (err) {
    if (err instanceof HttpError) {
      return NextResponse.json({ error: err.message }, { status: err.status })
    }
    throw err
  }

  return NextResponse.json({ data: transferencia }, { status: 201 })
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export async function PATCH(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 })

  const transferencia = await db.transferencia.findFirst({
    where: { id, tenantId: session.tenant.id },
    include: {
      itens: true,
      destino: { select: { nome: true } },
      origem: { select: { nome: true } },
    },
  })
  if (!transferencia) return NextResponse.json({ error: "Transferência não encontrada" }, { status: 404 })

  if (transferencia.status === "ENTREGUE" || transferencia.status === "CANCELADO") {
    return NextResponse.json({ error: "Transferência já finalizada" }, { status: 422 })
  }

  const body = await request.json()
  const { status } = body

  const transicoes: Record<string, string[]> = {
    SEPARANDO: ["ENVIADO", "CANCELADO"],
    ENVIADO: ["ENTREGUE", "CANCELADO"],
  }

  if (!transicoes[transferencia.status]?.includes(status)) {
    return NextResponse.json(
      { error: `Transição inválida: ${transferencia.status} → ${status}` },
      { status: 422 }
    )
  }

  // Verifica se módulo FISCAL ativo — gera rascunho NF-e ao despachar (ENVIADO)
  const moduloFiscal = await db.tenantModule.findUnique({
    where: { tenantId_module: { tenantId: session.tenant.id, module: "FISCAL" } },
  })
  const fiscalAtivo = moduloFiscal?.ativo === true

  const atualizada = await db.$transaction(async (tx) => {
    if (status === "ENVIADO" && fiscalAtivo) {
      await criarRascunhoNFeTransferencia(tx, {
        tenantId: session.tenant.id,
        transferenciaId: id,
      })
    }

    if (status === "ENTREGUE") {
      // Cria ENTRADA no destino para cada item
      for (const item of transferencia.itens) {
        const estDestino = await tx.estoque.upsert({
          where: { produtoId_mercadoId: { produtoId: item.produtoId, mercadoId: transferencia.destinoId } },
          create: { produtoId: item.produtoId, mercadoId: transferencia.destinoId, quantidade: 0 },
          update: {},
        })

        await tx.estoque.update({
          where: { id: estDestino.id },
          data: {
            quantidade: { increment: item.quantidade },
            ultimaReposicao: new Date(),
          },
        })

        await tx.movimentoEstoque.create({
          data: {
            estoqueId: estDestino.id,
            tipo: "TRANSFERENCIA",
            quantidade: item.quantidade,
            origem: "transferencia_entrada",
            referenciaId: id,
            observacao: `Transferência ← ${transferencia.origem.nome}`,
          },
        })
      }
    }

    if (status === "CANCELADO") {
      // Reverte SAIDA: devolve ao estoque de origem
      for (const item of transferencia.itens) {
        const estOrigem = await tx.estoque.findFirst({
          where: { produtoId: item.produtoId, mercadoId: transferencia.origemId },
        })
        if (estOrigem) {
          await tx.estoque.update({
            where: { id: estOrigem.id },
            data: { quantidade: { increment: item.quantidade } },
          })

          await tx.movimentoEstoque.create({
            data: {
              estoqueId: estOrigem.id,
              tipo: "ENTRADA",
              quantidade: item.quantidade,
              origem: "cancelamento_transferencia",
              referenciaId: id,
              observacao: `Cancelamento de transferência → ${transferencia.destino.nome}`,
            },
          })
        }
      }
    }

    return tx.transferencia.update({
      where: { id },
      data: {
        status,
        ...(status === "ENTREGUE" ? { entregueEm: new Date() } : {}),
      },
      include: {
        origem: { select: { id: true, nome: true, tipo: true } },
        destino: { select: { id: true, nome: true, tipo: true } },
        itens: {
          include: {
            produto: { select: { id: true, nome: true, sku: true, unidade: true } },
          },
        },
      },
    })
  })

  return NextResponse.json({ data: atualizada })
}
