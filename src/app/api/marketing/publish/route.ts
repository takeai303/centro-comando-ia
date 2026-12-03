import { api, body } from "@/lib/api";
import { publishCampaignDraft, type MarketingBrief, type MarketingPlan } from "@/lib/agents";

export const maxDuration = 60;

export const POST = api(async (req) => {
  const b = await body<{ plan: MarketingPlan; brief: MarketingBrief; imageId: string; campaignId?: string }>(req);
  return publishCampaignDraft(b);
}, { module: "trafego" });
