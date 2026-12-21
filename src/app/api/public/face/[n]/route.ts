import { stockFaceImage } from "@/lib/stock-faces";

export const dynamic = "force-dynamic";

// Foto realista do rosto N da galeria (Time de Vendas e Especialistas)
export async function GET(_req: Request, { params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  const img = Number.isInteger(n) && n >= 0 && n < 12 ? await stockFaceImage(n).catch(() => null) : null;
  if (!img) return new Response("", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(Buffer.from(img.data, "base64"), { headers: { "Content-Type": img.mimeType, "Cache-Control": "public, max-age=86400" } });
}
