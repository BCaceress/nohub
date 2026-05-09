import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const EAN_BASE = "http://www.eanpictures.com.br:9000/api";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ codigo: string }> },
) {
  const session = await auth();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { codigo } = await params;
  const { searchParams } = request.nextUrl;
  const tipo = searchParams.get("tipo") ?? "desc"; // "desc" ou "gtin"

  const url = `${EAN_BASE}/${tipo}/${encodeURIComponent(codigo)}`;

  try {
    const res = await fetch(url, { next: { revalidate: 86400 } }); // cache 24h
    if (res.status === 404) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    if (!res.ok) {
      return NextResponse.json({ error: "upstream_error" }, { status: 502 });
    }

    // Para o endpoint de imagem (gtin), repassa o binário
    if (tipo === "gtin") {
      const contentType = res.headers.get("content-type") ?? "image/jpeg";
      const buffer = await res.arrayBuffer();
      return new NextResponse(buffer, {
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "upstream_error" }, { status: 502 });
  }
}
