import { NextRequest, NextResponse } from "next/server"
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
 * Webhook Mercado Livre.
 * Notification real ML: { resource: "/orders/123", topic: "orders_v2", user_id, application_id }
 * Pra detalhes precisa GET /orders/{id} com access_token de IntegracaoCredencial.
 *
 * Payload esperado (formato simplificado para Fase 2 — produção: enriquecer
 * via API ML antes de orquestrar):
 * {
 *   topic: "orders_v2" | "orders_v1",
 *   resource: string,
 *   user_id: number,                    // sellerId
 *   order?: {                           // opcional — produção busca via API
 *     id: string,
 *     status: "confirmed" | "paid" | "cancelled" | "delivered",
 *     total_amount: number,
 *     order_items: Array<{
 *       item: { id?: string, seller_sku?: string, title: string },
 *       quantity: number,
 *       unit_price: number,
 *     }>
 *   }
 * }
 */
export async function POST(request: NextRequest) {
  const payload = (await request.json().catch(() => null)) as {
    topic?: string
    resource?: string
    user_id?: number | string
    order?: {
      id: string
      status: string
      total_amount: number
      order_items: Array<{
        item: { id?: string; seller_sku?: string; title: string }
        quantity: number
        unit_price: number
      }>
    }
  } | null

  if (!payload || !payload.user_id) {
    return NextResponse.json({ error: "missing_fields: user_id" }, { status: 400 })
  }

  const tenantId = await resolverTenantPorSellerId(String(payload.user_id))
  if (!tenantId) {
    return NextResponse.json({ ok: true, ignored: "seller_not_mapped" })
  }

  // Sem detalhes embutidos, ack pro ML — em produção dispara fetch
  // GET https://api.mercadolibre.com{resource} com access_token e re-processa.
  if (!payload.order) {
    // TODO: chamar ML Orders API e re-entrar no fluxo abaixo
    return NextResponse.json({ ok: true, deferred: "fetch_order_details" })
  }

  const order = payload.order
  const externalId = order.id

  const statusMl = order.status.toLowerCase()

  switch (statusMl) {
    case "confirmed":
    case "paid": {
      // Idempotente: registrar pedido (se primeiro toque) + confirmar
      const itens = await mapearItensML(tenantId, order.order_items)
      const reg = await registrarPedidoExterno({
        tenantId,
        canal: "MERCADO_LIVRE",
        externalId,
        valorTotal: order.total_amount,
        itens,
        payload,
      })
      const conf = await confirmarPedidoExterno(
        tenantId,
        "MERCADO_LIVRE",
        externalId
      )
      return NextResponse.json({
        ok: true,
        duplicado: reg.duplicado,
        reservas: reg.reservas.length,
        rupturas: reg.rupturas,
        confirmadas: conf.atualizadas,
      })
    }

    case "cancelled": {
      const r = await cancelarPedidoExterno(tenantId, "MERCADO_LIVRE", externalId)
      return NextResponse.json({
        ok: true,
        liberadas: r.liberadas,
        consumidas: r.consumidas,
      })
    }

    default:
      return NextResponse.json({ ok: true, ignored: statusMl })
  }
}

async function resolverTenantPorSellerId(
  sellerId: string
): Promise<string | null> {
  const cred = await db.integracaoCredencial.findFirst({
    where: { canal: "MERCADO_LIVRE", sellerId },
  })
  return cred?.tenantId ?? null
}

async function mapearItensML(
  tenantId: string,
  items: Array<{
    item: { id?: string; seller_sku?: string; title: string }
    quantity: number
    unit_price: number
  }>
): Promise<ItemExterno[]> {
  const out: ItemExterno[] = []
  for (const it of items) {
    let produtoId: string | undefined
    if (it.item.seller_sku) {
      const p = await db.produto.findFirst({
        where: { tenantId, sku: it.item.seller_sku },
        select: { id: true },
      })
      produtoId = p?.id
    }
    out.push({
      produtoId,
      sku: it.item.seller_sku,
      nomeExterno: it.item.title,
      quantidade: it.quantity,
      valorUnitario: it.unit_price,
    })
  }
  return out
}
