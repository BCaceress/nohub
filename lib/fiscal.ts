import { Prisma, type PrismaClient } from "@prisma/client"

type Tx = PrismaClient | Prisma.TransactionClient

/**
 * CFOP de transferência:
 * - 5152: Transferência de mercadoria adquirida ou recebida de terceiros (mesma UF)
 * - 6152: idem, em UF diferente
 *
 * Quando UF não disponível em um dos lados, default 5152 (intra-UF).
 */
export function cfopTransferencia(ufOrigem?: string | null, ufDestino?: string | null): string {
  if (!ufOrigem || !ufDestino) return "5152"
  return ufOrigem.toUpperCase() === ufDestino.toUpperCase() ? "5152" : "6152"
}

/**
 * Cria NotaFiscal RASCUNHO de transferência. Não envia ao SEFAZ —
 * apenas materializa o registro pra usuário revisar e emitir manualmente.
 *
 * Em produção: chame `enviarNFe(notaId)` (TODO abaixo) para integrar com Focus NF-e.
 */
export async function criarRascunhoNFeTransferencia(
  tx: Tx,
  params: {
    tenantId: string
    transferenciaId: string
  }
): Promise<{ id: string } | null> {
  const transferencia = await tx.transferencia.findUnique({
    where: { id: params.transferenciaId },
    include: {
      origem: { select: { nome: true, estado: true, cidade: true, cep: true } },
      destino: { select: { nome: true, estado: true, cidade: true, cep: true } },
      itens: {
        include: {
          produto: {
            select: {
              id: true,
              nome: true,
              ncm: true,
              cest: true,
              unidade: true,
              precoCusto: true,
              precoVenda: true,
            },
          },
        },
      },
    },
  })

  if (!transferencia) return null
  if (transferencia.tenantId !== params.tenantId) return null

  const cfop = cfopTransferencia(transferencia.origem.estado, transferencia.destino.estado)

  // Valor da nota = soma de (quantidade × custo) — fallback pra precoVenda se sem custo
  let valor = 0
  const itensPayload: Array<Record<string, unknown>> = []
  for (const item of transferencia.itens) {
    const custo =
      item.produto.precoCusto != null
        ? Number(item.produto.precoCusto)
        : Number(item.produto.precoVenda)
    const qty = Number(item.quantidade)
    valor += custo * qty
    itensPayload.push({
      produtoId: item.produtoId,
      nome: item.produto.nome,
      ncm: item.produto.ncm ?? null,
      cest: item.produto.cest ?? null,
      cfop,
      unidade: item.produto.unidade,
      quantidade: qty,
      valorUnitario: custo,
      valorTotal: custo * qty,
    })
  }

  const nota = await tx.notaFiscal.create({
    data: {
      tenantId: params.tenantId,
      tipo: "NFE",
      status: "RASCUNHO",
      valor,
      destinatario: transferencia.destino.nome,
      payload: {
        operacao: "transferencia",
        cfop,
        transferenciaId: params.transferenciaId,
        origem: transferencia.origem,
        destino: transferencia.destino,
        itens: itensPayload,
      } satisfies Prisma.InputJsonValue,
    },
    select: { id: true },
  })

  return nota
}

/**
 * TODO Focus NF-e: implementar envio real.
 *
 * Esboço:
 *   1. POST https://api.focusnfe.com.br/v2/nfe?ref=<id> com payload formatado
 *      (Authorization: Token <FOCUS_NFE_TOKEN>).
 *   2. Atualiza NotaFiscal: status=ENVIADA + chave + xml + danfeUrl.
 *   3. Polling: GET https://api.focusnfe.com.br/v2/nfe/<ref> para status final
 *      (autorizada/rejeitada).
 *   4. Atualiza status final.
 *
 * Não implementado nesta fase — produção habilita quando token disponível.
 */
export async function enviarNFe(_notaId: string): Promise<never> {
  throw new Error("enviarNFe não implementado — configure FOCUS_NFE_TOKEN e implemente o cliente")
}
