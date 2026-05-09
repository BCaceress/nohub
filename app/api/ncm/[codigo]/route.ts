import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import ibpt from "@/lib/ibpt-tabela.json";

interface NcmEntry {
  descricao: string;
  aliquotaFederal: number;
  aliquotaEstadual: number;
  cest?: string;
  cfopVenda: string;
}

const tabela = (ibpt as { ncms: Record<string, NcmEntry> }).ncms;

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ codigo: string }> },
) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { codigo } = await ctx.params;
  const limpo = codigo.replace(/\D/g, "");
  if (limpo.length !== 8) {
    return NextResponse.json(
      { error: "NCM deve ter 8 dígitos" },
      { status: 400 },
    );
  }

  const entry = tabela[limpo];
  if (!entry) {
    return NextResponse.json(
      { ncm: limpo, encontrado: false },
      {
        status: 200,
        headers: { "Cache-Control": "public, max-age=86400" },
      },
    );
  }

  return NextResponse.json(
    { ncm: limpo, encontrado: true, ...entry },
    {
      status: 200,
      headers: { "Cache-Control": "public, max-age=86400" },
    },
  );
}
