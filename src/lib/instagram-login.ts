// "Conectar Instagram" em 1 clique (Instagram API com login do Instagram) + caixa do Direct.
import crypto from "node:crypto";
import { getConfig, getMasterConfig, saveSettings, appUrl } from "./settings";
import { currentOrgId } from "./context";

/* eslint-disable @typescript-eslint/no-explicit-any */
const IG = "https://graph.instagram.com/v23.0";
export const IG_SCOPES = "instagram_business_basic,instagram_business_manage_messages,instagram_business_manage_comments,instagram_business_content_publish";

export async function igAppCreds() {
  const m = await getMasterConfig();
  const appId = process.env.INSTAGRAM_APP_ID || m.INSTAGRAM_APP_ID || "";
  const appSecret = process.env.INSTAGRAM_APP_SECRET || m.INSTAGRAM_APP_SECRET || "";
  return { appId, appSecret };
}

export const igRedirectUri = (req?: Request) => `${appUrl(req)}/api/oauth/instagram/callback`;

export function igState(org: string) {
  const ts = Date.now().toString(36);
  const sig = crypto.createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`ig:${org}:${ts}`).digest("hex").slice(0, 24);
  return `${org}.${ts}.${sig}`;
}
export function checkIgState(state: string) {
  const [org, ts, sig] = state.split(".");
  if (!org || !ts || !sig) return null;
  const exp = crypto.createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`ig:${org}:${ts}`).digest("hex").slice(0, 24);
  if (exp !== sig || Date.now() - parseInt(ts, 36) > 30 * 60_000) return null;
  return org;
}

export async function igAuthUrl(req: Request) {
  const { appId } = await igAppCreds();
  if (!appId) throw new Error("O Super Admin ainda não cadastrou o App do Instagram (Configurações → App do Instagram).");
  const qs = new URLSearchParams({ client_id: appId, redirect_uri: igRedirectUri(req), response_type: "code", scope: IG_SCOPES, state: igState(currentOrgId()), enable_fb_login: "0", force_authentication: "1" });
  return `https://www.instagram.com/oauth/authorize?${qs}`;
}

export async function igExchange(code: string, req: Request) {
  const { appId, appSecret } = await igAppCreds();
  const r1 = await fetch("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    body: new URLSearchParams({ client_id: appId, client_secret: appSecret, grant_type: "authorization_code", redirect_uri: igRedirectUri(req), code: code.replace(/#_$/, "") }),
  });
  const short = await r1.json().catch(() => ({}));
  if (!r1.ok || !short.access_token) throw new Error(`Instagram: ${short.error_message || short.error?.message || "falha ao autorizar"}`);
  const r2 = await fetch(`https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(appSecret)}&access_token=${encodeURIComponent(short.access_token)}`);
  const long = await r2.json().catch(() => ({}));
  const token = long.access_token || short.access_token;
  const me = await (await fetch(`${IG}/me?fields=user_id,username,name&access_token=${encodeURIComponent(token)}`)).json();
  if (me.error) throw new Error(`Instagram: ${me.error.message}`);
  // Recebe as DMs no webhook (app compartilhado → organização encontrada pelo ID do Instagram)
  await fetch(`${IG}/me/subscribed_apps?subscribed_fields=messages,messaging_postbacks,comments&access_token=${encodeURIComponent(token)}`, { method: "POST" }).catch(() => {});
  await saveSettings({
    META_ACCESS_TOKEN: token,
    INSTAGRAM_BUSINESS_ID: String(me.user_id ?? me.id),
    IG_LOGIN_MODE: "instagram",
    IG_COMMENTS_SUB: "1",
    IG_USERNAME: me.username ?? "",
    IG_TOKEN_EXPIRES_AT: String(Date.now() + Number(long.expires_in || 5184000) * 1000),
  });
  return me.username as string;
}

