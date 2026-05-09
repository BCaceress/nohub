"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

interface AlertDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void | Promise<void>
  title: string
  description?: string
  confirmText?: string
  cancelText?: string
  variant?: "destructive" | "default"
  loading?: boolean
}

/**
 * Modal de confirmação para ações destrutivas/críticas.
 * - role="alertdialog" + autoFocus em Cancel (evita confirmação acidental).
 * - Fecha em Escape, mas NÃO em click fora (proteção extra).
 */
export function AlertDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = "Confirmar",
  cancelText = "Cancelar",
  variant = "destructive",
  loading = false,
}: AlertDialogProps) {
  const titleId = React.useId()
  const descId = React.useId()
  const cancelRef = React.useRef<HTMLButtonElement>(null)

  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !loading) onClose() }
    window.addEventListener("keydown", onKey)
    cancelRef.current?.focus()
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose, loading])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={cn(
          "relative z-10 w-full max-w-md bg-card border border-border rounded-xl shadow-2xl p-6",
        )}
      >
        <h2 id={titleId} className="text-lg font-semibold text-foreground mb-2">{title}</h2>
        {description && (
          <p id={descId} className="text-sm text-muted-foreground mb-6">{description}</p>
        )}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button
            ref={cancelRef}
            variant="outline"
            size="touch"
            onClick={onClose}
            disabled={loading}
          >
            {cancelText}
          </Button>
          <Button
            variant={variant === "destructive" ? "destructive" : "default"}
            size="touch"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? "Processando..." : confirmText}
          </Button>
        </div>
      </div>
    </div>
  )
}
