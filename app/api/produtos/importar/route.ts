import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { produtoSchema } from "@/lib/validations";
import { PLAN_LIMITS } from "@/lib/subscription";

interface ImportarBody {
  produtos: unknown[];
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const body = (await request.json()) as ImportarBody;
  if (!Array.isArray(body.produtos)) {
    return NextResponse.json(
      { error: "Payload deve conter array `produtos`" },
      { status: 400 },
    );
  }

  const limits = PLAN_LIMITS[session.tenant.plan];
  const totalAtual = await db.produto.count({
    where: { tenantId: session.tenant.id, ativo: true },
  });

  if (totalAtual + body.produtos.length > limits.maxProdutos) {
    return NextResponse.json(
      {
        error: `Limite do plano: ${limits.maxProdutos} produtos. Você tem ${totalAtual} e tentou importar ${body.produtos.length}.`,
      },
      { status: 403 },
    );
  }

  const mercados = await db.mercado.findMany({
    where: { tenantId: session.tenant.id, ativo: true },
    select: { id: true, tipo: true },
  });

  const falhas: { linha: number; erro: string }[] = [];
  const validos: { dados: ReturnType<typeof produtoSchema.parse>; linha: number }[] = [];

  body.produtos.forEach((raw, idx) => {
    const parsed = produtoSchema.safeParse(raw);
    if (!parsed.success) {
      const erro =
        Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
        "Dados inválidos";
      falhas.push({ linha: idx + 1, erro });
      return;
    }
    validos.push({ dados: parsed.data, linha: idx + 1 });
  });

  let criados = 0;

  // Criação sequencial dentro de transações curtas para evitar timeout em batches grandes.
  // Se uma linha falhar no DB, registramos como falha e seguimos.
  for (const { dados, linha } of validos) {
    const {
      quantidadeInicial,
      estoqueMinimo,
      estoqueMinimoMercado,
      estoqueMinimoCD,
      overridesEstoque,
      ...dadosProduto
    } = dados;

    let margemLucro: number | undefined;
    if (dadosProduto.precoCusto && dadosProduto.precoVenda) {
      margemLucro =
        ((dadosProduto.precoVenda - dadosProduto.precoCusto) /
          dadosProduto.precoCusto) *
        100;
    }

    try {
      await db.$transaction(async (tx) => {
        const produto = await tx.produto.create({
          data: {
            ...dadosProduto,
            imagemUrl: dadosProduto.imagemUrl || null,
            margemLucro,
            estoqueMinimoMercado: estoqueMinimoMercado ?? null,
            estoqueMinimoCD: estoqueMinimoCD ?? null,
            tenantId: session.tenant.id,
          },
        });

        if (mercados.length > 0) {
          const overridesMap = new Map(
            (overridesEstoque ?? []).map((o) => [o.mercadoId, o]),
          );
          await tx.estoque.createMany({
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
      });
      criados++;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Erro desconhecido ao criar";
      falhas.push({ linha, erro: msg });
    }
  }

  return NextResponse.json({ criados, falhas });
}
