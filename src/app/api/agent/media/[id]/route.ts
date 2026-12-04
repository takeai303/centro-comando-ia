import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";

const MOD = ["whatsapp", "instagram"] as ("whatsapp" | "instagram")[];

export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ name?: string; description?: string; active?: boolean; url?: string }>(req);
  await prisma.agentMedia.update({ where: { id }, data: b });
  return { ok: true };
}, { module: MOD });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  await prisma.agentMedia.delete({ where: { id } });
  return { ok: true };
}, { module: MOD });
