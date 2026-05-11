import { Prisma, type PrismaClient } from "@prisma/client"
import { getSaldoDisponivel } from "@/lib/estoque"

type Tx = PrismaClient | Prisma.TransactionClient

export type LinhaCobertura = {
  produtoId: string
  produtoNome: string
  produtoUnidade: string
  mercadoId: string
  mercadoNome: string
  mercadoTipo: "MERCADO" | "CD"
  saldoFisico: number
  saldoDisponivel: number
  consumoMedioDiario: number
  diasCobertura: number | null  // null = sem consumo no período
  status: "OK" | "ATENCAO" | "RUPTURA_IMINENTE" | "SEM_CONSUMO"
}

const LIMITE_ATENCAO_DIAS = 7
const LIMITE_RUPTURA_DIAS = 3

/**
 * Calcula cobertura de estoque (dias) por (produto, mercado) baseado em
 * consumo médio diário dos últimos N dias.
 */
export async function getCoberturaProdutos(
  tx: Tx,
  tenantId: string,
  opts: { mercadoId?: string; dias?: number } = {}
): Promise<LinhaCobertura[]> {
  const dias = opts.dias ?? 30
  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000)

  const estoques = await tx.estoque.findMany({
    where: {
      mercado: {
        tenantId,
        ativo: true,
        ...(opts.mercadoId ? { id: opts.mercadoId } : {}),
      },
    },
    include: {
      produto: { select: { id: true, nome: true, unidade: true, tipo: true } },
      mercado: { select: { id: true, nome: true, tipo: true } },
    },
  })

  const vendas = await tx.venda.groupBy({
    by: ["produtoId", "mercadoId"],
    where: { tenantId, createdAt: { gte: desde } },
    _sum: { quantidade: true },
  })
  const consumoMap = new Map<string, number>()
  for (const v of vendas) {
    consumoMap.set(`${v.produtoId}|${v.mercadoId}`, Number(v._sum.quantidade ?? 0) / dias)
  }

  const linhas: LinhaCobertura[] = []
  for (const e of estoques) {
    if (e.produto.tipo === "KIT") continue

    const fisico = Number(e.quantidade)
    const disp = await getSaldoDisponivel(tx, e.id)
    const chave = `${e.produtoId}|${e.mercadoId}`
    const consumo = consumoMap.get(chave) ?? 0

    let diasCobertura: number | null = null
    let status: LinhaCobertura["status"]
    if (consumo === 0) {
      diasCobertura = null
      status = "SEM_CONSUMO"
    } else {
      diasCobertura = disp / consumo
      if (diasCobertura <= LIMITE_RUPTURA_DIAS) status = "RUPTURA_IMINENTE"
      else if (diasCobertura <= LIMITE_ATENCAO_DIAS) status = "ATENCAO"
      else status = "OK"
    }

    linhas.push({
      produtoId: e.produto.id,
      produtoNome: e.produto.nome,
      produtoUnidade: e.produto.unidade,
      mercadoId: e.mercado.id,
      mercadoNome: e.mercado.nome,
      mercadoTipo: e.mercado.tipo,
      saldoFisico: fisico,
      saldoDisponivel: disp,
      consumoMedioDiario: consumo,
      diasCobertura,
      status,
    })
  }

  // Ordenar: piores primeiro (RUPTURA, ATENCAO, OK, SEM_CONSUMO)
  const ordemStatus: Record<LinhaCobertura["status"], number> = {
    RUPTURA_IMINENTE: 0,
    ATENCAO: 1,
    OK: 2,
    SEM_CONSUMO: 3,
  }
  linhas.sort((a, b) => {
    const diff = ordemStatus[a.status] - ordemStatus[b.status]
    if (diff !== 0) return diff
    if (a.diasCobertura == null) return 1
    if (b.diasCobertura == null) return -1
    return a.diasCobertura - b.diasCobertura
  })

  return linhas
}
