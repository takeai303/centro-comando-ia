import { api, body } from "@/lib/api";
import { withOrg } from "@/lib/context";
import { MASTER_ORG_ID } from "@/lib/auth";
import { getMasterConfig, saveSettings } from "@/lib/settings";
import { planKey } from "@/lib/subscription";

export const dynamic = "force-dynamic";

// Configuração do link universal de cadastro (Super Admin)
export const GET = api(async () => {
  const c = await getMasterConfig();
  return {
    enabled: c.SIGNUP_ENABLED !== "0", globalKeys: c.SIGNUP_GLOBAL_KEYS === "1", autoBlock: c.SIGNUP_AUTOBLOCK !== "0",
    links: { mensal: "/cadastro", anual: `/cadastro?plano=anual&k=${planKey("anual")}` },
    salesWebhook: Boolean(c.EXTERNAL_SALES_TOKEN),
    requirePayment: c.SIGNUP_REQUIRE_PAYMENT !== "0", asaasReady: Boolean(c.ASAAS_API_KEY),
    priceMonthly: c.PANEL_PRICE_MONTHLY || "97", priceYearly: c.PANEL_PRICE_YEARLY || "970",
  };
}, { superAdmin: true });

export const POST = api(async (req) => {
  const b = await body<{ enabled?: boolean; globalKeys?: boolean; autoBlock?: boolean; requirePayment?: boolean; priceMonthly?: string; priceYearly?: string }>(req);
  const v: Record<string, string> = {};
  if (b.enabled !== undefined) v.SIGNUP_ENABLED = b.enabled ? "1" : "0";
  if (b.globalKeys !== undefined) v.SIGNUP_GLOBAL_KEYS = b.globalKeys ? "1" : "0";
  if (b.autoBlock !== undefined) v.SIGNUP_AUTOBLOCK = b.autoBlock ? "1" : "0";
  if (b.requirePayment !== undefined) v.SIGNUP_REQUIRE_PAYMENT = b.requirePayment ? "1" : "0";
  const price = (x?: string) => { const n = Number(String(x ?? "").replace(",", ".")); if (!(n > 0)) throw new Error("Preço inválido."); return n.toFixed(2); };
  if (b.priceMonthly !== undefined) v.PANEL_PRICE_MONTHLY = price(b.priceMonthly);
  if (b.priceYearly !== undefined) v.PANEL_PRICE_YEARLY = price(b.priceYearly);
  await withOrg(MASTER_ORG_ID, () => saveSettings(v));
  return { ok: true };
}, { superAdmin: true });
