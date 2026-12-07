import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { createEmailCampaign, emailStats, tickEmailCampaign, type NewEmailCampaign } from "@/lib/email-campaigns";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Lista as campanhas com as métricas de cada uma + o total geral
export const GET = api(async () => {
  const list = await prisma.emailCampaign.findMany({ orderBy: { createdAt: "desc" }, take: 50, select: { id: true, name: true, subject: true, status: true, scheduledAt: true, createdAt: true } });
  const items = await Promise.all(list.map(async (c) => ({ ...c, stats: await emailStats(c.id) })));
  return { total: await emailStats(), campaigns: items };
}, { module: "marketing" });

// Cria a campanha: enviar agora (start) ou agendar (scheduledAt)
export const POST = api(async (req) => {
  const b = await body<NewEmailCampaign>(req);
  const c = await createEmailCampaign(currentOrgId(), b);
  if (c.status === "sending") await tickEmailCampaign(c.id).catch(() => {});
  return c;
}, { module: "marketing" });
