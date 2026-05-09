import { NextRequest, NextResponse } from "next/server"
import { stripe } from "@/lib/stripe"
import { db } from "@/lib/db"
import { Plan } from "@prisma/client"

export async function POST(request: NextRequest) {
  const body = await request.text()
  const signature = request.headers.get("stripe-signature")!

  let event: any

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    )
  } catch (err: any) {
    console.error("Webhook signature verification failed:", err.message)
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object
        const tenantId = session.metadata?.tenantId

        if (!tenantId) break

        const subscriptionId = session.subscription as string
        const customerId = session.customer as string

        // Buscar subscription para pegar period_end
        const subscription = await stripe.subscriptions.retrieve(subscriptionId)
        const invoice = await stripe.invoices.retrieve(
          subscription.latest_invoice as string
        )

        await db.tenant.update({
          where: { id: tenantId },
          data: {
            plan: getPlanFromPriceId(subscription.items.data[0].price.id),
            stripeCustomerId: customerId,
            stripeSubscriptionId: subscriptionId,
            stripePriceId: subscription.items.data[0].price.id,
            stripeCurrentPeriodEnd: new Date((invoice as any).period_end * 1000),
          },
        })
        break
      }

      case "invoice.payment_succeeded": {
        const invoice = event.data.object
        const subscriptionId = invoice.parent?.subscription_details?.subscription

        if (!subscriptionId) break

        const tenant = await db.tenant.findFirst({
          where: { stripeSubscriptionId: subscriptionId as string },
        })

        if (!tenant) break

        await db.tenant.update({
          where: { id: tenant.id },
          data: {
            stripeCurrentPeriodEnd: new Date(invoice.period_end * 1000),
          },
        })
        break
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object
        const tenant = await db.tenant.findFirst({
          where: { stripeSubscriptionId: subscription.id },
        })

        if (!tenant) break

        await db.tenant.update({
          where: { id: tenant.id },
          data: {
            plan: getPlanFromPriceId(subscription.items.data[0].price.id),
            stripePriceId: subscription.items.data[0].price.id,
          },
        })
        break
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object
        const tenant = await db.tenant.findFirst({
          where: { stripeSubscriptionId: subscription.id },
        })

        if (!tenant) break

        await db.tenant.update({
          where: { id: tenant.id },
          data: {
            plan: Plan.FREE,
            stripeSubscriptionId: null,
            stripePriceId: null,
            stripeCurrentPeriodEnd: null,
          },
        })
        break
      }
    }
  } catch (err) {
    console.error("Webhook processing error:", err)
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}

function getPlanFromPriceId(priceId: string): Plan {
  if (priceId === process.env.STRIPE_PRICE_ID_STARTER) return Plan.STARTER
  if (priceId === process.env.STRIPE_PRICE_ID_PRO) return Plan.PRO
  if (priceId === process.env.STRIPE_PRICE_ID_MULTI) return Plan.MULTI
  return Plan.FREE
}
