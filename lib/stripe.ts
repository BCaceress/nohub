import Stripe from "stripe"

// Lazy init — evita crash no build sem a env var
let _stripe: Stripe | null = null

function getStripe(): Stripe {
  if (!_stripe) {
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new Error("STRIPE_SECRET_KEY não configurada")
    }
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: "2026-02-25.clover" as any,
    })
  }
  return _stripe
}

export const stripe = new Proxy({} as Stripe, {
  get(_, prop) {
    return getStripe()[prop as keyof Stripe]
  },
})

// ─── Planos e preços ───────────────────────────────────────────────

export const STRIPE_PRICES = {
  STARTER: process.env.STRIPE_PRICE_ID_STARTER!,
  PRO: process.env.STRIPE_PRICE_ID_PRO!,
  MULTI: process.env.STRIPE_PRICE_ID_MULTI!,
}

// ─── Checkout ─────────────────────────────────────────────────────

export async function createCheckoutSession({
  tenantId,
  stripeCustomerId,
  priceId,
  returnUrl,
}: {
  tenantId: string
  stripeCustomerId?: string | null
  priceId: string
  returnUrl: string
}) {
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    payment_method_types: ["card"],
    customer: stripeCustomerId || undefined,
    line_items: [{ price: priceId, quantity: 1 }],
    // SEM trial_period_days — upgrade imediato
    success_url: `${returnUrl}/settings/billing?success=true`,
    cancel_url: `${returnUrl}/settings/billing?canceled=true`,
    metadata: { tenantId },
  })

  return session
}

// ─── Customer Portal ──────────────────────────────────────────────

export async function createCustomerPortalSession({
  stripeCustomerId,
  returnUrl,
}: {
  stripeCustomerId: string
  returnUrl: string
}) {
  const session = await stripe.billingPortal.sessions.create({
    customer: stripeCustomerId,
    return_url: `${returnUrl}/settings/billing`,
  })

  return session
}
