import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { createCampaign, type CampaignInput } from "@/lib/broadcast";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  const organizationId = currentOrgId();
  const list = await prisma.broadcastCampaign.findMany({ where: { organizationId }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, name: true, status: true, channel: true, useAi: true, minDelay: true, maxDelay: true, createdAt: true, nextSendAt: true } });
  const counts = await prisma.broadcastItem.groupBy({ by: ["campaignId", "status"], where: { organizationId, campaignId: { in: list.map((c) => c.id) } }, _count: { _all: true } });
  return list.map((c) => {
    const n = (s: string) => counts.find((x) => x.campaignId === c.id && x.status === s)?._count._all ?? 0;
    return { ...c, pending: n("PENDING"), sent: n("SENT"), error: n("ERROR"), total: n("PENDING") + n("SENT") + n("ERROR") };
  });
}, { module: ["prospeccao", "disparo"] });

export const POST = api(async (req, _ctx, app) => {
  const b = await body<CampaignInput>(req);
  if (b.channel === "sms" && !app.modules.includes("sms")) throw new Error("O disparo de SMS faz parte do plano Pequena e Média Empresa. Faça o upgrade em Meu Plano.");
  return createCampaign(b);
}, { module: ["prospeccao", "disparo"] });
