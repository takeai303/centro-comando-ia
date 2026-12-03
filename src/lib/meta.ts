// Integração Meta Marketing API + Instagram Graph API
import { getConfig, requireKeys, type Config } from "./settings";

/* eslint-disable @typescript-eslint/no-explicit-any */

function actId(cfg: Config) {
  const id = cfg.META_AD_ACCOUNT_ID.trim();
  return id.startsWith("act_") ? id : `act_${id}`;
}

async function graph(cfg: Config, path: string, method: "GET" | "POST" = "GET", params: Record<string, unknown> = {}) {
  const base = `https://graph.facebook.com/${cfg.META_API_VERSION || "v23.0"}`;
  const form = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    form.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
  }
  form.set("access_token", cfg.META_ACCESS_TOKEN);
  const url = method === "GET" ? `${base}/${path}?${form}` : `${base}/${path}`;
  const res = await fetch(url, method === "GET" ? {} : { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const e = data.error || {};
    throw new Error(`Meta API: ${e.error_user_msg || e.message || res.statusText}${e.error_subcode ? ` (subcode ${e.error_subcode})` : ""}`);
  }
  return data;
}

async function metaCfg() {
  const cfg = await getConfig();
  requireKeys(cfg, ["META_ACCESS_TOKEN", "META_AD_ACCOUNT_ID"], "Meta Ads");
  return cfg;
}

export async function testMeta() {
  const cfg = await metaCfg();
  const acc = await graph(cfg, actId(cfg), "GET", { fields: "name,account_status,currency,amount_spent" });
  return `Conta "${acc.name}" (${acc.currency}) — status ${acc.account_status === 1 ? "ATIVA" : acc.account_status}`;
}

export type CampaignInput = {
  name: string;
  objective: "OUTCOME_TRAFFIC" | "OUTCOME_ENGAGEMENT" | "OUTCOME_LEADS" | "OUTCOME_SALES" | "OUTCOME_AWARENESS";
  dailyBudgetCents: number;
  link: string;
  country: string;
  ageMin: number;
  ageMax: number;
  genders: number[]; // [] = todos, 1 = homens, 2 = mulheres
  interests: string[];
  headline: string;
  primaryText: string;
  description: string;
  cta: string; // LEARN_MORE, SHOP_NOW, SIGN_UP, CONTACT_US, SEND_WHATSAPP_MESSAGE...
  imageBase64: string;
};

async function resolveInterests(cfg: Config, names: string[]) {
  const out: { id: string; name: string }[] = [];
  for (const q of names.slice(0, 6)) {
    try {
      const r = await graph(cfg, "search", "GET", { type: "adinterest", q, limit: 1, locale: "pt_BR" });
      if (r.data?.[0]) out.push({ id: r.data[0].id, name: r.data[0].name });
    } catch {
      /* interesse não encontrado: ignora */
    }
  }
  return out;
}

const GOALS: Record<CampaignInput["objective"], { optimization_goal: string; destination_type?: string }> = {
  OUTCOME_TRAFFIC: { optimization_goal: "LINK_CLICKS", destination_type: "WEBSITE" },
  OUTCOME_ENGAGEMENT: { optimization_goal: "POST_ENGAGEMENT" },
  OUTCOME_AWARENESS: { optimization_goal: "REACH" },
  OUTCOME_LEADS: { optimization_goal: "LINK_CLICKS", destination_type: "WEBSITE" },
  OUTCOME_SALES: { optimization_goal: "LINK_CLICKS", destination_type: "WEBSITE" },
};

// TRAVA DE SEGURANÇA: tudo é criado com status PAUSED. A ativação só acontece em activateCampaign().
export async function createPausedCampaign(input: CampaignInput) {
  const cfg = await metaCfg();
  requireKeys(cfg, ["META_PAGE_ID"], "Meta Ads");
  const act = actId(cfg);

  const img = await graph(cfg, `${act}/adimages`, "POST", { bytes: input.imageBase64 });
  const imageHash = (Object.values(img.images ?? {})[0] as any)?.hash;
  if (!imageHash) throw new Error("Meta não retornou o hash da imagem.");

  const campaign = await graph(cfg, `${act}/campaigns`, "POST", {
    name: input.name,
    objective: input.objective,
    status: "PAUSED",
    special_ad_categories: [],
    is_adset_budget_sharing_enabled: false,
  });

  const interests = await resolveInterests(cfg, input.interests);
  const targeting: Record<string, unknown> = {
    geo_locations: { countries: [input.country || "BR"] },
    age_min: Math.max(18, input.ageMin || 18),
    age_max: Math.min(65, input.ageMax || 65),
    targeting_automation: { advantage_audience: 0 },
  };
  if (input.genders?.length) targeting.genders = input.genders;
  if (interests.length) targeting.flexible_spec = [{ interests }];

  const goal = GOALS[input.objective] ?? GOALS.OUTCOME_TRAFFIC;
  const adset = await graph(cfg, `${act}/adsets`, "POST", {
    name: `${input.name} – Conjunto`,
    campaign_id: campaign.id,
    daily_budget: input.dailyBudgetCents,
    billing_event: "IMPRESSIONS",
    optimization_goal: goal.optimization_goal,
    ...(goal.destination_type ? { destination_type: goal.destination_type } : {}),
    bid_strategy: "LOWEST_COST_WITHOUT_CAP",
    targeting,
    status: "PAUSED",
  });

  const linkData = {
    image_hash: imageHash,
    link: input.link,
    message: input.primaryText,
    name: input.headline,
    description: input.description,
    call_to_action: { type: input.cta || "LEARN_MORE", value: { link: input.link } },
  };
  let creative;
  try {
    creative = await graph(cfg, `${act}/adcreatives`, "POST", {
      name: `${input.name} – Criativo`,
      object_story_spec: { page_id: cfg.META_PAGE_ID, ...(cfg.INSTAGRAM_BUSINESS_ID ? { instagram_user_id: cfg.INSTAGRAM_BUSINESS_ID } : {}), link_data: linkData },
    });
  } catch (e) {
    if (!cfg.INSTAGRAM_BUSINESS_ID) throw e;
    creative = await graph(cfg, `${act}/adcreatives`, "POST", {
      name: `${input.name} – Criativo`,
      object_story_spec: { page_id: cfg.META_PAGE_ID, link_data: linkData },
    });
  }

  const ad = await graph(cfg, `${act}/ads`, "POST", {
    name: `${input.name} – Anúncio`,
    adset_id: adset.id,
    creative: { creative_id: creative.id },
    status: "PAUSED",
  });

  return { campaignId: campaign.id as string, adSetId: adset.id as string, creativeId: creative.id as string, adId: ad.id as string, interests };
}

