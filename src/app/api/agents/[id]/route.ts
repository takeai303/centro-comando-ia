import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";

export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ name?: string; type?: string; prompt?: string; voiceId?: string; active?: boolean }>(req);
  const data: Record<string, unknown> = {};
  if (b.name !== undefined) data.name = String(b.name).trim().slice(0, 60);
  if (b.type !== undefined) data.type = b.type === "sdr" ? "sdr" : "receptivo";
  if (b.prompt !== undefined) data.prompt = String(b.prompt);
  if (b.voiceId !== undefined) data.voiceId = String(b.voiceId);
  if (b.active !== undefined) data.active = Boolean(b.active);
  return prisma.aiAgent.update({ where: { id }, data });
}, { module: "agentes" });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  await prisma.waConnection.updateMany({ where: { agentId: id }, data: { agentId: null } });
  await prisma.aiAgent.delete({ where: { id } });
  return { ok: true };
}, { module: "agentes" });
