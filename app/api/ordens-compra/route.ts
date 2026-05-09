import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { ordemCompraSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const fornecedorId = searchParams.get("fornecedorId");

  const ordens = await db.ordemCompra.findMany({
    where: {
      tenantId: session.tenant.id,
      ...(status ? { status: status as any } : {}),
      ...(fornecedorId ? { fornecedorId } : {}),
    },
    include: {
      fornecedor: { select: { id: true, nome: true, cnpj: true } },
      itens: {
        include: {
          produto: {
            select: { id: true, nome: true, unidade: true, sku: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ data: ordens });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const body = await request.json();
  const parsed = ordemCompraSchema.safeParse(body);

  if (!parsed.success) {
    const mensagem =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Dados inválidos";
    return NextResponse.json({ error: mensagem }, { status: 422 });
  }

  const fornecedor = await db.fornecedor.findFirst({
    where: {
      id: parsed.data.fornecedorId,
      tenantId: session.tenant.id,
      ativo: true,
    },
  });
  if (!fornecedor)
    return NextResponse.json(
      { error: "Fornecedor não encontrado" },
      { status: 404 },
    );

  const total = parsed.data.itens.reduce(
    (sum, item) => sum + item.quantidade * item.valorUnitario,
    0,
  );

  const ordem = await db.ordemCompra.create({
    data: {
      tenantId: session.tenant.id,
      fornecedorId: parsed.data.fornecedorId,
      observacao: parsed.data.observacao,
      previsaoEntrega: parsed.data.previsaoEntrega,
      total,
      itens: {
        create: parsed.data.itens.map((item) => ({
          produtoId: item.produtoId,
          quantidade: item.quantidade,
          valorUnitario: item.valorUnitario,
          valorTotal: item.quantidade * item.valorUnitario,
        })),
      },
    },
    include: {
      fornecedor: { select: { id: true, nome: true } },
      itens: {
        include: {
          produto: {
            select: { id: true, nome: true, unidade: true, sku: true },
          },
        },
      },
    },
  });

  return NextResponse.json({ data: ordem }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id)
    return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });

  const ordem = await db.ordemCompra.findFirst({
    where: { id, tenantId: session.tenant.id },
    include: {
      itens: {
        include: { produto: true },
      },
    },
  });
  if (!ordem)
    return NextResponse.json(
      { error: "Ordem não encontrada" },
      { status: 404 },
    );

  if (ordem.status === "CANCELADA") {
    return NextResponse.json(
      { error: "Ordem cancelada não pode ser alterada" },
      { status: 422 },
    );
  }

  const body = await request.json();
  const {
    status,
    mercadoId,
    quantidadesRecebidas,
    lotes,
    validades,
    avarias,
    observacao,
  } = body;

  const statusValidos = ["ENVIADA", "PARCIAL", "RECEBIDA", "CANCELADA"];
  if (status && !statusValidos.includes(status)) {
    return NextResponse.json({ error: "Status inválido" }, { status: 422 });
  }

  // Ao receber (parcial ou total): atualizar estoque automaticamente
  if ((status === "RECEBIDA" || status === "PARCIAL") && mercadoId) {
    const mercado = await db.mercado.findFirst({
      where: { id: mercadoId, tenantId: session.tenant.id },
    });
    if (!mercado)
      return NextResponse.json(
        { error: "Mercado não encontrado" },
        { status: 404 },
      );

    // quantidadesRecebidas: { [produtoId]: quantidade } — se omitido usa quantidade total do item
    const qtds: Record<string, number> = quantidadesRecebidas ?? {};

    const movimentos = ordem.itens
      .map((item) => {
        const qtdRecebida =
          qtds[item.produtoId] !== undefined
            ? Number(qtds[item.produtoId])
            : Number(item.quantidade);
        return {
          produtoId: item.produtoId,
          quantidade: qtdRecebida,
          itemId: item.id,
        };
      })
      .filter((m) => m.quantidade > 0);

    await db.$transaction(async (tx) => {
      for (const mov of movimentos) {
        const item = ordem.itens.find((i) => i.produtoId === mov.produtoId)!;
        const precoCusto = Number(item.valorUnitario);

        const estoque = await tx.estoque.upsert({
          where: {
            produtoId_mercadoId: { produtoId: mov.produtoId, mercadoId },
          },
          create: {
            produtoId: mov.produtoId,
            mercadoId,
            quantidade: 0,
            custoMedio: precoCusto,
          },
          update: {},
        });

        const qtdAtual = Number(estoque.quantidade);
        const custoAtual = Number(estoque.custoMedio);
        const novoCustoMedio =
          qtdAtual + mov.quantidade > 0
            ? (qtdAtual * custoAtual + mov.quantidade * precoCusto) /
              (qtdAtual + mov.quantidade)
            : precoCusto;

        await tx.estoque.update({
          where: { id: estoque.id },
          data: {
            quantidade: { increment: mov.quantidade },
            custoMedio: novoCustoMedio,
            ultimaReposicao: new Date(),
          },
        });

        await tx.movimentoEstoque.create({
          data: {
            estoqueId: estoque.id,
            tipo: "ENTRADA",
            quantidade: mov.quantidade,
            origem: "compra",
            referenciaId: id,
            observacao: `Ordem de compra #${id.slice(-6).toUpperCase()}`,
            lote: (lotes as Record<string, string>)?.[mov.itemId] ?? null,
            dataValidade: (validades as Record<string, string>)?.[mov.itemId]
              ? new Date((validades as Record<string, string>)[mov.itemId])
              : null,
          },
        });

        // Atualiza quantidadeRecebida, lote e validade no item
        await tx.ordemCompraItem.update({
          where: { id: mov.itemId },
          data: {
            quantidadeRecebida: mov.quantidade,
            lote: (lotes as Record<string, string>)?.[mov.itemId] ?? null,
            dataValidade: (validades as Record<string, string>)?.[mov.itemId]
              ? new Date((validades as Record<string, string>)[mov.itemId])
              : null,
            avarias: (avarias as Record<string, string>)?.[mov.itemId] ?? null,
          },
        });
      }
    });
  }

  const atualizada = await db.ordemCompra.update({
    where: { id },
    data: {
      ...(status ? { status } : {}),
      ...(status === "RECEBIDA" ? { recebidaEm: new Date() } : {}),
      ...(observacao !== undefined ? { observacao } : {}),
    },
    include: {
      fornecedor: { select: { id: true, nome: true } },
      itens: {
        include: {
          produto: {
            select: { id: true, nome: true, unidade: true, sku: true },
          },
        },
      },
    },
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

  const ordem = await db.ordemCompra.findFirst({
    where: { id, tenantId: session.tenant.id },
  });
  if (!ordem)
    return NextResponse.json(
      { error: "Ordem não encontrada" },
      { status: 404 },
    );

  if (ordem.status === "RECEBIDA") {
    return NextResponse.json(
      { error: "Ordem recebida não pode ser excluída" },
      { status: 422 },
    );
  }

  await db.ordemCompra.delete({ where: { id } });
  return NextResponse.json({ message: "Ordem excluída" });
}
