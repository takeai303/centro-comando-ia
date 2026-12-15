import { api, body } from "@/lib/api";
import { cloudCfg, cloudTemplates, cloudCreateTemplate, cloudPhoneInfo, cloudSubscribe, cloudWebhookInfo } from "@/lib/wa-cloud";

export const dynamic = "force-dynamic";

// Situação da API Oficial: configurada?, número, modelos e dados do webhook
export const GET = api(async () => {
  const c = await cloudCfg();
  const webhook = await cloudWebhookInfo();
  if (!c.token || !c.phoneId || !c.wabaId) return { ready: false, webhook, missing: [!c.token && "Token de acesso", !c.phoneId && "Phone number ID", !c.wabaId && "WABA ID"].filter(Boolean) };
  const [phone, templates] = await Promise.all([cloudPhoneInfo().catch((e) => ({ error: (e as Error).message })), cloudTemplates().catch((e) => ({ error: (e as Error).message }))]);
  return { ready: true, webhook, phone, templates };
}, { module: ["prospeccao", "disparo"] });

export const POST = api(async (req, _ctx, app) => {
  if (app.role === "vendedor" || app.role === "contador") throw new Error("Apenas o administrador.");
  const b = await body<{ action: "create_template" | "subscribe"; name?: string; category?: "MARKETING" | "UTILITY"; text?: string }>(req);
  if (b.action === "subscribe") { await cloudSubscribe(); return { ok: true }; }
  if (b.action === "create_template") { await cloudCreateTemplate({ name: b.name ?? "", category: b.category === "UTILITY" ? "UTILITY" : "MARKETING", body: b.text ?? "" }); return { ok: true }; }
  throw new Error("Ação inválida.");
}, { module: ["prospeccao", "disparo"] });
