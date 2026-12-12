// Espião de Anúncios: encontra anúncios de concorrentes e grandes anunciantes, mede há quanto tempo
// estão no ar e quantas variações rodam (sinais de anúncio vencedor), salva e analisa com IA.
// Fontes oficiais: Biblioteca de Anúncios da Meta, Central de Transparência do Google e TikTok Creative Center.
import { metaGraph, metaAnyToken } from "./meta-ads";
import { generateJSON } from "./ai";
import { getConfig, saveSettings } from "./settings";

export const SPY_COUNTRIES = [["BR", "Brasil"], ["PT", "Portugal"], ["US", "Estados Unidos"], ["ES", "Espanha"], ["FR", "França"], ["DE", "Alemanha"], ["IT", "Itália"], ["GB", "Reino Unido"], ["MX", "México"], ["AR", "Argentina"]] as const;
const EU = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"];

// Links prontos para as bibliotecas oficiais (abrem já filtrados)
export function spyLinks(q: string, country: string) {
  const cc = (country || "BR").toUpperCase();
  const k = encodeURIComponent(q.trim());
  return {
    meta: `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${cc}&q=${k}&search_type=keyword_unordered&media_type=all`,
    google: `https://adstransparency.google.com/?region=${cc}`,
    tiktok: `https://ads.tiktok.com/business/creativecenter/inspiration/topads/pc/pt?region=${cc}`,
  };
}

type RawAd = { id: string; page_id?: string; page_name?: string; ad_delivery_start_time?: string; ad_delivery_stop_time?: string; ad_creative_bodies?: string[]; ad_creative_link_titles?: string[]; ad_creative_link_captions?: string[]; publisher_platforms?: string[]; eu_total_reach?: number; languages?: string[] };
export type SpyAd = { id: string; page: string; pageId: string; start: string; stop: string; days: number; active: boolean; text: string; title: string; domain: string; platforms: string[]; reach: number | null; variations: number; pageAds: number; winner: boolean; url: string; images?: string[]; video?: string; poster?: string; cta?: string; landing?: string; pageImage?: string };

const norm = (t: string) => t.toLowerCase().replace(/\s+/g, " ").replace(/[^\p{L}\p{N} ]/gu, "").slice(0, 120);

// Busca dentro do painel (API oficial): traz anúncios comerciais que rodaram na União Europeia
// (ex.: Portugal, ótimo para anúncios em português). Anúncios só do Brasil a Meta mostra apenas no site da Biblioteca.
export async function spySearch(o: { q: string; country: string; active: boolean; platform?: string }) {
  const cc = (o.country || "PT").toUpperCase();
  if ((await getConfig()).APIFY_TOKEN) return apifySearch(o);
  if (!EU.includes(cc)) throw new Error("A Meta só libera a busca automática para anúncios que rodaram na União Europeia (ex.: Portugal). Para o Brasil, use o botão 'Abrir na Biblioteca da Meta'.");
  if (!o.q.trim()) throw new Error("Digite uma palavra-chave ou o nome do anunciante.");
  const token = await metaAnyToken();
  const params: Record<string, string> = {
    search_terms: o.q.trim(), ad_reached_countries: JSON.stringify([cc]), ad_active_status: o.active ? "ACTIVE" : "ALL", ad_type: "ALL", limit: "120",
    fields: "id,page_id,page_name,ad_delivery_start_time,ad_delivery_stop_time,ad_creative_bodies,ad_creative_link_titles,ad_creative_link_captions,publisher_platforms,eu_total_reach,languages",
  };
  if (o.platform) params.publisher_platforms = JSON.stringify([o.platform.toUpperCase()]);
  let raw: RawAd[] = [];
  try { raw = (await metaGraph<{ data: RawAd[] }>("ads_archive", params, token)).data ?? []; }
  catch (e) {
    const m = (e as Error).message;
    if (/permission|access|identity|ads_archive|10\b|2332/i.test(m)) throw new Error("A sua conta do Facebook ainda não tem acesso à API da Biblioteca de Anúncios. Libere em facebook.com/ID (confirmação de identidade) e tente de novo. Enquanto isso, use 'Abrir na Biblioteca da Meta'.");
    throw e;
  }
  const now = Date.now();
  const byPage = new Map<string, number>(); const byText = new Map<string, number>();
  for (const a of raw) { byPage.set(a.page_id ?? "", (byPage.get(a.page_id ?? "") ?? 0) + 1); const k = `${a.page_id}|${norm(a.ad_creative_bodies?.[0] ?? a.ad_creative_link_titles?.[0] ?? "")}`; byText.set(k, (byText.get(k) ?? 0) + 1); }
  const ads: SpyAd[] = raw.map((a) => {
    const start = a.ad_delivery_start_time ?? "";
    const stop = a.ad_delivery_stop_time ?? "";
    const days = start ? Math.max(0, Math.round(((stop ? Date.parse(stop) : now) - Date.parse(start)) / 86400000)) : 0;
    const variations = byText.get(`${a.page_id}|${norm(a.ad_creative_bodies?.[0] ?? a.ad_creative_link_titles?.[0] ?? "")}`) ?? 1;
    const pageAds = byPage.get(a.page_id ?? "") ?? 1;
    return {
      id: a.id, page: a.page_name ?? "", pageId: a.page_id ?? "", start, stop, days, active: !stop,
      text: (a.ad_creative_bodies?.[0] ?? "").slice(0, 600), title: a.ad_creative_link_titles?.[0] ?? "", domain: a.ad_creative_link_captions?.[0] ?? "",
      platforms: (a.publisher_platforms ?? []).map((x) => x.toLowerCase()), reach: a.eu_total_reach ?? null, variations, pageAds,
      winner: days >= 30 && (variations >= 3 || pageAds >= 5), url: `https://www.facebook.com/ads/library/?id=${a.id}`,
    };
  });
  // Mostra um anúncio por texto (o mais antigo), com os vencedores primeiro
  const seen = new Set<string>();
  const uniq = ads.sort((x, y) => Number(y.winner) - Number(x.winner) || y.days - x.days).filter((a) => { const k = `${a.pageId}|${norm(a.text || a.title)}`; if (seen.has(k)) return false; seen.add(k); return true; });
  return { country: cc, total: raw.length, ads: uniq.slice(0, 60) };
}

