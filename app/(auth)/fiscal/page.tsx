"use client"
import { useQuery } from "@tanstack/react-query"
import { Receipt, Plus } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge, Table, TableHeader, TableBody, TableRow, TableHead, TableCell, Skeleton } from "@/components/ui/index"
import { PaywallGate } from "@/components/paywall/paywall-gate"
import { formatCurrency, formatDateTime } from "@/lib/utils"

const STATUS: Record<string, any> = {
  RASCUNHO: "secondary", ENVIADA: "info", AUTORIZADA: "success", CANCELADA: "destructive", REJEITADA: "destructive"
}

export default function FiscalPage() {
  const { data, isLoading } = useQuery<{ data: any[] }>({
    queryKey: ["notas-fiscais"],
    queryFn: () => fetch("/api/notas-fiscais").then(r => r.json()),
  })

  return (
    <PaywallGate module="FISCAL">
      <div className="p-8 max-w-[1600px] mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Fiscal / NF-e</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Emissão de NF-e e NFC-e via Focus NF-e</p>
          </div>
          <Button className="gap-2 shadow-lg shadow-primary/20"><Plus className="w-4 h-4" />Emitir Nota</Button>
        </div>
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-6 space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-12 rounded-lg" />)}</div>
            ) : !data?.data?.length ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <Receipt className="w-10 h-10 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">Nenhuma nota fiscal emitida</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Tipo</TableHead><TableHead>Número</TableHead><TableHead>Chave</TableHead>
                    <TableHead>Status</TableHead><TableHead className="text-right">Valor</TableHead><TableHead>Emitida</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.data.map((n: any) => (
                    <TableRow key={n.id}>
                      <TableCell><Badge variant="outline" className="text-xs font-mono">{n.tipo}</Badge></TableCell>
                      <TableCell className="font-mono text-sm">{n.numero || "—"}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{n.chave ? n.chave.slice(0,20)+"..." : "—"}</TableCell>
                      <TableCell><Badge variant={STATUS[n.status]} className="text-xs">{n.status}</Badge></TableCell>
                      <TableCell className="text-right font-semibold">{n.valor ? formatCurrency(Number(n.valor)) : "—"}</TableCell>
                      <TableCell className="text-muted-foreground text-xs">{n.emitidaEm ? formatDateTime(n.emitidaEm) : "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </PaywallGate>
  )
}
