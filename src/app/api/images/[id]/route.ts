import { api } from "@/lib/api";
import { prisma } from "@/lib/db";

export const GET = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const img = await prisma.storedImage.findUnique({ where: { id } });
  if (!img) return new Response("Não encontrada", { status: 404 });
  return new Response(Buffer.from(img.data, "base64"), { headers: { "Content-Type": img.mimeType, "Cache-Control": "private, max-age=86400" } });
});
