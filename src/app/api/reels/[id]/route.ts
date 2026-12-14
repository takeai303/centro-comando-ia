import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";

export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ title?: string; caption?: string }>(req);
  return prisma.reel.update({ where: { id }, data: { ...(b.title !== undefined ? { title: b.title.slice(0, 120) } : {}), ...(b.caption !== undefined ? { caption: b.caption.slice(0, 2200) } : {}) } });
}, { module: "marketing" });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const r = await prisma.reel.findUnique({ where: { id } });
  if (r?.mediaId) { await prisma.mediaChunk.deleteMany({ where: { mediaId: r.mediaId } }); await prisma.productMedia.deleteMany({ where: { id: r.mediaId } }); }
  await prisma.reel.delete({ where: { id } });
  return { ok: true };
}, { module: "marketing" });
