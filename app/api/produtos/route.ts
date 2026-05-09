import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { produtoSchema } from "@/lib/validations";
import { PLAN_LIMITS } from "@/lib/subscription";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const categoria = searchParams.get("categoria");
  const search = searchParams.get("search");
  const incluirInativos = searchParams.get("incluirInativos") === "true";

  const produtos = await db.produto.findMany({
    where: {
      tenantId: session.tenant.id,
      ...(!incluirInativos ? { ativo: true } : {}),
      ...(categoria ? { categoria } : {}),
      ...(search
        ? {
            OR: [
              { nome: { contains: search, mode: "insensitive" } },
              { sku: { contains: search, mode: "insensitive" } },
              { codigoBarras: { contains: search } },
            ],
          }
        : {}),
    },
    orderBy: { nome: "asc" },
  });

  return NextResponse.json({ data: produtos });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const limits = PLAN_LIMITS[session.tenant.plan];
  const totalProdutos = await db.produto.count({
    where: { tenantId: session.tenant.id, ativo: true },
  });

  if (totalProdutos >= limits.maxProdutos) {
    return NextResponse.json(
      {
        error: `Limite de produtos do plano atingido. Faça upgrade para continuar.`,
      },
      { status: 403 },
    );
  }

  const body = await request.json();
  const parsed = produtoSchema.safeParse(body);

  if (!parsed.success) {
    const erros = parsed.error.flatten();
    const mensagem =
      Object.values(erros.fieldErrors).flat()[0] ?? "Dados inválidos";
    return NextResponse.json({ error: mensagem }, { status: 422 });
  }

  const {
    quantidadeInicial,
    estoqueMinimo,
    estoqueMinimoMercado,
    estoqueMinimoCD,
    overridesEstoque,
    ...dadosProduto
  } = parsed.data;

  // Calcular margem automaticamente
  let margemLucro: number | undefined;
  if (dadosProduto.precoCusto && dadosProduto.precoVenda) {
    margemLucro =
      ((dadosProduto.precoVenda - dadosProduto.precoCusto) /
        dadosProduto.precoCusto) *
      100;
  }

  const produto = await db.produto.create({
    data: {
      ...dadosProduto,
      imagemUrl: dadosProduto.imagemUrl || null,
      margemLucro,
      estoqueMinimoMercado: estoqueMinimoMercado ?? null,
      estoqueMinimoCD: estoqueMinimoCD ?? null,
      tenantId: session.tenant.id,
    },
  });

  // Criar registros de estoque para todos os mercados do tenant.
  // Mínimo escolhido por tipo do local (MERCADO/CD) com fallback ao legacy estoqueMinimo.
  // Override por mercado tem precedência absoluta.
  const temAlgumEstoqueDefinido =
    quantidadeInicial !== undefined ||
    estoqueMinimo !== undefined ||
    estoqueMinimoMercado !== undefined ||
    estoqueMinimoCD !== undefined ||
    (overridesEstoque?.length ?? 0) > 0;

  if (temAlgumEstoqueDefinido) {
    const mercados = await db.mercado.findMany({
      where: { tenantId: session.tenant.id, ativo: true },
      select: { id: true, tipo: true },
    });
    if (mercados.length > 0) {
      const overridesMap = new Map(
        (overridesEstoque ?? []).map((o) => [o.mercadoId, o]),
      );
      await db.estoque.createMany({
        data: mercados.map((m) => {
          const ov = overridesMap.get(m.id);
          const minimoPadrao =
            m.tipo === "CD"
              ? estoqueMinimoCD ?? estoqueMinimo ?? 0
              : estoqueMinimoMercado ?? estoqueMinimo ?? 0;
          return {
            produtoId: produto.id,
            mercadoId: m.id,
            quantidade: ov?.quantidadeInicial ?? quantidadeInicial ?? 0,
            minimo: ov?.minimo ?? minimoPadrao,
          };
        }),
        skipDuplicates: true,
      });
    }
  }

  return NextResponse.json({ data: produto }, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id)
    return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });

  const produto = await db.produto.findFirst({
    where: { id, tenantId: session.tenant.id },
  });
  if (!produto)
    return NextResponse.json(
      { error: "Produto não encontrado" },
      { status: 404 },
    );

  const body = await request.json();
  const parsed = produtoSchema.safeParse(body);

  if (!parsed.success) {
    const mensagem =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Dados inválidos";
    return NextResponse.json({ error: mensagem }, { status: 422 });
  }

  const {
    quantidadeInicial: _qi,
    estoqueMinimo: _em,
    overridesEstoque: _ov,
    estoqueMinimoMercado,
    estoqueMinimoCD,
    ...dadosProduto
  } = parsed.data;

  let margemLucro: number | undefined;
  if (dadosProduto.precoCusto && dadosProduto.precoVenda) {
    margemLucro =
      ((dadosProduto.precoVenda - dadosProduto.precoCusto) /
        dadosProduto.precoCusto) *
      100;
  }

  const atualizado = await db.produto.update({
    where: { id },
    data: {
      ...dadosProduto,
      imagemUrl: dadosProduto.imagemUrl || null,
      margemLucro: margemLucro ?? null,
      estoqueMinimoMercado: estoqueMinimoMercado ?? null,
      estoqueMinimoCD: estoqueMinimoCD ?? null,
    },
  });

  return NextResponse.json({ data: atualizado });
}

export async function DELETE(request: NextRequest) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id)
    return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });

  const produto = await db.produto.findFirst({
    where: { id, tenantId: session.tenant.id },
  });
  if (!produto)
    return NextResponse.json(
      { error: "Produto não encontrado" },
      { status: 404 },
    );

  // Soft delete — apenas inativa o produto
  await db.produto.update({ where: { id }, data: { ativo: false } });

  return NextResponse.json({ message: "Produto desativado" });
}
