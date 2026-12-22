// Instagram Direct (Graph API) — sem anúncios
import { getConfig, requireKeys, type Config } from "./settings";
import { igToken } from "./instagram-login";

async function graph(cfg: Config, path: string, method: "GET" | "POST" = "GET", params: Record<string, unknown> = {}) {
  // Conectado pelo botão "Conectar Instagram" (login do Instagram) → graph.instagram.com
  const base = process.env.DRB_TEST_IG_URL ? process.env.DRB_TEST_IG_URL : cfg.IG_LOGIN_MODE === "instagram" ? "https://graph.instagram.com/v23.0" : `https://graph.facebook.com/${cfg.META_API_VERSION || "v23.0"}`;
  if (cfg.IG_LOGIN_MODE === "instagram") cfg = { ...cfg, META_ACCESS_TOKEN: await igToken() };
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
    throw new Error(`Instagram API: ${e.error_user_msg || e.message || res.statusText}`);
  }
  return data;
}

// Conectado pelo login do Facebook: o Direct é enviado pela Página ligada ao Instagram
const sender = (cfg: Config) => (cfg.IG_LOGIN_MODE === "facebook" && cfg.FB_PAGE_ID ? cfg.FB_PAGE_ID : cfg.INSTAGRAM_BUSINESS_ID);

async function igCfg() {
  const cfg = await getConfig();
  requireKeys(cfg, ["META_ACCESS_TOKEN", "INSTAGRAM_BUSINESS_ID"], "Instagram Direct");
  return cfg;
}

export async function testInstagram() {
  const cfg = await igCfg();
  const me = await graph(cfg, cfg.IG_LOGIN_MODE === "instagram" ? "me" : cfg.INSTAGRAM_BUSINESS_ID, "GET", { fields: "username,name" });
  return `Instagram conectado: @${me.username ?? me.name ?? cfg.INSTAGRAM_BUSINESS_ID}`;
}

export async function sendDirect(recipientId: string, text: string) {
  const cfg = await igCfg();
  return graph(cfg, `${sender(cfg)}/messages`, "POST", { recipient: { id: recipientId }, message: { text } });
}

export async function instagramProfileName(userId: string): Promise<string | null> {
  try {
    const cfg = await igCfg();
    const p = await graph(cfg, userId, "GET", { fields: "name,username" });
    return p.name || p.username || null;
  } catch {
    return null;
  }
}

// Resposta privada a um comentário: 1 mensagem no Direct de quem comentou (até 7 dias depois do comentário)
// Legenda do post/Reels comentado (para a IA responder de acordo com o conteúdo)
export async function mediaCaption(mediaId: string) {
  if (!mediaId) return "";
  const cfg = await getConfig();
  const d = await graph(cfg, mediaId, "GET", { fields: "caption" }).catch(() => null);
  return String(d?.caption ?? "").slice(0, 1500);
}

export async function sendPrivateReply(commentId: string, text: string) {
  const cfg = await igCfg();
  return graph(cfg, `${sender(cfg)}/messages`, "POST", { recipient: { comment_id: commentId }, message: { text } });
}

// Responde o comentário em público, embaixo do comentário
export async function replyComment(commentId: string, text: string) {
  const cfg = await igCfg();
  return graph(cfg, `${commentId}/replies`, "POST", { message: text });
}

// Envia imagem/vídeo/áudio/arquivo no Direct (URL pública)
export async function sendDirectAttachment(recipientId: string, type: "image" | "video" | "audio" | "file", url: string) {
  const cfg = await igCfg();
  return graph(cfg, `${sender(cfg)}/messages`, "POST", { recipient: { id: recipientId }, message: { attachment: { type, payload: { url } } } });
}
