import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { categoriaSchema } from "@/lib/validations";

export async function GET() {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  // Busca todas as categorias com suas subcategorias aninhadas
  const categorias = await db.categoria.findMany({
    where: { tenantId: session.tenant.id, parentId: null }, // apenas raízes
    include: {
      subcategorias: {
        orderBy: { nome: "asc" },
      },
    },
    orderBy: { nome: "asc" },
  });

  return NextResponse.json({ data: categorias });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const body = await request.json();
  const parsed = categoriaSchema.safeParse(body);

  if (!parsed.success) {
    const mensagem =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Dados inválidos";
    return NextResponse.json({ error: mensagem }, { status: 422 });
  }

  // Se tiver parentId, verifica se o pai pertence ao tenant e não é subcategoria
  if (parsed.data.parentId) {
    const pai = await db.categoria.findFirst({
      where: { id: parsed.data.parentId, tenantId: session.tenant.id },
    });
    if (!pai)
      return NextResponse.json(
        { error: "Categoria pai não encontrada" },
        { status: 404 },
      );
    if (pai.parentId)
      return NextResponse.json(
        { error: "Não é possível criar subcategoria de uma subcategoria" },
        { status: 422 },
      );
  }

  const categoria = await db.categoria.create({
    data: {
      nome: parsed.data.nome,
      cor: parsed.data.cor,
      icone: parsed.data.icone,
      ativo: parsed.data.ativo,
      parentId: parsed.data.parentId ?? null,
      tenantId: session.tenant.id,
    },
    include: { subcategorias: true },
  });

  return NextResponse.json({ data: categoria }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id)
    return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });

  const body = await request.json();
  const parsed = categoriaSchema.partial().safeParse(body);

  if (!parsed.success) {
    const mensagem =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Dados inválidos";
    return NextResponse.json({ error: mensagem }, { status: 422 });
  }

  const categoria = await db.categoria.findFirst({
    where: { id, tenantId: session.tenant.id },
  });
  if (!categoria)
    return NextResponse.json(
      { error: "Categoria não encontrada" },
      { status: 404 },
    );

  const atualizada = await db.categoria.update({
    where: { id },
    data: parsed.data,
    include: { subcategorias: true },
  });

  return NextResponse.json({ data: atualizada });
}

export async function DELETE(request: NextRequest) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id)
    return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });

  const categoria = await db.categoria.findFirst({
    where: { id, tenantId: session.tenant.id },
    include: { subcategorias: true },
  });
  if (!categoria)
    return NextResponse.json(
      { error: "Categoria não encontrada" },
      { status: 404 },
    );

  if (categoria.subcategorias.length > 0) {
    return NextResponse.json(
      { error: "Exclua as subcategorias antes de excluir a categoria pai" },
      { status: 409 },
    );
  }

  await db.categoria.delete({ where: { id } });

  return NextResponse.json({ message: "Categoria excluída" });
}
