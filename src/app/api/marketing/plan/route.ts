import { api, body } from "@/lib/api";
import { planCampaign, type MarketingBrief } from "@/lib/agents";

export const maxDuration = 60;

export const POST = api(async (req) => {
  const brief = await body<MarketingBrief>(req);
  if (!brief.product || !brief.link || !brief.dailyBudget) throw new Error("Preencha produto, link e orçamento diário.");
  return { plan: await planCampaign({ ...brief, dailyBudget: Number(brief.dailyBudget) }) };
}, { module: "trafego" });