export async function setStatus(ids: { campaignId?: string | null; adSetId?: string | null; adId?: string | null }, status: "ACTIVE" | "PAUSED") {
  const cfg = await metaCfg();
  for (const id of [ids.campaignId, ids.adSetId, ids.adId]) {
    if (id) await graph(cfg, id, "POST", { status });
  }
}

export async function deleteCampaign(campaignId: string) {
  const cfg = await metaCfg();
  await graph(cfg, campaignId, "POST", { status: "DELETED" });
}

function sumActions(list: any[] | undefined, types: string[]) {
  return (list ?? []).filter((a) => types.includes(a.action_type)).reduce((s, a) => s + Number(a.value || 0), 0);
}
const CONV = ["purchase", "offsite_conversion.fb_pixel_purchase", "omni_purchase"];
const LEADS = ["lead", "offsite_conversion.fb_pixel_lead", "onsite_conversion.lead_grouped"];

export type MetaInsights = {
  totals: { spend: number; impressions: number; clicks: number; ctr: number; cpc: number; conversions: number; revenue: number; roas: number; cpa: number };
  daily: { date: string; spend: number; clicks: number; conversions: number }[];
  campaigns: { id: string; name: string; spend: number; clicks: number; ctr: number; conversions: number; roas: number }[];
};

export async function getInsights(datePreset = "last_7d"): Promise<MetaInsights> {
  const cfg = await metaCfg();
  const act = actId(cfg);
  const fields = "spend,impressions,clicks,ctr,cpc,actions,action_values,purchase_roas";
  const [daily, camps] = await Promise.all([
    graph(cfg, `${act}/insights`, "GET", { fields, date_preset: datePreset, time_increment: 1, limit: 100 }),
    graph(cfg, `${act}/insights`, "GET", { fields: "campaign_id,campaign_name," + fields, date_preset: datePreset, level: "campaign", limit: 50 }),
  ]);
  const t = { spend: 0, impressions: 0, clicks: 0, ctr: 0, cpc: 0, conversions: 0, revenue: 0, roas: 0, cpa: 0 };
  const rows = (daily.data ?? []).map((r: any) => {
    const conv = sumActions(r.actions, CONV) || sumActions(r.actions, LEADS);
    const rev = sumActions(r.action_values, CONV);
    t.spend += Number(r.spend || 0);
    t.impressions += Number(r.impressions || 0);
    t.clicks += Number(r.clicks || 0);
    t.conversions += conv;
    t.revenue += rev;
    return { date: r.date_start, spend: Number(r.spend || 0), clicks: Number(r.clicks || 0), conversions: conv };
  });
  t.ctr = t.impressions ? (t.clicks / t.impressions) * 100 : 0;
  t.cpc = t.clicks ? t.spend / t.clicks : 0;
  t.roas = t.spend ? t.revenue / t.spend : 0;
  t.cpa = t.conversions ? t.spend / t.conversions : 0;
  const campaigns = (camps.data ?? []).map((r: any) => {
    const spend = Number(r.spend || 0);
    const rev = sumActions(r.action_values, CONV);
    return {
      id: r.campaign_id,
      name: r.campaign_name,
      spend,
      clicks: Number(r.clicks || 0),
      ctr: Number(r.ctr || 0),
      conversions: sumActions(r.actions, CONV) || sumActions(r.actions, LEADS),
      roas: spend ? rev / spend : 0,
    };
  });
  return { totals: t, daily: rows, campaigns };
}

// ---- Instagram ----
export async function replyToComment(commentId: string, message: string) {
  const cfg = await metaCfg();
  return graph(cfg, `${commentId}/replies`, "POST", { message });
}

export async function sendDirect(recipientId: string, text: string) {
  const cfg = await metaCfg();
  requireKeys(cfg, ["INSTAGRAM_BUSINESS_ID"], "Instagram");
  return graph(cfg, `${cfg.INSTAGRAM_BUSINESS_ID}/messages`, "POST", { recipient: { id: recipientId }, message: { text } });
}
