import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { postData, type PostInput } from "@/lib/posts";

export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<Partial<PostInput>>(req);
  if (Object.keys(b).length === 1 && b.active !== undefined) return prisma.scheduledPost.update({ where: { id }, data: { active: b.active } });
  return prisma.scheduledPost.update({ where: { id }, data: await postData(b as PostInput) });
}, { module: "whatsapp" });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  await prisma.scheduledPost.delete({ where: { id } });
  return { ok: true };
}, { module: "whatsapp" });
