"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import {
  Table, TableHeader, TableBody, TableRow, TableHead, TableCell,
} from "@/components/ui"

export type Column<T> = {
  key: string
  header: React.ReactNode
  cell: (row: T) => React.ReactNode
  className?: string
  hideMobile?: boolean
}

interface ResponsiveTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T, idx: number) => string
  emptyState?: React.ReactNode
  onRowClick?: (row: T) => void
  className?: string
  /** Renderiza cards customizados em mobile. Se omitido, monta auto da columns. */
  mobileCard?: (row: T) => React.ReactNode
}

/**
 * Em ≥sm: tabela tradicional. Em <sm: cards empilhados (label/valor) — leitura mais fácil em PDV mobile.
 */
export function ResponsiveTable<T>({
  columns,
  rows,
  rowKey,
  emptyState,
  onRowClick,
  className,
  mobileCard,
}: ResponsiveTableProps<T>) {
  if (rows.length === 0 && emptyState) {
    return <div className="py-10 text-center">{emptyState}</div>
  }

  return (
    <div className={className}>
      {/* Mobile: cards */}
      <div className="grid grid-cols-1 gap-2 sm:hidden">
        {rows.map((row, idx) => (
          <div
            key={rowKey(row, idx)}
            role={onRowClick ? "button" : undefined}
            tabIndex={onRowClick ? 0 : undefined}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            onKeyDown={onRowClick ? (e) => {
              if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onRowClick(row) }
            } : undefined}
            className={cn(
              "rounded-lg border border-border bg-card p-3 shadow-sm",
              onRowClick && "cursor-pointer hover:bg-muted/40 active:scale-[0.99] transition-all",
            )}
          >
            {mobileCard ? mobileCard(row) : (
              <dl className="space-y-1.5">
                {columns.filter(c => !c.hideMobile).map(c => (
                  <div key={c.key} className="flex items-start justify-between gap-3 text-sm">
                    <dt className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                      {c.header}
                    </dt>
                    <dd className="text-foreground text-right">{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        ))}
      </div>

      {/* Desktop: tabela */}
      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map(c => (
                <TableHead key={c.key} className={c.className}>{c.header}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, idx) => (
              <TableRow
                key={rowKey(row, idx)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={onRowClick ? "cursor-pointer" : undefined}
              >
                {columns.map(c => (
                  <TableCell key={c.key} className={c.className}>{c.cell(row)}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
