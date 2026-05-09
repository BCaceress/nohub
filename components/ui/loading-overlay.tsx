"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

interface LoadingOverlayProps {
  active: boolean
  label?: string
  delay?: number
  className?: string
}

/**
 * Overlay semi-opaco com spinner. Aparece após `delay` ms (default 500)
 * pra evitar flash em mutações rápidas. Bloqueia interação enquanto ativo.
 */
export function LoadingOverlay({
  active,
  label = "Processando...",
  delay = 500,
  className,
}: LoadingOverlayProps) {
  const [show, setShow] = React.useState(false)

  React.useEffect(() => {
    if (!active) {
      setShow(false)
      return
    }
    const t = setTimeout(() => setShow(true), delay)
    return () => clearTimeout(t)
  }, [active, delay])

  if (!show) return null

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={cn(
        "fixed inset-0 z-[60] flex items-center justify-center bg-background/70 backdrop-blur-sm",
        className,
      )}
    >
      <div className="flex flex-col items-center gap-3 bg-card border border-border rounded-xl px-6 py-5 shadow-2xl">
        <Spinner />
        <p className="text-sm text-foreground">{label}</p>
      </div>
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={cn("animate-spin h-6 w-6 text-primary", className)}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
      />
    </svg>
  )
}
