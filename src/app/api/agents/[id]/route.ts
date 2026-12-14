import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";

// Rosto do agente: "" (automático), "face:N" (galeria pronta) ou foto enviada (data URL já reduzida no navegador)
function cleanAvatar(v: unknown) {
  const s = String(v ?? "");
  if (!s || /^face:\d{1,2}$/.test(s)) return s;
  if (/^data:image\/(png|jpe?g|webp);base64,/.test(s) && s.length < 400_000) return s;
  throw new Error("Foto inválida ou muito grande.");
}

export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ name?: string; type?: string; prompt?: string; voiceId?: string; active?: boolean; avatarUrl?: string }>(req);
  const data: Record<string, unknown> = {};
  if (b.name !== undefined) data.name = String(b.name).trim().slice(0, 60);
  if (b.type !== undefined) data.type = b.type === "sdr" || b.type === "rh" ? b.type : "receptivo";
  if (b.prompt !== undefined) data.prompt = String(b.prompt);
  if (b.voiceId !== undefined) data.voiceId = String(b.voiceId);
  if (b.active !== undefined) data.active = Boolean(b.active);
  if (b.avatarUrl !== undefined) data.avatarUrl = cleanAvatar(b.avatarUrl);
  return prisma.aiAgent.update({ where: { id }, data });
}, { module: "agentes" });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  await prisma.waConnection.updateMany({ where: { agentId: id }, data: { agentId: null } });
  await prisma.aiAgent.delete({ where: { id } });
  return { ok: true };
}, { module: "agentes" });
