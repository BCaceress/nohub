import { Plan } from "@prisma/client";

interface TenantInfo {
  plan: Plan;
  trialEndsAt?: Date | null;
  stripeCurrentPeriodEnd?: Date | null;
  lifetimeAccess?: boolean | null;
}

export function isTrialActive(tenant: TenantInfo): boolean {
  return (
    tenant.plan === Plan.TRIAL &&
    !!tenant.trialEndsAt &&
    tenant.trialEndsAt > new Date()
  );
}

export function isSubscribed(tenant: TenantInfo): boolean {
  return (
    (tenant.plan === Plan.STARTER ||
      tenant.plan === Plan.PRO ||
      tenant.plan === Plan.MULTI) &&
    !!tenant.stripeCurrentPeriodEnd &&
    tenant.stripeCurrentPeriodEnd > new Date()
  );
}

export function hasAccess(tenant: TenantInfo): boolean {
  return (
    !!tenant.lifetimeAccess || isTrialActive(tenant) || isSubscribed(tenant)
  );
}

export function daysLeftInTrial(tenant: TenantInfo): number {
  if (!tenant.trialEndsAt) return 0;
  const diff = new Date(tenant.trialEndsAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export const PLAN_LIMITS = {
  [Plan.FREE]: {
    maxMercados: 0,
    maxProdutos: 0,
    modules: [] as string[],
  },
  [Plan.TRIAL]: {
    maxMercados: 2,
    maxProdutos: 100,
    modules: ["IFOOD", "MERCADO_LIVRE", "FISCAL", "COMPRAS"],
  },
  [Plan.STARTER]: {
    maxMercados: 1,
    maxProdutos: 500,
    modules: [] as string[],
  },
  [Plan.PRO]: {
    maxMercados: 5,
    maxProdutos: 5000,
    modules: ["IFOOD", "MERCADO_LIVRE", "FISCAL", "COMPRAS"],
  },
  [Plan.MULTI]: {
    maxMercados: 999,
    maxProdutos: 999999,
    modules: ["IFOOD", "MERCADO_LIVRE", "FISCAL", "COMPRAS"],
  },
} as const;

export function getPlanLimits(plan: Plan) {
  return PLAN_LIMITS[plan];
}

export function getPlanLabel(plan: Plan): string {
  const labels: Record<Plan, string> = {
    FREE: "Gratuito",
    TRIAL: "Trial",
    STARTER: "Starter",
    PRO: "Pro",
    MULTI: "Multi",
  };
  return labels[plan];
}

export function getPlanPrice(plan: Plan): string {
  const prices: Record<Plan, string> = {
    FREE: "Grátis",
    TRIAL: "14 dias grátis",
    STARTER: "R$ 99/mês",
    PRO: "R$ 199/mês",
    MULTI: "R$ 399/mês",
  };
  return prices[plan];
}
