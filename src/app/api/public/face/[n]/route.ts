import { SPEC_FACE_IDS, stockFaceImage } from "@/lib/stock-faces";

export const dynamic = "force-dynamic";

// Foto realista do rosto N da galeria (Time de Vendas e Especialistas)
export async function GET(_req: Request, { params }: { params: Promise<{ n: string }> }) {
  const raw = (await params).n;
  const n = Number(raw);
  const key = Number.isInteger(n) && n >= 0 && n < 12 ? n : SPEC_FACE_IDS.includes(raw.replace(/^spec-/, "")) && raw.startsWith("spec-") ? raw : null;
  const img = key !== null ? await stockFaceImage(key).catch(() => null) : null;
  if (!img) return new Response("", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(Buffer.from(img.data, "base64"), { headers: { "Content-Type": img.mimeType, "Cache-Control": "public, max-age=86400" } });
}
