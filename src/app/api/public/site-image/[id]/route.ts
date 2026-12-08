import { prisma } from "@/lib/db";
import { withSystem } from "@/lib/context";

export const dynamic = "force-dynamic";

// Fotos e vídeos curtos dos sites públicos (/s/:slug). Só serve mídias marcadas para um site.
// Vídeo responde com Range (o Safari/iPhone só toca vídeo assim).
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const img = await withSystem(() => prisma.storedImage.findUnique({ where: { id } }));
  if (!img || !img.prompt.startsWith("site:")) return new Response("Não encontrada", { status: 404 });
  const buf = Buffer.from(img.data, "base64");
  const base = { "Content-Type": img.mimeType, "Cache-Control": "public, max-age=31536000, immutable", "Accept-Ranges": "bytes" };
  const m = (req.headers.get("range") ?? "").match(/bytes=(\d*)-(\d*)/);
  if (m && img.mimeType.startsWith("video/")) {
    const start = m[1] ? Number(m[1]) : Math.max(0, buf.length - Number(m[2] || 0));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), buf.length - 1) : buf.length - 1;
    if (start >= buf.length || start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${buf.length}` } });
    return new Response(buf.subarray(start, end + 1), { status: 206, headers: { ...base, "Content-Range": `bytes ${start}-${end}/${buf.length}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(buf, { headers: { ...base, "Content-Length": String(buf.length) } });
}
