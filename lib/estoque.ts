import {
  Prisma,
  type PrismaClient,
  type CanalVenda,
  type MovimentoEstoque,
  type ReservaEstoque,
} from "@prisma/client"

type Tx = PrismaClient | Prisma.TransactionClient

export class SaldoInsuficienteError extends Error {
  constructor(
    public estoqueId: string,
    public solicitado: number,
    public disponivel: number
  ) {
    super(
      `Saldo insuficiente em estoque ${estoqueId}: solicitado ${solicitado}, disponível ${disponivel}`
    )
    this.name = "SaldoInsuficienteError"
  }
}

export type LoteDisponivel = {
  movimentoId: string
  lote: string | null
  dataValidade: Date | null
  saldo: number
}

/**
 * Saldo restante por lote — soma ENTRADAs e subtrai SAIDAs
 * que apontam para o mesmo lote (via observacao "lote:<x>" ou origem específica).
 * Ordem FIFO: validade mais próxima primeiro, NULLS por último.
 * Lotes vencidos (dataValidade < now) são descartados.
 */
export async function getLotesDisponiveis(
  tx: Tx,
  estoqueId: string
): Promise<LoteDisponivel[]> {
  const agora = new Date()

  const entradas = await tx.movimentoEstoque.findMany({
    where: {
      estoqueId,
      tipo: "ENTRADA",
    },
    orderBy: [{ dataValidade: "asc" }, { createdAt: "asc" }],
  })

  const saidasPorLote = await tx.movimentoEstoque.groupBy({
    by: ["lote"],
    where: {
      estoqueId,
      tipo: { in: ["SAIDA", "PERDA"] },
    },
    _sum: { quantidade: true },
  })

  const consumidoPorLote = new Map<string, number>()
  for (const s of saidasPorLote) {
    consumidoPorLote.set(s.lote ?? "__SEM_LOTE__", Number(s._sum.quantidade ?? 0))
  }

  const lotes: LoteDisponivel[] = []
  for (const e of entradas) {
    const chave = e.lote ?? "__SEM_LOTE__"
    const entradaQtd = Number(e.quantidade)
    const jaConsumido = consumidoPorLote.get(chave) ?? 0
    const saldo = entradaQtd - Math.min(jaConsumido, entradaQtd)
    consumidoPorLote.set(chave, Math.max(0, jaConsumido - entradaQtd))

    if (saldo <= 0) continue
    if (e.dataValidade && e.dataValidade.getTime() < agora.getTime()) continue

    lotes.push({
      movimentoId: e.id,
      lote: e.lote,
      dataValidade: e.dataValidade,
      saldo,
    })
  }

  return lotes
}

/**
 * Consome quantidade do estoque seguindo FIFO por validade.
 * Retorna o lote efetivamente baixado (primeiro consumido) — para auditoria na Venda.
 * Não cria MovimentoEstoque SAIDA — caller cria UMA SAIDA com lote retornado.
 */
export async function escolherLoteFIFO(
  tx: Tx,
  estoqueId: string,
  quantidade: number
): Promise<{ lote: string | null; dataValidade: Date | null } | null> {
  const lotes = await getLotesDisponiveis(tx, estoqueId)
  let restante = quantidade
  let primeiroLote: { lote: string | null; dataValidade: Date | null } | null = null

  for (const l of lotes) {
    if (restante <= 0) break
    if (!primeiroLote) primeiroLote = { lote: l.lote, dataValidade: l.dataValidade }
    restante -= l.saldo
  }

  return primeiroLote
}

export type BucketsValidade = {
  vencidos: ItemValidade[]
  vencemHoje: ItemValidade[]
  vence7d: ItemValidade[]
  vence30d: ItemValidade[]
}

export type ItemValidade = {
  id: string
  produto: { id: string; nome: string; sku: string | null; unidade: string }
  mercado: { id: string; nome: string }
  lote: string | null
  quantidade: number
  dataValidade: Date | null
  diasRestantes: number | null
}

export function classificarValidade(itens: ItemValidade[]): BucketsValidade {
  const vencidos: ItemValidade[] = []
  const vencemHoje: ItemValidade[] = []
  const vence7d: ItemValidade[] = []
  const vence30d: ItemValidade[] = []

  for (const i of itens) {
    if (i.diasRestantes === null) continue
    if (i.diasRestantes < 0) vencidos.push(i)
    else if (i.diasRestantes === 0) vencemHoje.push(i)
    else if (i.diasRestantes <= 7) vence7d.push(i)
    else if (i.diasRestantes <= 30) vence30d.push(i)
  }

  return { vencidos, vencemHoje, vence7d, vence30d }
}

// ─── OMS — Saldo disponível, reserva e consumo ────────────────────

const STATUS_RESERVA_ATIVA = ["PENDENTE", "CONFIRMADA", "PICKING"] as const

/**
 * Saldo disponível = físico − bloqueado − Σ reservas ativas.
 * Nunca persiste — sempre calculado.
 */
