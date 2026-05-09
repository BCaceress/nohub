"use client"

import { useSession } from "next-auth/react"
import { hasAccess, isTrialActive, daysLeftInTrial, getPlanLimits } from "@/lib/subscription"
import { ModuleType } from "@prisma/client"

export function useTenant() {
  const { data: session, status } = useSession()

  const tenant = session?.tenant
  const role = session?.role

  const canAccess = tenant ? hasAccess(tenant) : false
  const onTrial = tenant ? isTrialActive(tenant) : false
  const trialDays = tenant ? daysLeftInTrial(tenant) : 0
  const limits = tenant ? getPlanLimits(tenant.plan) : null

  function hasModule(module: ModuleType): boolean {
    if (!tenant) return false
    return tenant.modules.includes(module)
  }

  function isOwner(): boolean {
    return role === "OWNER"
  }

  function isAdmin(): boolean {
    return role === "OWNER" || role === "ADMIN"
  }

  return {
    tenant,
    role,
    status,
    canAccess,
    onTrial,
    trialDays,
    limits,
    hasModule,
    isOwner,
    isAdmin,
  }
}
