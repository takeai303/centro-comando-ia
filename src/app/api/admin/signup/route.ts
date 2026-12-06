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
  };
}, { superAdmin: true });

export const POST = api(async (req) => {
  const b = await body<{ enabled?: boolean; globalKeys?: boolean; autoBlock?: boolean }>(req);
  const v: Record<string, string> = {};
  if (b.enabled !== undefined) v.SIGNUP_ENABLED = b.enabled ? "1" : "0";
  if (b.globalKeys !== undefined) v.SIGNUP_GLOBAL_KEYS = b.globalKeys ? "1" : "0";
  if (b.autoBlock !== undefined) v.SIGNUP_AUTOBLOCK = b.autoBlock ? "1" : "0";
  await withOrg(MASTER_ORG_ID, () => saveSettings(v));
  return { ok: true };
}, { superAdmin: true });
