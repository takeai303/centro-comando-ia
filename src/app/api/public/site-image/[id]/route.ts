import { prisma } from "@/lib/db";
import { withSystem } from "@/lib/context";

export const dynamic = "force-dynamic";

// Fotos dos sites públicos (/s/:slug). Só serve imagens enviadas/geradas para um site.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const img = await withSystem(() => prisma.storedImage.findUnique({ where: { id } }));
  if (!img || !img.prompt.startsWith("site:")) return new Response("Não encontrada", { status: 404 });
  return new Response(Buffer.from(img.data, "base64"), { headers: { "Content-Type": img.mimeType, "Cache-Control": "public, max-age=31536000, immutable" } });
}
