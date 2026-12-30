import { prisma } from "@/lib/db";
import { withSystem } from "@/lib/context";

export const dynamic = "force-dynamic";

// Criativo da Social Media em JPEG por link público (o Instagram baixa daqui para publicar)
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const img = await withSystem(() => prisma.storedImage.findUnique({ where: { id } }));
  if (!img || !(img.prompt.startsWith("especialista:") || img.prompt.startsWith("autopilot:") || img.prompt.startsWith("missao:"))) return new Response("Não encontrada", { status: 404 });
  let buf: Buffer = Buffer.from(img.data, "base64");
  let mime = img.mimeType;
  if (mime !== "image/jpeg") {
    try { const sharp = (await import("sharp")).default; buf = await sharp(buf).flatten({ background: "#ffffff" }).jpeg({ quality: 92 }).toBuffer(); mime = "image/jpeg"; } catch { /* sem conversor: envia como está */ }
  }
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": mime, "Content-Length": String(buf.length), "Cache-Control": "public, max-age=31536000, immutable" } });
}
