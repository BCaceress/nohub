"use client"

import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { TrendingDown, AlertTriangle, CheckCircle, Pause, FileBarChart } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import {
  Badge,
  Skeleton,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Input,
  Label,
} from "@/components/ui/index"

type Status = "OK" | "ATENCAO" | "RUPTURA_IMINENTE" | "SEM_CONSUMO"

type Linha = {
  produtoId: string
  produtoNome: string
  produtoUnidade: string
  mercadoId: string
  mercadoNome: string
  mercadoTipo: "MERCADO" | "CD"
  saldoFisico: number
  saldoDisponivel: number
  consumoMedioDiario: number
  diasCobertura: number | null
  status: Status
}

type Resp = {
  data: Linha[]
  sumario: { rupturaIminente: number; atencao: number; ok: number; semConsumo: number }
}

const STATUS_CONFIG: Record<Status, { label: string; variant: any; icon: any }> = {
  RUPTURA_IMINENTE: { label: "Ruptura iminente", variant: "destructive", icon: TrendingDown },
  ATENCAO: { label: "Atenção", variant: "warning", icon: AlertTriangle },
  OK: { label: "OK", variant: "success", icon: CheckCircle },
  SEM_CONSUMO: { label: "Sem consumo", variant: "secondary", icon: Pause },
}

function api(path: string) {
  return fetch(path).then((r) => r.json())
}

export default function CoberturaPage() {
  const [dias, setDias] = useState(30)
  const [filtroStatus, setFiltroStatus] = useState<Status | "TODOS">("TODOS")

  const { data, isLoading } = useQuery<Resp>({
    queryKey: ["cobertura", dias],
    queryFn: () => api(`/api/dashboard/cobertura?dias=${dias}`),
  })

  const linhas =
    filtroStatus === "TODOS"
      ? data?.data ?? []
      : (data?.data ?? []).filter((l) => l.status === filtroStatus)

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-6">
      <div className="flex items-end justify-between gap-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Cobertura de estoque</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Quantos dias o saldo atual cobre baseado em consumo médio
          </p>
        </div>
        <div className="flex items-end gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Período (dias de histórico)</Label>
            <Input
              type="number"
              min={1}
              max={365}
              className="w-24"
              value={dias}
              onChange={(e) => setDias(Number(e.target.value) || 30)}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(["RUPTURA_IMINENTE", "ATENCAO", "OK", "SEM_CONSUMO"] as Status[]).map((s) => {
          const cfg = STATUS_CONFIG[s]
          const Icon = cfg.icon
          const valor =
            s === "RUPTURA_IMINENTE"
              ? data?.sumario.rupturaIminente
              : s === "ATENCAO"
              ? data?.sumario.atencao
              : s === "OK"
              ? data?.sumario.ok
              : data?.sumario.semConsumo
          const ativo = filtroStatus === s
          return (
            <button
              key={s}
              onClick={() => setFiltroStatus(ativo ? "TODOS" : s)}
              className={`text-left transition-all ${ativo ? "ring-2 ring-primary" : ""}`}
            >
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <Icon className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">{cfg.label}</p>
                      <p className="text-2xl font-bold font-mono">{valor ?? "—"}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </button>
          )
        })}
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-10 rounded-lg" />
              ))}
            </div>
          ) : linhas.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <FileBarChart className="w-10 h-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">Sem dados de cobertura</p>
              <p className="text-xs text-muted-foreground/60">
                Cadastre produtos com estoque e registre vendas pra ver cobertura
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Produto</TableHead>
                  <TableHead>Local</TableHead>
                  <TableHead className="text-right">Disponível</TableHead>
                  <TableHead className="text-right">Consumo/dia</TableHead>
                  <TableHead className="text-right">Cobertura</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map((l) => {
                  const cfg = STATUS_CONFIG[l.status]
                  return (
                    <TableRow key={`${l.produtoId}|${l.mercadoId}`}>
                      <TableCell>
                        <div className="font-medium">{l.produtoNome}</div>
                        <div className="text-xs text-muted-foreground">{l.produtoUnidade}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="text-sm">{l.mercadoNome}</span>
                          <Badge variant="outline" className="text-[10px]">
                            {l.mercadoTipo}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        {l.saldoDisponivel.toFixed(3).replace(/\.?0+$/, "")}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm text-muted-foreground">
                        {l.consumoMedioDiario.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {l.diasCobertura == null ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <span className="font-semibold">
                            {l.diasCobertura.toFixed(1)} d
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={cfg.variant} className="text-xs">
                          {cfg.label}
                        </Badge>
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
  )
}
