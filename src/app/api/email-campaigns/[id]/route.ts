import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { emailStats, tickEmailCampaign } from "@/lib/email-campaigns";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const GET = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const c = await prisma.emailCampaign.findUniqueOrThrow({ where: { id } });
  const recipients = await prisma.emailRecipient.findMany({ where: { campaignId: id }, orderBy: { id: "asc" }, take: 2000 });
  return { ...c, stats: await emailStats(id), recipients };
}, { module: "marketing" });

// start (enviar agora) | schedule (agendar) | pause | retry (reenviar erros) | tick (próxima leva)
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ action: string; at?: string }>(req);
  if (b.action === "start") {
    await prisma.emailCampaign.update({ where: { id }, data: { status: "sending", scheduledAt: null } });
    return tickEmailCampaign(id);
  }
  if (b.action === "schedule") {
    const at = new Date(b.at ?? "");
    if (isNaN(at.getTime()) || at.getTime() < Date.now() - 60_000) throw new Error("Escolha uma data e hora no futuro.");
    return prisma.emailCampaign.update({ where: { id }, data: { status: "scheduled", scheduledAt: at } });
  }
  if (b.action === "pause") return prisma.emailCampaign.update({ where: { id }, data: { status: "paused" } });
  if (b.action === "retry") {
    const r = await prisma.emailRecipient.updateMany({ where: { campaignId: id, status: "ERROR" }, data: { status: "PENDING", error: null } });
    await prisma.emailCampaign.updateMany({ where: { id, status: "done" }, data: { status: "paused" } });
    return { requeued: r.count };
  }
  if (b.action === "tick") return tickEmailCampaign(id);
  throw new Error("Ação inválida.");
}, { module: "marketing" });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  await prisma.emailCampaign.delete({ where: { id } });
  return { ok: true };
}, { module: "marketing" });