// ---------- Anúncios salvos (swipe file) ----------
export type SavedAd = { id: string; at: string; page: string; url: string; landing: string; text: string; start: string; variations: number; platform: string; notes: string; analysis?: SpyAnalysis | null };
export type SpyAnalysis = { nota: number; gancho: string; oferta: string; angulo: string; publico: string; por_que_funciona: string[]; como_adaptar: string[]; anuncio_adaptado: string };

export async function spyList(): Promise<SavedAd[]> {
  const raw = (await getConfig()).SPY_SAVED;
  try { const v = JSON.parse(raw || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
async function spyWrite(list: SavedAd[]) { await saveSettings({ SPY_SAVED: list.length ? JSON.stringify(list.slice(0, 200)) : "" }); }

export async function spySave(a: Partial<SavedAd>) {
  const list = await spyList();
  const item: SavedAd = {
    id: Math.random().toString(36).slice(2, 10), at: new Date().toISOString(), page: String(a.page ?? "").slice(0, 120), url: String(a.url ?? "").slice(0, 500),
    landing: String(a.landing ?? "").slice(0, 500), text: String(a.text ?? "").slice(0, 3000), start: String(a.start ?? "").slice(0, 30),
    variations: Math.max(0, Number(a.variations) || 0), platform: String(a.platform ?? "").slice(0, 40), notes: String(a.notes ?? "").slice(0, 1000), analysis: null,
  };
  if (!item.text && !item.url) throw new Error("Cole o link do anúncio ou o texto dele.");
  await spyWrite([item, ...list.filter((x) => !(item.url && x.url === item.url))]);
  return item;
}
export async function spyDelete(id: string) { await spyWrite((await spyList()).filter((x) => x.id !== id)); }

// A IA lê o anúncio (texto, página de destino e sinais) e explica a estratégia e como adaptar para o seu negócio
export async function spyAnalyze(id: string) {
  const list = await spyList();
  const a = list.find((x) => x.id === id);
  if (!a) throw new Error("Anúncio não encontrado.");
  const cfg = await getConfig();
  const days = a.start ? Math.round((Date.now() - Date.parse(a.start)) / 86400000) : null;
  const r = await generateJSON<SpyAnalysis>({
    system: "Você é um estrategista de tráfego pago e copywriter sênior no Brasil. Analise anúncios de concorrentes de forma prática. Responda em português do Brasil. Nunca copie o anúncio palavra por palavra: crie uma versão original inspirada na estratégia.",
    prompt: `Analise este anúncio e devolva SOMENTE um JSON com: nota (0 a 10, potencial de ser um anúncio vencedor), gancho (o que prende a atenção), oferta (o que está sendo oferecido e como), angulo (o ângulo de venda/dor explorada), publico (para quem parece ser), por_que_funciona (lista curta), como_adaptar (lista de passos para adaptar ao meu negócio), anuncio_adaptado (um anúncio novo e original para o meu negócio, com título, texto e CTA).

MEU NEGÓCIO: ${cfg.BUSINESS_NAME || "não informado"}${cfg.BUSINESS_DESCRIPTION ? ` – ${cfg.BUSINESS_DESCRIPTION}` : ""}

ANÚNCIO:
Anunciante: ${a.page || "?"}
Plataforma: ${a.platform || "?"}
No ar desde: ${a.start || "?"}${days !== null ? ` (${days} dias)` : ""}
Variações / anúncios com a mesma oferta: ${a.variations || "?"}
Página de destino: ${a.landing || "?"}
Link: ${a.url || "?"}
Texto: ${a.text || "(sem texto colado)"}
Observações: ${a.notes || "-"}
Regra de mercado: anúncio no ar há 30+ dias e com várias variações costuma ser lucrativo (ninguém mantém verba no prejuízo).`,
    temperature: 0.5,
  });
  a.analysis = { nota: Math.max(0, Math.min(10, Number(r.nota) || 0)), gancho: String(r.gancho ?? ""), oferta: String(r.oferta ?? ""), angulo: String(r.angulo ?? ""), publico: String(r.publico ?? ""), por_que_funciona: Array.isArray(r.por_que_funciona) ? r.por_que_funciona.map(String) : [], como_adaptar: Array.isArray(r.como_adaptar) ? r.como_adaptar.map(String) : [], anuncio_adaptado: typeof r.anuncio_adaptado === "object" && r.anuncio_adaptado ? Object.entries(r.anuncio_adaptado as Record<string, unknown>).map(([k, v]) => `${k.charAt(0).toUpperCase() + k.slice(1)}: ${v}`).join("\n") : String(r.anuncio_adaptado ?? "") };
  await spyWrite(list);
  return a;
}

// ---------- Apify: anúncios de QUALQUER país (inclusive Brasil) com foto, vídeo, texto e título ----------
const DEFAULT_ACTOR = "curious_coder~facebook-ads-library-scraper";
const first = (...v: any[]) => v.find((x) => x !== undefined && x !== null && x !== "") ?? "";
const toISO = (v: any) => { if (!v) return ""; const n = Number(v); const d = Number.isFinite(n) && n > 0 ? new Date(n < 1e12 ? n * 1000 : n) : new Date(String(v)); return Number.isNaN(d.getTime()) ? "" : d.toISOString(); };
const clean = (t: any) => String(t ?? "").replace(/\{\{[^}]+\}\}/g, "").replace(/[ \t]{2,}/g, " ").trim();

export async function apifySearch(o: { q: string; country: string; active: boolean }) {
  const cfg = await getConfig();
  if (!o.q.trim()) throw new Error("Digite uma palavra-chave ou o nome do anunciante.");
  const cc = (o.country || "BR").toUpperCase();
  const actor = (cfg.APIFY_SPY_ACTOR || DEFAULT_ACTOR).replace("/", "~");
  const url = `https://www.facebook.com/ads/library/?active_status=${o.active ? "active" : "all"}&ad_type=all&country=${cc}&q=${encodeURIComponent(o.q.trim())}&search_type=keyword_unordered&media_type=all`;
  const run = async (urls: unknown) => {
    const r = await fetch(`https://api.apify.com/v2/acts/${actor}/run-sync-get-dataset-items?timeout=150&clean=true`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.APIFY_TOKEN}` },
      body: JSON.stringify({ urls, count: 40, limitPerSource: 40, scrapeAdDetails: false, "scrapePageAds.activeStatus": o.active ? "active" : "all", "scrapePageAds.countryCode": cc }),
      signal: AbortSignal.timeout(170000),
    }).catch(() => { throw new Error("A Apify demorou para responder. Tente de novo em instantes."); });
    const t = await r.text();
    let j: any = null; try { j = JSON.parse(t); } catch { /* */ }
    if (r.status === 401 || r.status === 403) throw new Error("A chave da Apify foi recusada. Confira a chave em Espião → Conectar Apify.");
    if (r.status === 402) throw new Error("Sua conta da Apify está sem créditos. Recarregue em apify.com → Billing.");
    if (!r.ok) throw Object.assign(new Error(`Apify: ${String(j?.error?.message ?? t).slice(0, 200)}`), { status: r.status });
    return Array.isArray(j) ? j : [];
  };
  let items: any[];
  try { items = await run([{ url }]); }
  catch (e) { if ((e as { status?: number }).status === 400) items = await run([url]); else throw e; }
  const now = Date.now();
  const raw = items.filter((x) => x && !x.error).map((x) => {
    const s = x.snapshot ?? x;
    const card = (s.cards ?? [])[0] ?? {};
    const imgs = [...(s.images ?? []).map((i: any) => first(i.original_image_url, i.resized_image_url, i.url, i)), ...(s.cards ?? []).map((c: any) => first(c.original_image_url, c.resized_image_url))].filter((u: any) => typeof u === "string" && u.startsWith("http"));
    const vid = (s.videos ?? [])[0] ?? {};
    const start = toISO(first(x.start_date, x.startDate, x.ad_delivery_start_time));
    const stop = toISO(first(x.end_date, x.endDate, x.ad_delivery_stop_time));
    const active = x.is_active ?? x.isActive ?? !stop;
    const id = String(first(x.ad_archive_id, x.adArchiveID, x.adArchiveId, x.id));
    return {
      id, page: String(first(s.page_name, x.page_name, x.pageName)), pageId: String(first(x.page_id, s.page_id, x.pageId)),
      start, stop: active ? "" : stop, active: Boolean(active),
      days: start ? Math.max(0, Math.round(((active || !stop ? now : Date.parse(stop)) - Date.parse(start)) / 86400000)) : 0,
      text: clean(first(s.body?.text, s.body?.markup?.__html, card.body, x.ad_creative_bodies?.[0])).slice(0, 800),
      title: clean(first(s.title, card.title, s.link_description)).slice(0, 160),
      domain: String(first(s.caption, card.caption, "")), landing: String(first(s.link_url, card.link_url, "")), cta: String(first(s.cta_text, card.cta_text, "")),
      images: [...new Set(imgs as string[])].slice(0, 4),
      video: String(first(vid.video_hd_url, vid.video_sd_url, card.video_hd_url, card.video_sd_url, "")),
      poster: String(first(vid.video_preview_image_url, card.video_preview_image_url, "")),
      pageImage: String(first(s.page_profile_picture_url, "")),
      platforms: ((x.publisher_platform ?? x.publisherPlatform ?? []) as string[]).map((p) => String(p).toLowerCase()),
      reach: null as number | null, collation: Number(first(x.collation_count, x.collationCount, 1)) || 1,
      url: `https://www.facebook.com/ads/library/?id=${id}`,
    };
  }).filter((a) => a.id && (a.text || a.images.length || a.video));
  const byPage = new Map<string, number>();
  for (const a of raw) byPage.set(a.pageId || a.page, (byPage.get(a.pageId || a.page) ?? 0) + 1);
  const ads: SpyAd[] = raw.map(({ collation, ...a }) => {
    const pageAds = byPage.get(a.pageId || a.page) ?? 1;
    return { ...a, variations: collation, pageAds, winner: a.days >= 30 && (collation >= 3 || pageAds >= 5) };
  }).sort((x, y) => Number(y.winner) - Number(x.winner) || y.days - x.days);
  return { country: cc, total: items.length, ads: ads.slice(0, 60), source: "apify" };
}

export async function apifyStatus() { return { connected: Boolean((await getConfig()).APIFY_TOKEN) }; }
export async function apifySave(token: string) {
  const t = token.trim();
  if (t) {
    const r = await fetch("https://api.apify.com/v2/users/me", { headers: { Authorization: `Bearer ${t}` }, signal: AbortSignal.timeout(15000) }).catch(() => null);
    if (r && (r.status === 401 || r.status === 403)) throw new Error("Essa chave da Apify não é válida. Copie de novo em apify.com → Settings → API & Integrations.");
  }
  await saveSettings({ APIFY_TOKEN: t });
  return { connected: Boolean(t) };
}
