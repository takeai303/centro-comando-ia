import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { tickCampaign, isConnError } from "@/lib/broadcast";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const GET = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const c = await prisma.broadcastCampaign.findUniqueOrThrow({ where: { id }, select: { id: true, name: true, message: true, channel: true, useAi: true, audioText: true, minDelay: true, maxDelay: true, status: true, nextSendAt: true, createdAt: true } });
  const items = await prisma.broadcastItem.findMany({ where: { campaignId: id }, orderBy: { position: "asc" } });
  return { ...c, items };
}, { module: ["prospeccao", "disparo"] });

// start | schedule | pause | retry (reenviar os com erro) | tick (enviar o próximo se já for a hora)
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const { action, at } = await body<{ action: "start" | "schedule" | "pause" | "retry" | "tick"; at?: string }>(req);
  // Agendar: começa sozinho no dia e hora escolhidos (a fila roda no servidor a cada minuto)
  if (action === "schedule") {
    const when = new Date(at ?? "");
    if (isNaN(when.getTime()) || when.getTime() < Date.now() - 60_000) throw new Error("Escolha uma data e hora no futuro.");
    return prisma.broadcastCampaign.update({ where: { id }, data: { status: "scheduled", nextSendAt: when } });
  }
  if (action === "start") {
    // Quem falhou só porque o WhatsApp caiu volta para a fila (na posição original) antes de continuar
    const errs = await prisma.broadcastItem.findMany({ where: { campaignId: id, status: "ERROR" }, select: { id: true, error: true } });
    const conn = errs.filter((x) => isConnError(x.error ?? "")).map((x) => x.id);
    if (conn.length) await prisma.broadcastItem.updateMany({ where: { id: { in: conn } }, data: { status: "PENDING", error: null } });
    await prisma.broadcastItem.updateMany({ where: { campaignId: id, status: "PENDING", error: { startsWith: "Aguardando o WhatsApp" } }, data: { error: null } });
    await prisma.broadcastCampaign.update({ where: { id }, data: { status: "running", nextSendAt: new Date() } });
    return tickCampaign(id);
  }
  if (action === "pause") return prisma.broadcastCampaign.update({ where: { id }, data: { status: "paused" } });
  if (action === "retry") {
    const r = await prisma.broadcastItem.updateMany({ where: { campaignId: id, status: "ERROR" }, data: { status: "PENDING", error: null } });
    await prisma.broadcastCampaign.updateMany({ where: { id, status: "done" }, data: { status: "paused" } });
    return { requeued: r.count };
  }
  if (action === "tick") return tickCampaign(id);
  throw new Error("Ação inválida.");
}, { module: ["prospeccao", "disparo"] });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  await prisma.broadcastCampaign.delete({ where: { id } });
  return { ok: true };
}, { module: ["prospeccao", "disparo"] });
