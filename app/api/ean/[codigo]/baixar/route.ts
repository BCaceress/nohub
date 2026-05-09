import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { auth } from "@/lib/auth";

const EAN_BASE = "http://www.eanpictures.com.br:9000/api";

export async function POST(
  _req: NextRequest,
  ctx: { params: Promise<{ codigo: string }> },
) {
  const session = await auth();
  if (!session || !session.tenant)
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: "Vercel Blob não configurado" },
      { status: 500 },
    );
  }

  const { codigo } = await ctx.params;
  const limpo = codigo.replace(/\D/g, "");
  if (!limpo) {
    return NextResponse.json({ error: "Código inválido" }, { status: 400 });
  }

  const url = `${EAN_BASE}/gtin/${encodeURIComponent(limpo)}`;
  let res: Response;
  try {
    res = await fetch(url, { next: { revalidate: 86400 } });
  } catch {
    return NextResponse.json(
      { error: "Falha ao conectar com a base EAN" },
      { status: 502 },
    );
  }

  if (res.status === 404) {
    return NextResponse.json(
      { error: "Imagem não encontrada na base EAN" },
      { status: 404 },
    );
  }
  if (!res.ok) {
    return NextResponse.json(
      { error: "Falha ao baixar imagem" },
      { status: 502 },
    );
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.startsWith("image/")) {
    return NextResponse.json(
      { error: "Resposta do servidor EAN não é uma imagem" },
      { status: 502 },
    );
  }

  const ext = contentType.includes("png")
    ? "png"
    : contentType.includes("webp")
      ? "webp"
      : "jpg";

  const buffer = await res.arrayBuffer();
  if (buffer.byteLength === 0) {
    return NextResponse.json(
      { error: "Imagem retornada pelo servidor EAN está vazia" },
      { status: 502 },
    );
  }

  const path = `produtos/${session.tenant.id}/ean-${limpo}.${ext}`;

  let blob: Awaited<ReturnType<typeof put>>;
  try {
    blob = await put(path, buffer, {
      access: "public",
      contentType,
      token: process.env.BLOB_READ_WRITE_TOKEN,
      allowOverwrite: true,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[EAN baixar] Blob error:", msg);
    return NextResponse.json(
      { error: `Falha ao salvar imagem no storage: ${msg}` },
      { status: 500 },
    );
  }

  return NextResponse.json({ url: blob.url });
}
