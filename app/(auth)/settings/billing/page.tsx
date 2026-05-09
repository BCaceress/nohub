"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check, Zap, CreditCard, Calendar } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/index"
import { useTenant } from "@/hooks/use-tenant"
import { getPlanLabel, isTrialActive, daysLeftInTrial } from "@/lib/subscription"
import { Plan } from "@prisma/client"
import { toast } from "sonner"
import { formatDate } from "@/lib/utils"

const plans = [
  { plan: Plan.STARTER, name: "Starter", price: "99", priceEnv: "STARTER", description: "Para quem está começando",
    features: ["1 mercado autônomo", "Até 500 produtos", "Controle de estoque", "Dashboard em tempo real", "Financeiro básico"] },
  { plan: Plan.PRO, name: "Pro", price: "199", priceEnv: "PRO", description: "Para operações em crescimento",
    features: ["Até 5 mercados autônomos", "Até 5.000 produtos", "Tudo do Starter", "Integração iFood", "Integração Mercado Livre", "Emissão NF-e / NFC-e", "Módulo de compras"], highlight: true },
  { plan: Plan.MULTI, name: "Multi", price: "399", priceEnv: "MULTI", description: "Para grandes operações",
    features: ["Mercados ilimitados", "Produtos ilimitados", "Tudo do Pro", "Multi-ponto consolidado", "Relatórios avançados", "Suporte prioritário"] },
]

export default function BillingPage() {
  const { tenant } = useTenant()
  const [loading, setLoading] = useState<string | null>(null)

  const onTrial = tenant ? isTrialActive(tenant as any) : false
  const trialDays = tenant ? daysLeftInTrial(tenant as any) : 0

  async function handleUpgrade(priceEnv: string) {
    setLoading(priceEnv)
    try {
      const res = await fetch("/api/stripe/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ priceEnv }) })
      const { data } = await res.json()
      if (data?.url) window.location.href = data.url
    } catch { toast.error("Erro ao iniciar checkout") }
    finally { setLoading(null) }
  }

  async function handlePortal() {
    const res = await fetch("/api/stripe/portal", { method: "POST" })
    const { data } = await res.json()
    if (data?.url) window.location.href = data.url
  }

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Planos e Cobrança</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Gerencie sua assinatura NoHub</p>
      </div>

      {/* Status atual */}
      <Card className={onTrial ? "border-primary/30 bg-primary/5" : ""}>
        <CardContent className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10">
              <CreditCard className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="font-semibold text-foreground">
                Plano atual: <span className="text-primary">{tenant ? getPlanLabel(tenant.plan as Plan) : "—"}</span>
              </p>
              {onTrial && <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-0.5">
                <Calendar className="w-3.5 h-3.5" />Trial expira em {trialDays} dia{trialDays !== 1 ? "s" : ""}
              </p>}
              {tenant?.stripeCurrentPeriodEnd && (
                <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-0.5">
                  <Calendar className="w-3.5 h-3.5" />Próxima cobrança: {formatDate(tenant.stripeCurrentPeriodEnd)}
                </p>
              )}
            </div>
          </div>
          {(tenant?.plan === Plan.STARTER || tenant?.plan === Plan.PRO || tenant?.plan === Plan.MULTI) && (
            <Button variant="outline" size="sm" onClick={handlePortal}>Gerenciar assinatura</Button>
          )}
        </CardContent>
      </Card>

      {/* Planos */}
      <div className="grid md:grid-cols-3 gap-5">
        {plans.map(p => {
          const isCurrent = tenant?.plan === p.plan
          const isLoading = loading === p.priceEnv
          return (
            <div key={p.plan} className={`relative rounded-xl border flex flex-col p-6 transition-all ${p.highlight ? "border-primary/50 bg-primary/5 ring-1 ring-primary/20" : "border-border bg-card"} ${isCurrent ? "ring-2 ring-success/40" : ""}`}>
              {p.highlight && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="bg-primary text-white text-xs font-semibold px-3 py-1 rounded-full flex items-center gap-1">
                    <Zap className="w-3 h-3" />Mais popular
                  </span>
                </div>
              )}
              {isCurrent && (
                <div className="absolute -top-3 right-4">
                  <Badge variant="success" className="text-xs">Seu plano</Badge>
                </div>
              )}
              <div className="mb-5">
                <h3 className="font-bold text-lg text-foreground">{p.name}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">{p.description}</p>
                <div className="flex items-baseline gap-1 mt-3">
                  <span className="text-sm text-muted-foreground">R$</span>
                  <span className="text-3xl font-extrabold text-foreground">{p.price}</span>
                  <span className="text-sm text-muted-foreground">/mês</span>
                </div>
              </div>
              <ul className="space-y-2.5 flex-1 mb-5">
                {p.features.map(f => (
                  <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Check className="w-4 h-4 text-success shrink-0 mt-0.5" />{f}
                  </li>
                ))}
              </ul>
              <Button
                onClick={() => !isCurrent && handleUpgrade(p.priceEnv)}
                disabled={isCurrent || !!isLoading}
                variant={p.highlight ? "default" : "outline"}
                className={p.highlight ? "shadow-lg shadow-primary/20" : ""}
              >
                {isLoading ? "Aguarde..." : isCurrent ? "Plano atual" : "Assinar agora"}
              </Button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
