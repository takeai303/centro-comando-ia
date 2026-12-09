import { api, body } from "@/lib/api";
import { withOrg } from "@/lib/context";
import { MASTER_ORG_ID } from "@/lib/auth";
import { getMasterConfig, saveSettings } from "@/lib/settings";
import { planKey } from "@/lib/subscription";
import { planPrices } from "@/lib/billing";
import { PLANS_ALL as PLANS } from "@/lib/modules";

export const dynamic = "force-dynamic";

// Configuração do link universal de cadastro (Super Admin)
export const GET = api(async () => {
  const c = await getMasterConfig();
  return {
    enabled: c.SIGNUP_ENABLED !== "0", globalKeys: c.SIGNUP_GLOBAL_KEYS === "1", autoBlock: c.SIGNUP_AUTOBLOCK !== "0",
    links: { mensal: "/cadastro", anual: `/cadastro?plano=anual&k=${planKey("anual")}` },
    salesWebhook: Boolean(c.EXTERNAL_SALES_TOKEN),
    requirePayment: c.SIGNUP_REQUIRE_PAYMENT !== "0", asaasReady: Boolean(c.ASAAS_API_KEY),
    priceMonthly: c.PANEL_PRICE_MONTHLY || "97", priceYearly: c.PANEL_PRICE_YEARLY || "970", plans: await planPrices(), vslUrl: c.VSL_VIDEO_URL || "", vslSeconds: c.VSL_REVEAL_SECONDS || "0", tourUrl: c.TOUR_VIDEO_URL || "",
  };
}, { superAdmin: true });

export const POST = api(async (req) => {
  const b = await body<{ enabled?: boolean; globalKeys?: boolean; autoBlock?: boolean; requirePayment?: boolean; priceMonthly?: string; priceYearly?: string; plans?: Record<string, Record<string, number>>; vslUrl?: string; vslSeconds?: string; tourUrl?: string }>(req);
  const v: Record<string, string> = {};
  if (b.enabled !== undefined) v.SIGNUP_ENABLED = b.enabled ? "1" : "0";
  if (b.globalKeys !== undefined) v.SIGNUP_GLOBAL_KEYS = b.globalKeys ? "1" : "0";
  if (b.autoBlock !== undefined) v.SIGNUP_AUTOBLOCK = b.autoBlock ? "1" : "0";
  if (b.requirePayment !== undefined) v.SIGNUP_REQUIRE_PAYMENT = b.requirePayment ? "1" : "0";
  const price = (x?: string) => { const n = Number(String(x ?? "").replace(",", ".")); if (!(n > 0)) throw new Error("Preço inválido."); return n.toFixed(2); };
  if (b.priceMonthly !== undefined) v.PANEL_PRICE_MONTHLY = price(b.priceMonthly);
  if (b.priceYearly !== undefined) v.PANEL_PRICE_YEARLY = price(b.priceYearly);
  if (b.vslUrl !== undefined) {
    const u = String(b.vslUrl).trim();
    if (u && !/^https:\/\//.test(u)) throw new Error("Cole o link completo do vídeo (https://…).");
    v.VSL_VIDEO_URL = u;
  }
  if (b.tourUrl !== undefined) {
    const u = String(b.tourUrl).trim();
    if (u && !/^https:\/\//.test(u)) throw new Error("Cole o link completo do vídeo do tour (https://…).");
    v.TOUR_VIDEO_URL = u;
  }
  if (b.vslSeconds !== undefined) v.VSL_REVEAL_SECONDS = String(Math.max(0, Math.min(7200, Math.round(Number(b.vslSeconds) || 0))));
  if (b.plans) {
    const clean: Record<string, Record<string, number>> = {};
    for (const p of PLANS) {
      const x = b.plans[p.id] ?? {};
      clean[p.id] = {};
      for (const k of ["monthly", "yearly", "monthlyKeys", "yearlyKeys"]) {
        const n = Math.round(Number(x[k] ?? 0) * 100) / 100;
        if (!(k.endsWith("Keys") && !p.keysOption) && !(n > 0)) throw new Error(`Preço inválido no plano ${p.name}.`);
        clean[p.id][k] = n;
      }
    }
    v.PLANS_PRICES = JSON.stringify(clean);
  }
  await withOrg(MASTER_ORG_ID, () => saveSettings(v));
  return { ok: true };
}, { superAdmin: true });