// Contas já conectadas antes: passa a receber também os comentários (uma vez só)
export async function igSubscribeComments() {
  const cfg = await getConfig();
  if (cfg.IG_LOGIN_MODE !== "instagram" || !cfg.META_ACCESS_TOKEN || cfg.IG_COMMENTS_SUB === "1" || cfg.IG_COMMENT_DM === "off") return;
  const token = await igToken();
  const r = await fetch(`${IG}/me/subscribed_apps?subscribed_fields=messages,messaging_postbacks,comments&access_token=${encodeURIComponent(token)}`, { method: "POST" }).then((x) => x.json()).catch(() => ({}));
  if (r.success) await saveSettings({ IG_COMMENTS_SUB: "1" });
}

export async function igDisconnect() {
  await saveSettings({ META_ACCESS_TOKEN: "", INSTAGRAM_BUSINESS_ID: "", IG_LOGIN_MODE: "", IG_USERNAME: "", IG_TOKEN_EXPIRES_AT: "", IG_COMMENTS_SUB: "" });
}

// Token de 60 dias: renova sozinho quando faltar menos de 10 dias
export async function igToken() {
  const cfg = await getConfig();
  if (!cfg.META_ACCESS_TOKEN) throw new Error("Instagram não conectado. Clique em 'Conectar Instagram'.");
  const exp = Number(cfg.IG_TOKEN_EXPIRES_AT || 0);
  if (cfg.IG_LOGIN_MODE === "instagram" && exp && exp - Date.now() < 10 * 86400_000) {
    const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(cfg.META_ACCESS_TOKEN)}`).then((x) => x.json()).catch(() => ({}));
    if (r.access_token) {
      await saveSettings({ META_ACCESS_TOKEN: r.access_token, IG_TOKEN_EXPIRES_AT: String(Date.now() + Number(r.expires_in || 5184000) * 1000) });
      return r.access_token as string;
    }
  }
  return cfg.META_ACCESS_TOKEN;
}

async function igGet(path: string, params: Record<string, string> = {}) {
  const cfg = await getConfig();
  const token = await igToken();
  const base = cfg.IG_LOGIN_MODE === "instagram" ? IG : `https://graph.facebook.com/${cfg.META_API_VERSION || "v23.0"}`;
  const res = await fetch(`${base}/${path}?${new URLSearchParams({ ...params, access_token: token })}`, { cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(`Instagram: ${data.error?.error_user_msg || data.error?.message || res.statusText}`);
  return data;
}

export type IgConversation = { id: string; updated: string; userId: string; username: string; last: string; lastFromMe: boolean };

export async function listConversations(): Promise<IgConversation[]> {
  const cfg = await getConfig();
  const me = cfg.INSTAGRAM_BUSINESS_ID;
  const owner = cfg.IG_LOGIN_MODE === "instagram" ? "me" : cfg.IG_LOGIN_MODE === "facebook" && cfg.FB_PAGE_ID ? cfg.FB_PAGE_ID : me;
  const d = await igGet(`${owner}/conversations`, { platform: "instagram", fields: "id,updated_time,participants,messages.limit(1){message,from,created_time}", limit: "50" });
  return (d.data ?? []).map((c: any) => {
    const other = (c.participants?.data ?? []).find((p: any) => p.id !== me && p.username !== cfg.IG_USERNAME) ?? c.participants?.data?.[0] ?? {};
    const m = c.messages?.data?.[0];
    return { id: c.id, updated: c.updated_time, userId: other.id ?? "", username: other.username ?? other.name ?? "usuário", last: m?.message ?? "📎 mídia", lastFromMe: m?.from?.id === me };
  });
}

export async function conversationMessages(id: string) {
  const cfg = await getConfig();
  const d = await igGet(id, { fields: "messages.limit(40){id,message,from,created_time,attachments{image_data,video_data,file_url}}" });
  return (d.messages?.data ?? []).map((m: any) => ({
    id: m.id, text: m.message ?? "", at: m.created_time, fromMe: m.from?.id === cfg.INSTAGRAM_BUSINESS_ID || m.from?.username === cfg.IG_USERNAME,
    attachment: m.attachments?.data?.[0]?.image_data?.url ?? m.attachments?.data?.[0]?.file_url ?? null,
  })).reverse();
}
