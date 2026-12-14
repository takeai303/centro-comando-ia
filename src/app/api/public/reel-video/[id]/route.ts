import { prisma } from "@/lib/db";
import { withSystem } from "@/lib/context";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Vídeo do Reel por link público (o Instagram baixa daqui para publicar). Arquivo inteiro ou por partes (Range).
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = await withSystem(async () => {
    const m = await prisma.productMedia.findUnique({ where: { id } });
    if (!m || !m.ready || !["__reel__", "__adv__"].includes(m.productId)) return null;
    const all = await prisma.mediaChunk.findMany({ where: { mediaId: id }, orderBy: { idx: "asc" }, select: { data: true } });
    return { mime: m.mime, buf: Buffer.concat(all.map((c) => Buffer.from(c.data, "base64"))) };
  });
  if (!r) return new Response("Não encontrado", { status: 404 });
  const total = r.buf.length;
  const m = req.headers.get("range")?.match(/bytes=(\d+)-(\d*)/);
  const start = m ? Number(m[1]) : 0;
  const end = m && m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
  const body = r.buf.subarray(start, end + 1);
  return new Response(new Uint8Array(body), {
    status: m ? 206 : 200,
    headers: { "Content-Type": r.mime, "Accept-Ranges": "bytes", "Content-Length": String(body.length), "Cache-Control": "public, max-age=31536000, immutable", ...(m ? { "Content-Range": `bytes ${start}-${end}/${total}` } : {}) },
  });
}
