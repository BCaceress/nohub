"use client"

import { useRouter } from "next/navigation"
import { Lock } from "lucide-react"
import { useTenant } from "@/hooks/use-tenant"
import { ModuleType } from "@prisma/client"

interface PaywallGateProps {
  children: React.ReactNode
  module?: ModuleType
  feature?: string
  description?: string
}

export function PaywallGate({ children, module, feature, description }: PaywallGateProps) {
  const router = useRouter()
  const { canAccess, hasModule } = useTenant()

  // Sem acesso geral (trial expirado, sem plano)
  if (!canAccess) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-6 p-8">
        <div className="flex items-center justify-center w-16 h-16 rounded-full bg-muted">
          <Lock className="w-8 h-8 text-muted-foreground" />
        </div>
        <div className="text-center max-w-sm">
          <h3 className="text-lg font-semibold text-foreground mb-2">
            Seu período de trial expirou
          </h3>
          <p className="text-sm text-muted-foreground mb-6">
            Escolha um plano para continuar usando o NoHub e não perder suas configurações.
          </p>
          <button
            onClick={() => router.push("/settings/billing")}
            className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Ver planos
          </button>
        </div>
      </div>
    )
  }

  // Sem módulo habilitado
  if (module && !hasModule(module)) {
    const moduleLabels: Record<ModuleType, string> = {
      IFOOD: "iFood",
      MERCADO_LIVRE: "Mercado Livre",
      FISCAL: "Fiscal / NF-e",
      COMPRAS: "Compras",
    }

    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-6 p-8">
        <div className="flex items-center justify-center w-16 h-16 rounded-full bg-muted">
          <Lock className="w-8 h-8 text-muted-foreground" />
        </div>
        <div className="text-center max-w-sm">
          <h3 className="text-lg font-semibold text-foreground mb-2">
            Módulo {moduleLabels[module]} não disponível
          </h3>
          <p className="text-sm text-muted-foreground mb-6">
            {description || `Faça upgrade do seu plano para acessar o módulo ${moduleLabels[module]}.`}
          </p>
          <button
            onClick={() => router.push("/settings/billing")}
            className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Fazer upgrade
          </button>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
