import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) return new Response("Não autenticado", { status: 401 });
  const { id } = await ctx.params;
  const img = await prisma.storedImage.findUnique({ where: { id } });
  if (!img) return new Response("Não encontrada", { status: 404 });
  return new Response(Buffer.from(img.data, "base64"), { headers: { "Content-Type": img.mimeType, "Cache-Control": "private, max-age=86400" } });
}
