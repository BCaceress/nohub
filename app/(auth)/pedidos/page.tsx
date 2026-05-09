"use client"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { ShoppingCart, Truck, X } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Badge,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Skeleton,
} from "@/components/ui/index"
import { PaywallGate } from "@/components/paywall/paywall-gate"
import { formatCurrency, formatDateTime } from "@/lib/utils"
import { toast } from "sonner"

const STATUS_CONFIG: Record<string, { label: string; variant: any }> = {
  PENDENTE: { label: "Pendente", variant: "warning" },
  CONFIRMADO: { label: "Confirmado", variant: "info" },
  EM_PREPARO: { label: "Em preparo", variant: "info" },
  PRONTO: { label: "Pronto", variant: "success" },
  ENTREGUE: { label: "Entregue", variant: "success" },
  CANCELADO: { label: "Cancelado", variant: "destructive" },
}

const CANAL_CONFIG: Record<string, { label: string; variant: any }> = {
  IFOOD: { label: "iFood", variant: "destructive" },
  MERCADO_LIVRE: { label: "Mercado Livre", variant: "warning" },
  AUTONOMO: { label: "Autônomo", variant: "secondary" },
}

const STATUS_DESPACHAVEL = new Set(["PENDENTE", "CONFIRMADO", "EM_PREPARO", "PRONTO"])
const STATUS_CANCELAVEL = new Set(["PENDENTE", "CONFIRMADO", "EM_PREPARO", "PRONTO"])

export default function PedidosPage() {
  const qc = useQueryClient()

  const { data, isLoading } = useQuery<{ data: any[] }>({
    queryKey: ["pedidos"],
    queryFn: () => fetch("/api/pedidos").then((r) => r.json()),
  })

  const despachar = useMutation({
    mutationFn: (id: string) =>
      fetch(`/api/pedidos/${id}/despachar`, { method: "POST" }).then((r) => r.json()),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error)
        return
      }
      toast.success(`Pedido despachado — ${res.consumidas} reserva(s) consumida(s)`)
      qc.invalidateQueries({ queryKey: ["pedidos"] })
      qc.invalidateQueries({ queryKey: ["estoque"] })
    },
  })

  const cancelar = useMutation({
    mutationFn: (id: string) =>
      fetch(`/api/pedidos/${id}/cancelar`, { method: "POST" }).then((r) => r.json()),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error)
        return
      }
      toast.success(`Pedido cancelado — ${res.liberadas} reserva(s) liberada(s)`)
      qc.invalidateQueries({ queryKey: ["pedidos"] })
      qc.invalidateQueries({ queryKey: ["estoque"] })
    },
  })

  return (
    <PaywallGate
      module="IFOOD"
      description="Integre com iFood e Mercado Livre para receber e gerenciar pedidos externos."
    >
      <div className="p-8 max-w-[1600px] mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Pedidos</h1>
          <p className="text-sm text-muted-foreground mt-0.5">iFood e Mercado Livre</p>
        </div>
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 rounded-lg" />
                ))}
              </div>
            ) : !data?.data?.length ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <ShoppingCart className="w-10 h-10 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">Nenhum pedido recebido ainda</p>
                <p className="text-xs text-muted-foreground/60">
                  Os pedidos do iFood e Mercado Livre aparecerão aqui
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>ID Externo</TableHead>
                    <TableHead>Canal</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Taxa</TableHead>
                    <TableHead className="text-right">Líquido</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.data.map((p: any) => {
                    const podeDespachar = STATUS_DESPACHAVEL.has(p.status)
                    const podeCancelar = STATUS_CANCELAVEL.has(p.status)
                    const carregando =
                      (despachar.isPending && despachar.variables === p.id) ||
                      (cancelar.isPending && cancelar.variables === p.id)
                    return (
                      <TableRow key={p.id}>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {p.externalId?.slice(0, 12)}...
                        </TableCell>
                        <TableCell>
                          <Badge variant={CANAL_CONFIG[p.canal]?.variant} className="text-xs">
                            {CANAL_CONFIG[p.canal]?.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={STATUS_CONFIG[p.status]?.variant} className="text-xs">
                            {STATUS_CONFIG[p.status]?.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatCurrency(Number(p.valorTotal))}
                        </TableCell>
                        <TableCell className="text-right text-destructive">
                          {p.taxaPlataforma ? formatCurrency(Number(p.taxaPlataforma)) : "—"}
                        </TableCell>
                        <TableCell className="text-right text-success">
                          {p.valorLiquido ? formatCurrency(Number(p.valorLiquido)) : "—"}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-xs">
                          {formatDateTime(p.createdAt)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 gap-1 text-xs"
                              disabled={!podeDespachar || carregando}
                              onClick={() => despachar.mutate(p.id)}
                              title={
                                podeDespachar
                                  ? "Consumir reservas e gerar SAÍDA"
                                  : `Status ${p.status} não despachável`
                              }
                            >
                              <Truck className="w-3 h-3" /> Despachar
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 gap-1 text-xs text-destructive hover:bg-destructive/10"
                              disabled={!podeCancelar || carregando}
                              onClick={() => {
                                if (!confirm("Cancelar pedido e liberar reservas?")) return
                                cancelar.mutate(p.id)
                              }}
                              title={
                                podeCancelar
                                  ? "Liberar reservas"
                                  : `Status ${p.status} não cancelável`
                              }
                            >
                              <X className="w-3 h-3" /> Cancelar
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </PaywallGate>
  )
}
