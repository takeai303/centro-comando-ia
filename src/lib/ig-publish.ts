// Publicação de Reels no Instagram conectado ao painel (agora ou agendado).
// Fluxo da API: cria o contêiner (vídeo + legenda) → a Meta processa → publica.
import { prisma } from "./db";
import { getConfig, appUrl } from "./settings";
import { currentOrgId, withOrg, withSystem } from "./context";
import { igToken } from "./instagram-login";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function ig(path: string, method: "GET" | "POST" = "GET", params: Record<string, string> = {}) {
  const cfg = await getConfig();
  if (!cfg.META_ACCESS_TOKEN || !cfg.INSTAGRAM_BUSINESS_ID) throw new Error("Instagram não conectado no painel. Conecte em Configurações → Instagram.");
  const base = cfg.IG_LOGIN_MODE === "instagram" ? "https://graph.instagram.com/v23.0" : `https://graph.facebook.com/${cfg.META_API_VERSION || "v23.0"}`;
  const q = new URLSearchParams({ ...params, access_token: await igToken() });
  const r = await fetch(method === "GET" ? `${base}/${path}?${q}` : `${base}/${path}`, { method, ...(method === "POST" ? { body: q } : {}), cache: "no-store", signal: AbortSignal.timeout(60000) });
  const d: any = await r.json().catch(() => ({}));
  if (!r.ok || d.error) {
    const e = d.error ?? {};
    const msg = e.error_user_msg || e.message || r.statusText;
    if (/permission|scope|not authorized|\(#10\)|\(#200\)/i.test(msg)) throw new Error("A conexão do Instagram não tem permissão para publicar. No painel, clique em Reconectar Instagram e aceite a permissão de publicar conteúdo.");
    throw new Error(`Instagram: ${msg}`);
  }
  return d;
}

export async function igPublishStatus() {
  const cfg = await getConfig();
  if (!cfg.META_ACCESS_TOKEN || !cfg.INSTAGRAM_BUSINESS_ID) return { connected: false, canPublish: false, username: "", reason: "Instagram não conectado." };
  try {
    const d = await ig(`${cfg.INSTAGRAM_BUSINESS_ID}/content_publishing_limit`, "GET", { fields: "quota_usage,config" });
    const q = d.data?.[0];
    return { connected: true, canPublish: true, username: cfg.IG_USERNAME || "", mode: cfg.IG_LOGIN_MODE || "", used: q?.quota_usage ?? 0, limit: q?.config?.quota_total ?? 50, reason: "" };
  } catch (e) { return { connected: true, canPublish: false, username: cfg.IG_USERNAME || "", mode: cfg.IG_LOGIN_MODE || "", reason: (e as Error).message }; }
}

const absUrl = (u: string) => (u.startsWith("http") ? u : `${appUrl()}${u.startsWith("/") ? "" : "/"}${u}`);

// Avança uma postagem: cria o contêiner, confere o processamento e publica
export async function stepPost(id: string): Promise<any> {
  const p = await prisma.igPost.findUnique({ where: { id } });
  if (!p || !["pending", "processing"].includes(p.status)) return p;
  const cfg = await getConfig();
  const uid = cfg.INSTAGRAM_BUSINESS_ID;
  try {
    let container = p.containerId;
    if (!container) {
      const c = await ig(`${uid}/media`, "POST", { media_type: "REELS", video_url: absUrl(p.videoUrl), caption: p.caption.slice(0, 2200), share_to_feed: "true" });
      container = String(c.id);
      await prisma.igPost.update({ where: { id }, data: { containerId: container, status: "processing", error: "" } });
    }
    const st = await ig(container, "GET", { fields: "status_code,status" });
    if (st.status_code === "ERROR" || st.status_code === "EXPIRED") throw new Error(`O Instagram recusou o vídeo (${st.status || st.status_code}). Confira se é vertical, MP4 e entre 3 s e 15 min.`);
    if (st.status_code !== "FINISHED") return prisma.igPost.findUnique({ where: { id } });
    const pub = await ig(`${uid}/media_publish`, "POST", { creation_id: container });
    const media = await ig(String(pub.id), "GET", { fields: "permalink" }).catch(() => ({}));
    return prisma.igPost.update({ where: { id }, data: { status: "published", igMediaId: String(pub.id), permalink: media.permalink ?? "", publishedAt: new Date(), error: "" } });
  } catch (e) {
    return prisma.igPost.update({ where: { id }, data: { status: "error", error: (e as Error).message.slice(0, 500) } });
  }
}

// Cria a postagem. Sem data = publica agora (espera até ~50 s pelo processamento; se demorar, o cron termina).
export async function createIgPost(o: { reelId?: string; videoUrl?: string; title?: string; caption: string; at?: Date | null; by?: string }) {
  let videoUrl = o.videoUrl ?? "", title = o.title ?? "";
  if (o.reelId) {
    const r = await prisma.reel.findFirst({ where: { id: o.reelId } });
    if (!r) throw new Error("Reel não encontrado na biblioteca.");
    videoUrl = r.videoUrl; title = r.title;
  }
  if (!videoUrl) throw new Error("O Reel ainda não tem vídeo.");
  const now = !o.at || o.at.getTime() <= Date.now() + 60_000;
  const post = await prisma.igPost.create({ data: { organizationId: currentOrgId(), reelId: o.reelId ?? null, title, videoUrl, caption: o.caption, scheduledAt: o.at ?? new Date(), by: o.by ?? "painel" } });
  if (!now) return post;
  let cur: any = post;
  const started = Date.now();
  while (Date.now() - started < 50_000) {
    cur = await stepPost(post.id);
    if (!cur || cur.status !== "processing" && cur.status !== "pending") break;
    await new Promise((r) => setTimeout(r, 5000));
  }
  return cur;
}

// Cron (a cada minuto): publica as agendadas e termina as que estavam processando
export async function runIgPosts() {
  const due = await withSystem(() => prisma.igPost.findMany({ where: { OR: [{ status: "pending", scheduledAt: { lte: new Date() } }, { status: "processing" }] }, take: 20, select: { id: true, organizationId: true } }));
  let done = 0;
  for (const p of due) { const r: any = await withOrg(p.organizationId, () => stepPost(p.id)).catch(() => null); if (r?.status === "published") done++; }
  return { checked: due.length, published: done };
}