export async function getSaldoDisponivel(
  tx: Tx,
  estoqueId: string
): Promise<number> {
  const estoque = await tx.estoque.findUnique({
    where: { id: estoqueId },
    select: { quantidade: true, bloqueado: true },
  })
  if (!estoque) return 0

  const reservasAtivas = await tx.reservaEstoque.aggregate({
    where: {
      estoqueId,
      status: { in: STATUS_RESERVA_ATIVA as unknown as Array<"PENDENTE" | "CONFIRMADA" | "PICKING"> },
    },
    _sum: { quantidade: true },
  })

  const fisico = Number(estoque.quantidade)
  const bloqueado = Number(estoque.bloqueado)
  const reservado = Number(reservasAtivas._sum.quantidade ?? 0)

  const disponivel = fisico - bloqueado - reservado
  return disponivel > 0 ? disponivel : 0
}

export type ReservarParams = {
  tenantId: string
  estoqueId: string
  quantidade: number
  canal: CanalVenda
  pedidoId?: string
  expiraEm?: Date
}

/**
 * Cria reserva PENDENTE. Lock pessimista no Estoque para serializar
 * concorrência — combine com $transaction(isolationLevel: "Serializable")
 * em endpoints sensíveis (criação de pedido externo).
 *
 * Lança SaldoInsuficienteError se disponível < quantidade.
 */
export async function reservar(
  tx: Tx,
  params: ReservarParams
): Promise<ReservaEstoque> {
  await tx.$queryRaw`SELECT id FROM "Estoque" WHERE id = ${params.estoqueId} FOR UPDATE`

  const disponivel = await getSaldoDisponivel(tx, params.estoqueId)
  if (disponivel < params.quantidade) {
    throw new SaldoInsuficienteError(
      params.estoqueId,
      params.quantidade,
      disponivel
    )
  }

  return tx.reservaEstoque.create({
    data: {
      tenantId: params.tenantId,
      estoqueId: params.estoqueId,
      quantidade: new Prisma.Decimal(params.quantidade),
      canal: params.canal,
      pedidoId: params.pedidoId,
      expiraEm: params.expiraEm,
      status: "PENDENTE",
    },
  })
}

/**
 * Marca reserva como LIBERADA. Idempotente — se já terminal, no-op.
 * Saldo disponível volta ao original automaticamente (cálculo via getSaldoDisponivel).
 */
export async function liberarReserva(
  tx: Tx,
  reservaId: string
): Promise<ReservaEstoque | null> {
  const reserva = await tx.reservaEstoque.findUnique({ where: { id: reservaId } })
  if (!reserva) return null
  if (reserva.status === "LIBERADA" || reserva.status === "CONSUMIDA") {
    return reserva
  }
  return tx.reservaEstoque.update({
    where: { id: reservaId },
    data: { status: "LIBERADA", liberadaEm: new Date() },
  })
}

export type ConsumoReserva = {
  reserva: ReservaEstoque
  movimento: MovimentoEstoque
  loteConsumido: string | null
}

/**
 * Despacho: vira reserva em SAIDA real.
 * - Escolhe lote por FIFO de validade.
 * - Cria MovimentoEstoque SAIDA.
 * - Decrementa Estoque.quantidade.
 * - Atualiza reserva para CONSUMIDA.
 * Caller deve criar Venda apontando para o movimento, se aplicável.
 */
export async function consumirReserva(
  tx: Tx,
  reservaId: string
): Promise<ConsumoReserva> {
  const reserva = await tx.reservaEstoque.findUnique({
    where: { id: reservaId },
  })
  if (!reserva) throw new Error(`Reserva ${reservaId} não encontrada`)
  if (reserva.status === "CONSUMIDA") {
    throw new Error(`Reserva ${reservaId} já consumida`)
  }
  if (reserva.status === "LIBERADA") {
    throw new Error(`Reserva ${reservaId} já liberada — não pode ser consumida`)
  }

  await tx.$queryRaw`SELECT id FROM "Estoque" WHERE id = ${reserva.estoqueId} FOR UPDATE`

  const quantidade = Number(reserva.quantidade)
  const lote = await escolherLoteFIFO(tx, reserva.estoqueId, quantidade)

  const movimento = await tx.movimentoEstoque.create({
    data: {
      estoqueId: reserva.estoqueId,
      tipo: "SAIDA",
      quantidade: reserva.quantidade,
      origem: `reserva:${reserva.canal.toLowerCase()}`,
      referenciaId: reserva.pedidoId ?? reserva.id,
      lote: lote?.lote ?? null,
      dataValidade: lote?.dataValidade ?? null,
    },
  })

  await tx.estoque.update({
    where: { id: reserva.estoqueId },
    data: { quantidade: { decrement: reserva.quantidade } },
  })

  const reservaConsumida = await tx.reservaEstoque.update({
    where: { id: reservaId },
    data: { status: "CONSUMIDA", consumidaEm: new Date() },
  })

  return {
    reserva: reservaConsumida,
    movimento,
    loteConsumido: lote?.lote ?? null,
  }
}

/**
 * Libera todas as reservas ativas com expiraEm vencido.
 * Usado pelo cron /api/cron/expirar-reservas.
 * Retorna quantidade liberada.
 */
export async function expirarReservas(
  tx: Tx,
  agora: Date = new Date()
): Promise<number> {
  const result = await tx.reservaEstoque.updateMany({
    where: {
      status: { in: ["PENDENTE", "CONFIRMADA"] },
      expiraEm: { lte: agora, not: null },
    },
    data: { status: "LIBERADA", liberadaEm: agora },
  })
  return result.count
}
