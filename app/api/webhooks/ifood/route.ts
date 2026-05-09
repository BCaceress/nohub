import { NextRequest, NextResponse } from "next/server"
import crypto from "crypto"
import { db } from "@/lib/db"
import {
  cancelarPedidoExterno,
  confirmarPedidoExterno,
  registrarPedidoExterno,
  type ItemExterno,
} from "@/lib/oms"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Webhook iFood Partner API.
 * Eventos relevantes: PLC (placed), CFM (confirmed), CAN (cancelled), DSP (dispatched).
 *
 * Payload esperado (formato simplificado para Fase 2):
 * {
 *   code: "PLC" | "CFM" | "CAN" | ...,
 *   orderId: string,            // externalId do pedido no iFood
 *   merchantId: string,         // resolve tenant via IntegracaoCredencial.extra.merchantId
 *   createdAt: string ISO,
 *   order?: {                   // opcional — se vier evita chamada extra ao iFood
 *     totalPrice: number,
 *     items: Array<{ id?: string, externalCode?: string, name: string, quantity: number, unitPrice: number }>
 *   }
 * }
 *
 * Em produção real: para evento PLC sem `order` embutido, chame
 *   GET https://merchant-api.ifood.com.br/order/v1.0/orders/{orderId}
 * para buscar detalhes (TODO marcado abaixo).
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text()

  // Verificação de assinatura — habilita quando IFOOD_WEBHOOK_SECRET setado
  const secret = process.env.IFOOD_WEBHOOK_SECRET
  if (secret) {
    const signature = request.headers.get("x-ifood-signature") ?? ""
    const expected = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex")
    if (
      signature.length !== expected.length ||
      !crypto.timingSafeEqual(
        Buffer.from(signature, "utf8"),
        Buffer.from(expected, "utf8")
      )
    ) {
      return NextResponse.json({ error: "invalid_signature" }, { status: 401 })
    }
  }

  let payload: unknown
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 })
  }

  const evt = payload as {
    code?: string
    orderId?: string
    merchantId?: string
    order?: {
      totalPrice?: number
      items?: Array<{
        id?: string
        externalCode?: string
        name: string
        quantity: number
        unitPrice: number
      }>
    }
  }

  if (!evt.code || !evt.orderId || !evt.merchantId) {
    return NextResponse.json(
      { error: "missing_fields: code, orderId, merchantId" },
      { status: 400 }
    )
  }

  const tenantId = await resolverTenantPorMerchantId(evt.merchantId)
  if (!tenantId) {
    // Webhook chegou pra merchant não cadastrado — ack sem ação
    return NextResponse.json({ ok: true, ignored: "merchant_not_mapped" })
  }

  switch (evt.code) {
    case "PLC": {
      // TODO: se evt.order não veio, chamar iFood Order API com IFOOD_CLIENT_ID/SECRET
      const itens = await mapearItensIFood(tenantId, evt.order?.items ?? [])
      const result = await registrarPedidoExterno({
        tenantId,
        canal: "IFOOD",
        externalId: evt.orderId,
        valorTotal: evt.order?.totalPrice ?? 0,
        itens,
        payload: evt,
      })
      return NextResponse.json({
        ok: true,
        duplicado: result.duplicado,
        reservas: result.reservas.length,
        rupturas: result.rupturas,
      })
    }

    case "CFM": {
      const r = await confirmarPedidoExterno(tenantId, "IFOOD", evt.orderId)
      return NextResponse.json({ ok: true, atualizadas: r.atualizadas })
    }

    case "CAN": {
      const r = await cancelarPedidoExterno(tenantId, "IFOOD", evt.orderId)
      return NextResponse.json({
        ok: true,
        liberadas: r.liberadas,
        consumidas: r.consumidas,
      })
    }

    default:
      return NextResponse.json({ ok: true, ignored: evt.code })
  }
}

async function resolverTenantPorMerchantId(
  merchantId: string
): Promise<string | null> {
  const integracoes = await db.integracaoCredencial.findMany({
    where: { canal: "IFOOD" },
  })
  for (const i of integracoes) {
    const extra = (i.extra ?? {}) as { merchantId?: string; merchantIds?: string[] }
    if (extra.merchantId === merchantId) return i.tenantId
    if (extra.merchantIds?.includes(merchantId)) return i.tenantId
    if (i.sellerId === merchantId) return i.tenantId
  }
  return null
}

async function mapearItensIFood(
  tenantId: string,
  items: Array<{
    id?: string
    externalCode?: string
    name: string
    quantity: number
    unitPrice: number
  }>
): Promise<ItemExterno[]> {
  const out: ItemExterno[] = []
  for (const it of items) {
    let produtoId: string | undefined
    if (it.externalCode) {
      const p = await db.produto.findFirst({
        where: { tenantId, sku: it.externalCode },
        select: { id: true },
      })
      produtoId = p?.id
    }
    out.push({
      produtoId,
      sku: it.externalCode,
      nomeExterno: it.name,
      quantidade: it.quantity,
      valorUnitario: it.unitPrice,
    })
  }
  return out
}
