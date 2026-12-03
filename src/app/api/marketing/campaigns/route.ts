import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { setStatus } from "@/lib/meta";

export const dynamic = "force-dynamic";

export const GET = api(async () => prisma.campaign.findMany({ orderBy: { createdAt: "desc" }, take: 50 }), { module: "trafego" });

// Pausar campanha ativa (ativar só acontece pela fila de aprovação)
export const POST = api(async (req) => {
  const { id, action } = await body<{ id: string; action: "pause" }>(req);
  const c = await prisma.campaign.findUnique({ where: { id } });
  if (!c) throw new Error("Campanha não encontrada.");
  if (action === "pause") {
    await setStatus({ campaignId: c.metaCampaignId, adSetId: c.metaAdSetId, adId: c.metaAdId }, "PAUSED");
    return prisma.campaign.update({ where: { id }, data: { status: "PAUSED" } });
  }
  throw new Error("Ação inválida.");
}, { module: "trafego" });
