// ManyChat (Instagram Direct): webhook "External Request" + envio proativo pela API (opcional)
import crypto from "node:crypto";
import { getConfig, saveSettings } from "./settings";
import { currentOrgId } from "./context";

export async function manychatKey(create = true) {
  const cfg = await getConfig();
  let k = cfg.MANYCHAT_WEBHOOK_KEY;
  if (!k && create) {
    k = crypto.randomBytes(16).toString("hex");
    await saveSettings({ MANYCHAT_WEBHOOK_KEY: k });
  }
  return k;
}

export function manychatUrl(base: string, key: string) {
  return `${base}/.netlify/functions/manychat-webhook?org=${currentOrgId()}&key=${key}`;
}

// Resposta no formato Dynamic Content v2 do ManyChat
export function manychatResponse(texts: string[], media: { url: string; type: string; name: string }[] = []) {
  const messages: Record<string, string>[] = texts.filter(Boolean).map((text) => ({ type: "text", text: text.slice(0, 1900) }));
  for (const m of media) {
    if (m.type === "image") messages.push({ type: "image", url: m.url });
    else messages.push({ type: "text", text: `${m.name}: ${m.url}` });
  }
  return { version: "v2", content: { type: "instagram", messages } };
}

// Envio fora do webhook (ex.: humano respondendo pelo CRM, follow-up). Exige a API Key do ManyChat.
export async function sendManyChat(subscriberId: string, text: string): Promise<string | undefined> {
  const cfg = await getConfig();
  if (!cfg.MANYCHAT_API_KEY) throw new Error("ManyChat: cadastre a API Key em Configurações → Instagram / ManyChat para enviar mensagens fora do fluxo.");
  const res = await fetch("https://api.manychat.com/fb/sending/sendContent", {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.MANYCHAT_API_KEY}`, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ subscriber_id: Number(subscriberId) || subscriberId, data: { version: "v2", content: { type: "instagram", messages: [{ type: "text", text }] } }, message_tag: "ACCOUNT_UPDATE" }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.status === "error") throw new Error(`ManyChat: ${data.message ?? data.details?.messages?.[0]?.message ?? res.statusText}`);
  return undefined;
}

export async function testManyChat() {
  const cfg = await getConfig();
  if (!cfg.MANYCHAT_API_KEY) return "Webhook pronto. (API Key não cadastrada – só é necessária para envios proativos.)";
  const res = await fetch("https://api.manychat.com/fb/page/getInfo", { headers: { Authorization: `Bearer ${cfg.MANYCHAT_API_KEY}`, accept: "application/json" } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.status !== "success") throw new Error(`ManyChat: ${data.message ?? res.statusText}`);
  return `ManyChat conectado: ${data.data?.name ?? "conta"}`;
}
