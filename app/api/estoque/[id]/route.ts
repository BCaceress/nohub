import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { z } from "zod";

const patchSchema = z.object({
  minimo: z.number().min(0).optional(),
  quantidadeIdeal: z.number().min(0).optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { id } = await params;

  const estoque = await db.estoque.findFirst({
    where: { id, mercado: { tenantId: session.tenant.id } },
  });
  if (!estoque)
    return NextResponse.json(
      { error: "Estoque não encontrado" },
      { status: 404 },
    );

  const body = await request.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    const mensagem =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Dados inválidos";
    return NextResponse.json({ error: mensagem }, { status: 422 });
  }

  const atualizado = await db.estoque.update({
    where: { id },
    data: parsed.data,
  });

  return NextResponse.json({ data: atualizado });
}
