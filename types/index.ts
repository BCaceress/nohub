import { ModuleType, Plan, TenantUserRole } from "@prisma/client"
import { DefaultSession } from "next-auth"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
    } & DefaultSession["user"]
    tenant: {
      id: string
      nome: string
      plan: Plan
      trialEndsAt: Date | null
      stripeCurrentPeriodEnd: Date | null
      lifetimeAccess: boolean
      modules: ModuleType[]
    }
    role: TenantUserRole
  }
}

// ─── API Response types ────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  data?: T
  error?: string
  message?: string
}

// ─── Dashboard types ───────────────────────────────────────────────

export interface DashboardMetrics {
  totalVendasHoje: number
  totalVendasMes: number
  mercadosAtivos: number
  alertasReposicao: number
  pedidosPendentes: number
  receitaMes: number
}

export interface AlertaReposicao {
  produtoId: string
  produtoNome: string
  mercadoId: string
  mercadoNome: string
  quantidadeAtual: number
  minimoConfigurado: number
}

export interface TopProduto {
  produtoId: string
  produtoNome: string
  quantidadeVendida: number
  receita: number
}
