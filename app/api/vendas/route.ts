import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db, withSerializable } from "@/lib/db"
import { vendaSchema } from "@/lib/validations"
import { escolherLoteFIFO, getSaldoDisponivel, SaldoInsuficienteError } from "@/lib/estoque"
import { resolverComponentesKit } from "@/lib/kits"

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const mercadoId = searchParams.get("mercadoId")
  const produtoId = searchParams.get("produtoId")
  const de = searchParams.get("de")
  const ate = searchParams.get("ate")
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1"))
  const take = 50

  const [vendas, total] = await Promise.all([
    db.venda.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(mercadoId ? { mercadoId } : {}),
        ...(produtoId ? { produtoId } : {}),
        ...(de || ate ? {
          createdAt: {
            ...(de ? { gte: new Date(de) } : {}),
            ...(ate ? { lte: new Date(ate + "T23:59:59") } : {}),
          },
        } : {}),
      },
      include: {
        produto: { select: { id: true, nome: true, sku: true, categoria: true } },
        mercado: { select: { id: true, nome: true, tipo: true, condominio: true } },
        conta:   { select: { id: true, nome: true, tipo: true } },
      },
      orderBy: { createdAt: "desc" },
      take,
      skip: (page - 1) * take,
    }),
    db.venda.count({
      where: {
        tenantId: session.tenant.id,
        ...(mercadoId ? { mercadoId } : {}),
        ...(produtoId ? { produtoId } : {}),
      },
    }),
  ])

  // Agregar métricas do período
  const metricas = await db.venda.aggregate({
    where: {
      tenantId: session.tenant.id,
      ...(mercadoId ? { mercadoId } : {}),
      ...(de || ate ? {
        createdAt: {
          ...(de ? { gte: new Date(de) } : {}),
          ...(ate ? { lte: new Date(ate + "T23:59:59") } : {}),
        },
      } : {}),
    },
    _sum: { valorTotal: true, quantidade: true, desconto: true },
    _count: true,
  })

  return NextResponse.json({
    data: vendas,
    total,
    pages: Math.ceil(total / take),
    metricas: {
      receita: Number(metricas._sum.valorTotal ?? 0),
      desconto: Number(metricas._sum.desconto ?? 0),
      unidades: Number(metricas._sum.quantidade ?? 0),
      transacoes: metricas._count,
    },
  })
}

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 })

  const body = await request.json()
  const parsed = vendaSchema.safeParse(body)
  if (!parsed.success) {
    const mensagem = Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Dados inválidos"
    return NextResponse.json({ error: mensagem }, { status: 422 })
  }

  const {
    mercadoId, produtoId, quantidade, valorUnitario,
    desconto, canal, formaPagamento, contaId,
  } = parsed.data

  const [mercado, produto, contaSelecionada] = await Promise.all([
    db.mercado.findFirst({ where: { id: mercadoId, tenantId: session.tenant.id } }),
    db.produto.findFirst({ where: { id: produtoId, tenantId: session.tenant.id } }),
    contaId
      ? db.contaFinanceira.findFirst({ where: { id: contaId, tenantId: session.tenant.id, ativo: true } })
      : null,
  ])

  if (!mercado) return NextResponse.json({ error: "Mercado não encontrado" }, { status: 404 })
  if (!produto) return NextResponse.json({ error: "Produto não encontrado" }, { status: 404 })
  if (contaId && !contaSelecionada) {
    return NextResponse.json({ error: "Conta financeira inválida" }, { status: 422 })
  }

  // Conta padrão: se nenhuma informada, primeira ativa; se nenhuma existe, cria "Caixa"
  let conta = contaSelecionada
    ?? await db.contaFinanceira.findFirst({
      where: { tenantId: session.tenant.id, ativo: true },
      orderBy: [{ tipo: "asc" }, { createdAt: "asc" }],
    })

  if (!conta) {
    conta = await db.contaFinanceira.create({
      data: {
        tenantId: session.tenant.id,
        nome: "Caixa",
        tipo: "CAIXA",
        saldo: 0,
        ativo: true,
      },
    })
  }

  const valorBruto = quantidade * valorUnitario
  const valorTotal = Math.max(0, valorBruto - desconto)

  const ehKit = produto.tipo === "KIT"

  let venda
  try {
    venda = await withSerializable(async (tx) => {
      const transacao = await tx.transacao.create({
        data: {
          tenantId: session.tenant.id,
          contaId: conta.id,
          tipo: "RECEITA",
          valor: valorTotal,
          descricao: `Venda — ${produto.nome} (${formaPagamento})`,
          categoria: "venda",
          canal,
          competencia: new Date(),
        },
      })

      await tx.contaFinanceira.update({
        where: { id: conta.id },
        data: { saldo: { increment: valorTotal } },
      })

      if (ehKit) {
        // Kit: resolve componentes (lança SaldoInsuficiente se faltar)
        let resolucoes
        try {
          resolucoes = await resolverComponentesKit(tx, produtoId, mercadoId, quantidade)
        } catch (e) {
          if (e instanceof SaldoInsuficienteError) {
            throw new HttpError(
              422,
              `Componente do kit sem estoque (${e.estoqueId}): solicitado ${e.solicitado}, disponível ${e.disponivel}`
            )
          }
          if (e instanceof Error) throw new HttpError(422, e.message)
          throw e
        }

        // Lock pessimista nos estoques componentes (id ordenado pra evitar deadlock)
        const ids = resolucoes.map((r) => r.estoqueId).sort()
        for (const eid of ids) {
          await tx.$queryRaw`SELECT id FROM "Estoque" WHERE id = ${eid} FOR UPDATE`
        }

        // Cria 1 Venda apontando para o KIT (sem loteConsumido específico)
        const v = await tx.venda.create({
          data: {
            tenantId: session.tenant.id,
            mercadoId,
            produtoId,
            quantidade,
            valorUnitario,
            desconto,
            valorTotal,
            canal,
            formaPagamento,
            contaId: conta.id,
            transacaoId: transacao.id,
            loteConsumido: null,
          },
          include: {
            produto: { select: { id: true, nome: true, sku: true } },
            mercado: { select: { id: true, nome: true } },
            conta: { select: { id: true, nome: true, tipo: true } },
          },
        })

        // N SAÍDAS — uma por componente
        for (const r of resolucoes) {
          await tx.estoque.update({
            where: { id: r.estoqueId },
            data: { quantidade: { decrement: r.quantidadeBaixa } },
          })
          await tx.movimentoEstoque.create({
            data: {
              estoqueId: r.estoqueId,
              tipo: "SAIDA",
              quantidade: r.quantidadeBaixa,
              origem: "venda_kit",
              referenciaId: v.id,
              lote: r.lote,
              dataValidade: r.dataValidade,
              observacao: `Componente de kit "${produto.nome}" — ${canal} / ${formaPagamento}`,
            },
          })
        }

        return v
      }

      // Produto SIMPLES — fluxo original
      const estoqueAtual = await tx.estoque.findFirst({
        where: { produtoId, mercadoId },
      })
      if (!estoqueAtual) {
        throw new HttpError(
          422,
          "Produto não possui estoque cadastrado neste mercado"
        )
      }

      await tx.$queryRaw`SELECT id FROM "Estoque" WHERE id = ${estoqueAtual.id} FOR UPDATE`

      const disponivel = await getSaldoDisponivel(tx, estoqueAtual.id)
      if (disponivel < quantidade) {
        throw new HttpError(
          422,
          `Estoque insuficiente: disponível ${disponivel} ${produto.unidade}`
        )
      }

      const loteEscolhido = await escolherLoteFIFO(tx, estoqueAtual.id, quantidade)

      const v = await tx.venda.create({
        data: {
          tenantId: session.tenant.id,
          mercadoId,
          produtoId,
          quantidade,
          valorUnitario,
          desconto,
          valorTotal,
          canal,
          formaPagamento,
          contaId: conta.id,
          transacaoId: transacao.id,
          loteConsumido: loteEscolhido?.lote ?? null,
        },
        include: {
          produto: { select: { id: true, nome: true, sku: true } },
          mercado: { select: { id: true, nome: true } },
          conta: { select: { id: true, nome: true, tipo: true } },
        },
      })

      await tx.estoque.update({
        where: { id: estoqueAtual.id },
        data: { quantidade: { decrement: quantidade } },
      })
      await tx.movimentoEstoque.create({
        data: {
          estoqueId: estoqueAtual.id,
          tipo: "SAIDA",
          quantidade,
          origem: "venda",
          referenciaId: v.id,
          lote: loteEscolhido?.lote ?? null,
          dataValidade: loteEscolhido?.dataValidade ?? null,
          observacao: `Venda registrada — ${canal} / ${formaPagamento}`,
        },
      })

      return v
    })
  } catch (err) {
    if (err instanceof HttpError) {
      return NextResponse.json({ error: err.message }, { status: err.status })
    }
    throw err
  }

  return NextResponse.json({ data: venda }, { status: 201 })
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}
