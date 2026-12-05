// Facebook Messenger (Página do Facebook): conversas, envio e atendimento pela IA
import { getConfig, requireKeys } from "./settings";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G = "https://graph.facebook.com/v23.0";

async function fb(path: string, init: { method?: string; params?: Record<string, string>; body?: unknown } = {}) {
  const cfg = await getConfig();
  requireKeys(cfg, ["FB_PAGE_ID", "FB_PAGE_TOKEN"], "Facebook Messenger");
  const qs = new URLSearchParams({ ...(init.params ?? {}), access_token: cfg.FB_PAGE_TOKEN.trim() });
  const res = await fetch(`${G}/${path}?${qs}`, {
    method: init.method ?? "GET",
    headers: { "Content-Type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(`Facebook: ${data.error?.error_user_msg || data.error?.message || res.statusText}`);
  return data;
}

export async function sendMessenger(psid: string, text: string) {
  const cfg = await getConfig();
  const d = await fb(`${cfg.FB_PAGE_ID}/messages`, { method: "POST", body: { recipient: { id: psid }, messaging_type: "RESPONSE", message: { text: text.slice(0, 1990) } } });
  return d.message_id as string | undefined;
}

export async function messengerProfileName(psid: string) {
  try { const d = await fb(psid, { params: { fields: "first_name,last_name,name" } }); return (d.name || [d.first_name, d.last_name].filter(Boolean).join(" ")) as string; }
  catch { return null; }
}

export async function listMessengerConversations() {
  const cfg = await getConfig();
  const d = await fb(`${cfg.FB_PAGE_ID}/conversations`, { params: { platform: "messenger", fields: "id,updated_time,participants,messages.limit(1){message,from,created_time}", limit: "50" } });
  return (d.data ?? []).map((c: any) => {
    const other = (c.participants?.data ?? []).find((p: any) => p.id !== cfg.FB_PAGE_ID) ?? {};
    const m = c.messages?.data?.[0];
    return { id: c.id, updated: c.updated_time, userId: other.id ?? "", username: other.name ?? "Usuário", last: m?.message ?? "📎 anexo", lastFromMe: m?.from?.id === cfg.FB_PAGE_ID };
  });
}

export async function messengerMessages(conversationId: string) {
  const cfg = await getConfig();
  const d = await fb(conversationId, { params: { fields: "messages.limit(40){id,message,from,created_time}" } });
  return (d.messages?.data ?? []).map((m: any) => ({ id: m.id, text: m.message ?? "", at: m.created_time, fromMe: m.from?.id === cfg.FB_PAGE_ID, attachment: null })).reverse();
}

export async function testFacebook() {
  const cfg = await getConfig();
  const d = await fb(cfg.FB_PAGE_ID, { params: { fields: "name" } });
  // Assina a Página no webhook do app (mensagens)
  await fb(`${cfg.FB_PAGE_ID}/subscribed_apps`, { method: "POST", params: { subscribed_fields: "messages,messaging_postbacks" } }).catch(() => {});
  return `Conectado à Página "${d.name}" – Messenger pronto.`;
}
