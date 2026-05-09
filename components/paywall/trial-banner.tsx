"use client"
import { useRouter } from "next/navigation"
import { Clock, X, Zap } from "lucide-react"
import { useState } from "react"
import { useTenant } from "@/hooks/use-tenant"

export function TrialBanner() {
  const router = useRouter()
  const { onTrial, trialDays } = useTenant()
  const [dismissed, setDismissed] = useState(false)

  if (!onTrial || dismissed) return null

  const isUrgent = trialDays <= 3

  return (
    <div className={`flex items-center justify-between gap-4 px-5 py-2.5 text-sm border-b ${
      isUrgent
        ? "bg-destructive/10 border-destructive/20 text-destructive"
        : "bg-primary/10 border-primary/20 text-primary"
    }`}>
      <div className="flex items-center gap-2">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span className="text-xs">
          {trialDays === 0 ? "Trial expira hoje! " : `Trial expira em ${trialDays} dia${trialDays !== 1 ? "s" : ""}. `}
          <button onClick={() => router.push("/settings/billing")} className="font-semibold underline underline-offset-2 hover:opacity-80 inline-flex items-center gap-1">
            <Zap className="w-3 h-3" />Fazer upgrade
          </button>
        </span>
      </div>
      <button onClick={() => setDismissed(true)} className="shrink-0 opacity-50 hover:opacity-100 transition-opacity">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
