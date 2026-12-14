// WhatsApp API Oficial (Meta Cloud API): envio de modelos aprovados (disparos), texto/áudio dentro da janela de 24 h,
// lista e criação de modelos, dados do número e inscrição do webhook.
import { getConfig, saveSettings, appUrl } from "./settings";
import { currentOrgId } from "./context";
import crypto from "node:crypto";

const V = "v23.0";
const G = `https://graph.facebook.com/${V}`;

export async function cloudCfg() {
  const c = await getConfig();
  return { token: c.WA_CLOUD_TOKEN ?? "", phoneId: (c.WA_CLOUD_PHONE_ID ?? "").trim(), wabaId: (c.WA_CLOUD_WABA_ID ?? "").trim(), verify: c.WA_CLOUD_VERIFY ?? "" };
}
export async function cloudReady() { const c = await cloudCfg(); return Boolean(c.token && c.phoneId && c.wabaId); }

async function call(path: string, init: { method?: string; body?: unknown; form?: FormData } = {}) {
  const c = await cloudCfg();
  if (!c.token || !c.phoneId) throw new Error("Configure a API Oficial do WhatsApp em Configurações → WhatsApp API Oficial.");
  const r = await fetch(`${G}${path}`, {
    method: init.method ?? (init.body || init.form ? "POST" : "GET"),
    headers: { Authorization: `Bearer ${c.token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
    body: init.form ?? (init.body ? JSON.stringify(init.body) : undefined),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Meta: ${d?.error?.error_user_msg || d?.error?.message || r.statusText}`);
  return d;
}

const num = (to: string) => { let d = to.replace(/\D/g, ""); if (d.length === 10 || d.length === 11) d = `55${d}`; return d; };

// Modelo aprovado (obrigatório para começar conversa). params = variáveis {{1}}, {{2}}… do corpo
export async function cloudSendTemplate(to: string, name: string, lang = "pt_BR", params: string[] = []) {
  const c = await cloudCfg();
  const d = await call(`/${c.phoneId}/messages`, { body: {
    messaging_product: "whatsapp", to: num(to), type: "template",
    template: { name, language: { code: lang }, ...(params.length ? { components: [{ type: "body", parameters: params.map((t) => ({ type: "text", text: t || "-" })) }] } : {}) },
  } });
  return d?.messages?.[0]?.id as string | undefined;
}
// Texto livre: só dentro de 24 h depois da última mensagem do cliente
export async function cloudSendText(to: string, text: string) {
  const c = await cloudCfg();
  const d = await call(`/${c.phoneId}/messages`, { body: { messaging_product: "whatsapp", to: num(to), type: "text", text: { body: text, preview_url: true } } });
  return d?.messages?.[0]?.id as string | undefined;
}
export async function cloudSendAudio(to: string, mp3Base64: string) {
  const c = await cloudCfg();
  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("type", "audio/mpeg");
  form.append("file", new Blob([Buffer.from(mp3Base64, "base64")], { type: "audio/mpeg" }), "audio.mp3");
  const up = await call(`/${c.phoneId}/media`, { form });
  const d = await call(`/${c.phoneId}/messages`, { body: { messaging_product: "whatsapp", to: num(to), type: "audio", audio: { id: up.id } } });
  return d?.messages?.[0]?.id as string | undefined;
}

export type CloudTemplate = { name: string; language: string; status: string; category: string; body: string; vars: number };
export async function cloudTemplates(): Promise<CloudTemplate[]> {
  const c = await cloudCfg();
  if (!c.wabaId) throw new Error("Informe o WABA ID em Configurações → WhatsApp API Oficial.");
  const d = await call(`/${c.wabaId}/message_templates?limit=200&fields=name,language,status,category,components`);
  return (d.data ?? []).map((t: { name: string; language: string; status: string; category: string; components?: { type: string; text?: string }[] }) => {
    const body = t.components?.find((x) => x.type === "BODY")?.text ?? "";
    return { name: t.name, language: t.language, status: t.status, category: t.category, body, vars: (body.match(/\{\{\d+\}\}/g) ?? []).length };
  });
}
// Cria um modelo e envia para aprovação da Meta ({nome} vira {{1}})
export async function cloudCreateTemplate(o: { name: string; category: "MARKETING" | "UTILITY"; body: string; example?: string }) {
  const c = await cloudCfg();
  const name = o.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 60);
  if (!name) throw new Error("Dê um nome ao modelo.");
  const text = o.body.replace(/\{nome\}/gi, "{{1}}").trim();
  if (!text) throw new Error("Escreva a mensagem do modelo.");
  const hasVar = /\{\{1\}\}/.test(text);
  return call(`/${c.wabaId}/message_templates`, { body: {
    name, language: "pt_BR", category: o.category,
    components: [{ type: "BODY", text, ...(hasVar ? { example: { body_text: [[o.example || "Maria"]] } } : {}) }],
  } });
}
export async function cloudPhoneInfo() {
  const c = await cloudCfg();
  return call(`/${c.phoneId}?fields=display_phone_number,verified_name,quality_rating,code_verification_status,messaging_limit_tier`);
}
// Liga o webhook: o app passa a receber as mensagens e status desta conta
export async function cloudSubscribe() {
  const c = await cloudCfg();
  return call(`/${c.wabaId}/subscribed_apps`, { method: "POST" });
}
// Verify token do webhook (gerado uma vez) e endereço para colar na Meta
export async function cloudWebhookInfo() {
  let { verify } = await cloudCfg();
  if (!verify) { verify = crypto.randomBytes(12).toString("hex"); await saveSettings({ WA_CLOUD_VERIFY: verify }); }
  return { url: `${appUrl()}/api/webhooks/whatsapp-cloud?org=${currentOrgId()}`, verify };
}
