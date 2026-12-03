import { api } from "@/lib/api";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = api(async (req) => {
  const status = new URL(req.url).searchParams.get("status") || "PENDING";
  const where = status === "ALL" ? {} : status === "PENDING" ? { status: { in: ["PENDING", "FAILED"] } } : { status };
  const items = await prisma.approval.findMany({ where, orderBy: { createdAt: "desc" }, take: 100 });
  const campaignIds = items.filter((a) => a.type === "CAMPAIGN").map((a) => (a.payload as { campaignId: string }).campaignId);
  const campaigns = campaignIds.length ? await prisma.campaign.findMany({ where: { id: { in: campaignIds } } }) : [];
  return items.map((a) => ({ ...a, campaign: a.type === "CAMPAIGN" ? campaigns.find((c) => c.id === (a.payload as { campaignId: string }).campaignId) ?? null : null }));
});
