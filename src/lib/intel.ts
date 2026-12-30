// Central de Inteligência Competitiva: busca na Apify (marketplaces, delivery, Google Maps e anúncios) num formato só,
// com limite de itens por plano, cards de insights e histórico salvo (reabrir não gasta crédito de novo).
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { getConfig, getMasterConfig } from "./settings";
import { generateJSON } from "./ai";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Row = { pageTotal?: number; scale?: boolean; video?: string; images?: string[]; cta?: string; dest?: string; platforms?: string[]; variants?: number; pageAds?: number; score?: number; heat?: string; adId?: string; libUrl?: string; pageId?: string; format?: string; collation?: string; img?: string; title: string; sub?: string; price?: number; oldPrice?: number; discount?: number; sold?: number; rating?: number; reviews?: number; shop?: string; url?: string; tag?: string; phone?: string; site?: string; start?: string; days?: number; text?: string };
type Source = { id: string; group: string; label: string; actor: string; hint: string; extraLabel?: string; extraHint?: string; input: (q: string, extra: string, limit: number) => any; map: (x: any) => Row | null; postLimit?: boolean; filter?: boolean };

const num = (v: any): number | undefined => {
  if (v == null || v === "") return undefined;
  if (typeof v === "number") return isFinite(v) ? v : undefined;
  const s = String(v).replace(/[^\d,.-]/g, "");
  if (!s) return undefined;
  const n = Number(s.includes(",") && s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, ""));
  return isFinite(n) ? n : undefined;
};
const pick = (x: any, ...keys: string[]) => { for (const k of keys) { const v = k.split(".").reduce((o, p) => (o == null ? undefined : o[p]), x); if (v != null && v !== "") return v; } return undefined; };
const firstImg = (v: any): string | undefined => (typeof v === "string" ? v : Array.isArray(v) ? firstImg(v[0]) : v && typeof v === "object" ? firstImg(v.url ?? v.src ?? v.original_image_url ?? v.resized_image_url) : undefined);
const isUrl = (s: string) => /^https?:\/\//i.test(s.trim());
const slug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const SOURCES: Source[] = [
  { id: "shopee", group: "marketplaces", label: "Shopee", actor: "gio21~shopee-scraper", hint: "Palavra-chave (ex.: tênis nike) ou link da loja",
    input: (q, _e, n) => (isUrl(q) ? { shopUrls: [q], country: "BR", maxItems: Math.max(10, n) } : { keywords: [q], country: "BR", maxItems: Math.max(10, n) }),
    postLimit: true,
    map: (x) => { const price = num(pick(x, "price", "priceMin", "price_min", "currentPrice")); const old = num(pick(x, "originalPrice", "priceBeforeDiscount", "price_before_discount", "priceMax")); return { img: firstImg(pick(x, "image", "imageUrl", "images", "thumbnail", "cover")), title: String(pick(x, "name", "title") ?? ""), price, oldPrice: old && price && old > price ? old : undefined, discount: num(pick(x, "discount", "raw_discount", "discountPercent")) ?? (old && price && old > price ? Math.round((1 - price / old) * 100) : undefined), sold: num(pick(x, "historicalSoldEstimated", "historicalSold", "historical_sold", "sold", "soldCount")), rating: num(pick(x, "rating", "ratingStar", "item_rating.rating_star", "rating_star")), shop: pick(x, "shopName", "shop_name", "seller", "shop.name"), url: pick(x, "url", "productUrl", "link") }; } },
  { id: "mercadolivre", group: "marketplaces", label: "Mercado Livre", actor: "karamelo~mercadolivre-scraper-brasil-portugues", hint: "Termo de busca (ex.: fone bluetooth)",
    input: (q, _e, n) => ({ keyword: q, maxPages: Math.max(1, Math.ceil(n / 48)), sort: "relevance" }), postLimit: true,
    map: (x) => { const price = num(pick(x, "price", "preco", "currentPrice", "precoAtual")); const old = num(pick(x, "originalPrice", "precoOriginal", "oldPrice", "previousPrice")); const ship = String(pick(x, "shipping", "frete", "freeShipping", "full", "isFull") ?? ""); return { img: firstImg(pick(x, "image", "imagem", "thumbnail", "imageUrl", "pictures")), title: String(pick(x, "title", "titulo", "name") ?? ""), price, oldPrice: old && price && old > price ? old : undefined, discount: old && price && old > price ? Math.round((1 - price / old) * 100) : num(pick(x, "discount", "desconto")), sold: num(pick(x, "soldQuantity", "sold", "vendidos", "quantidadeVendida")), rating: num(pick(x, "rating", "avaliacao", "stars")), reviews: num(pick(x, "reviews", "reviewsCount", "avaliacoes")), shop: pick(x, "seller", "vendedor", "sellerName", "seller.name", "reputacao"), tag: /full|true|gr[aá]tis/i.test(ship) ? "Frete grátis / Full" : undefined, url: pick(x, "url", "link", "permalink") }; } },
  { id: "amazon", group: "marketplaces", label: "Amazon", actor: "junglee~free-amazon-product-scraper", hint: "Termo de busca ou link de busca/categoria da Amazon",
    input: (q, _e, n) => ({ categoryUrls: [{ url: isUrl(q) ? q : `https://www.amazon.com.br/s?k=${encodeURIComponent(q)}` }], maxItemsPerStartUrl: n, scrapeProductDetails: false }),
    map: (x) => ({ img: firstImg(pick(x, "thumbnailImage", "image", "images", "imageUrl")), title: String(pick(x, "title", "name") ?? ""), sub: pick(x, "asin") ? `ASIN ${pick(x, "asin")}` : undefined, price: num(pick(x, "price.value", "price", "priceValue")), oldPrice: num(pick(x, "listPrice.value", "listPrice")), rating: num(pick(x, "stars", "rating")), reviews: num(pick(x, "reviewsCount", "ratingsCount")), shop: pick(x, "brand", "seller.name"), url: pick(x, "url") }) },
  { id: "metaads", group: "ads", label: "Anúncios da Meta", actor: "curious_coder~facebook-ads-library-scraper", hint: "Palavra-chave, link da página ou link da Biblioteca de Anúncios",
    input: (q, _e, n) => ({ urls: [{ url: isUrl(q) ? q : `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&q=${encodeURIComponent(q)}&search_type=keyword_unordered&media_type=all` }], count: n, limitPerSource: n, "scrapePageAds.activeStatus": "active", "scrapePageAds.countryCode": "BR" }), postLimit: true,
    map: (x) => {
      const sn = x.snapshot ?? x; const cards: any[] = Array.isArray(sn.cards) ? sn.cards : []; const card = cards[0] ?? null;
      const start = pick(x, "start_date_formatted", "startDate", "start_date"); const t = start ? (typeof start === "number" ? start * 1000 : Date.parse(String(start))) : NaN;
      const days = isFinite(t) ? Math.floor((Date.now() - t) / 86400000) : undefined;
      const vids: any[] = [...(Array.isArray(sn.videos) ? sn.videos : []), ...cards.filter((c) => c?.video_hd_url || c?.video_sd_url)];
      const video = vids.map((v) => v?.video_hd_url || v?.video_sd_url).find(Boolean);
      const imgs = [...(Array.isArray(sn.images) ? sn.images : []).map((i: any) => i?.original_image_url || i?.resized_image_url), ...cards.map((c) => c?.original_image_url || c?.resized_image_url)].filter(Boolean).slice(0, 6) as string[];
      const adId = String(pick(x, "ad_archive_id", "adArchiveID", "adArchiveId", "id") ?? "");
      const link = pick(sn, "link_url") ?? card?.link_url;
      let dest: string | undefined; try { dest = link ? new URL(String(link)).hostname.replace(/^www\./, "") : String(pick(sn, "caption") ?? "") || undefined; } catch { dest = String(pick(sn, "caption") ?? "") || undefined; }
      const plats = pick(x, "publisher_platform", "publisherPlatform", "publisher_platforms");
      const body = String(pick(sn, "body.text") ?? card?.body ?? pick(x, "ad_creative_body") ?? "");
      // Sem id, sem texto e sem mídia não é anúncio de verdade (ex.: página de busca vazia): descarta
      if (!adId && !body.trim() && !imgs.length && !video) return null;
      return {
        img: imgs[0] ?? firstImg(vids[0]?.video_preview_image_url), images: imgs, video,
        title: String(pick(sn, "page_name") ?? pick(x, "page_name", "pageName") ?? "Anúncio"), sub: String(pick(sn, "title") ?? card?.title ?? ""),
        text: String(pick(sn, "body.text") ?? card?.body ?? pick(x, "ad_creative_body") ?? "").slice(0, 3000),
        cta: String(pick(sn, "cta_text") ?? card?.cta_text ?? "") || undefined, dest, url: link || undefined,
        libUrl: adId ? `https://www.facebook.com/ads/library/?id=${adId}` : pick(x, "ad_library_url"), adId, pageId: String(pick(x, "page_id", "pageID", "pageId") ?? "") || undefined,
        platforms: Array.isArray(plats) ? plats.map((p: any) => String(p).toLowerCase()) : undefined,
        variants: num(pick(x, "collation_count", "collationCount")) ?? 1, collation: String(pick(x, "collation_id", "collationID") ?? "") || undefined,
        format: String(pick(sn, "display_format") ?? "") || undefined,
        start: isFinite(t) ? new Date(t).toISOString().slice(0, 10) : undefined, days,
      };
    } },
  { id: "googleads", group: "ads", label: "Anúncios do Google", actor: "alkausari_mujahid~google-ads-transparency-scraper", hint: "Site do concorrente (ex.: concorrente.com.br)",
    input: (q) => ({ domains: q.split(/[\s,]+/).filter(Boolean).slice(0, 5), region: "BR", maxDomainsPerRun: 5 }),
    map: (x) => ({ title: String(pick(x, "domain", "advertiser", "advertiserName") ?? ""), sub: String(pick(x, "runningAds", "isRunningAds", "hasAds", "running_ads") ?? "") ? `Anunciando: ${pick(x, "runningAds", "isRunningAds", "hasAds", "running_ads")}` : undefined, reviews: num(pick(x, "adsCount", "adCount", "numberOfAds", "ads_count")), text: [pick(x, "lastShown", "last_shown") && `Última vez visto: ${pick(x, "lastShown", "last_shown")}`, pick(x, "format", "adFormat") && `Formato: ${pick(x, "format", "adFormat")}`].filter(Boolean).join(" · "), url: pick(x, "adLink", "adsUrl", "url", "link") }) },
  { id: "igcomments", group: "instagram", label: "Comentários do Instagram", actor: "scrapesmith~instagram-comments-scraper", hint: "Link do post ou Reel (instagram.com/p/... ou /reel/...)", extraLabel: "Filtrar palavras (opcional)", extraHint: "Ex.: preço, quero, onde compra, não gostei",
    input: (q, _e, n) => ({ postUrls: q.split(/[\s,]+/).filter(isUrl).slice(0, 5), maxCommentsPerPost: Math.max(n * 5, 50), sortOrder: "popular" }), filter: true,
    map: (x) => { const user = String(pick(x, "ownerUsername", "username", "owner.username", "user.username", "author") ?? ""); const t = pick(x, "timestamp", "createdAt", "created_at", "date"); return { title: user ? `@${user.replace(/^@/, "")}` : "", text: String(pick(x, "text", "comment", "content") ?? ""), reviews: num(pick(x, "likesCount", "likes", "like_count")), start: t ? new Date(typeof t === "number" && t < 1e12 ? t * 1000 : t).toISOString().slice(0, 10) : undefined, img: firstImg(pick(x, "ownerProfilePicUrl", "profilePicUrl", "owner.profile_pic_url")), url: user ? `https://www.instagram.com/${user.replace(/^@/, "")}/` : undefined }; } },
];

// Etapa 2 do radar do Instagram: dados públicos de contato comercial (só contas comerciais/criador mostram isso)
export async function enrichProfiles(usernames: string[]) {
  const list = [...new Set(usernames.map((u) => u.replace(/^@/, "").trim()).filter((u) => /^[a-z0-9._]{1,30}$/i.test(u)))].slice(0, 30);
  if (!list.length) throw new Error("Selecione pelo menos um perfil.");
  const { tk, global } = await tokenInfo();
  if (!tk) throw new Error("Coloque a sua chave da Apify no topo desta página para começar.");
  const r = await fetch(`https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items?timeout=240&clean=true&maxItems=${list.length}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tk}` }, body: JSON.stringify({ usernames: list }), signal: AbortSignal.timeout(280000) });
  if (r.status === 402) throw new Error("A conta da Apify está sem créditos.");
  const data: any = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`A pesquisa falhou: ${data?.error?.message ?? r.statusText}`);
  const rows: Row[] = (Array.isArray(data) ? data : []).map((x: any) => {
    const biz = Boolean(x.isBusinessAccount || x.businessEmail || x.businessPhoneNumber);
    return { img: firstImg(x.profilePicUrl ?? x.profilePicUrlHD), title: `@${x.username ?? ""}`, sub: x.fullName ?? "", text: String(x.biography ?? ""), reviews: num(x.followersCount), tag: biz ? (x.businessCategoryName || "Conta comercial") : "Conta pessoal", phone: biz ? x.businessPhoneNumber || undefined : undefined, site: x.externalUrl || undefined, shop: biz ? x.businessEmail || undefined : undefined, url: x.username ? `https://www.instagram.com/${x.username}/` : undefined };
  });
  await chargeSearch(global);
  const saved = await prisma.intelSearch.create({ data: { organizationId: currentOrgId(), source: "igprofiles", query: list.map((u) => "@" + u).join(" ").slice(0, 300), params: {} as object, items: rows as object, insights: { total: rows.length, business: rows.filter((r) => r.tag !== "Conta pessoal").length } as object } });
  return { id: saved.id, source: "igprofiles", query: saved.query, items: rows, insights: saved.insights, createdAt: saved.createdAt };
}

// Limite de itens por busca (protege o saldo da Apify)
async function limitFor() {
  const org = await prisma.organization.findUnique({ where: { id: currentOrgId() }, select: { isMaster: true } }).catch(() => null);
  const m = Number((await getMasterConfig().catch(() => ({} as any))).INTEL_LIMIT) || 20; // configurável pela Matriz
  return org?.isMaster ? Math.max(50, m) : Math.min(100, Math.max(5, m));
}

// Sempre a chave da Apify do próprio cliente (a Matriz usa a dela)
async function tokenInfo(): Promise<{ tk?: string; global: boolean }> {
  const org = await prisma.organization.findUnique({ where: { id: currentOrgId() }, select: { isMaster: true, modules: true } }).catch(() => null);
  const { APIFY_TOKEN } = org?.isMaster ? await getMasterConfig() : await getConfig();
  if (APIFY_TOKEN) return { tk: APIFY_TOKEN, global: false };
  // Sem chave própria: usa a da Matriz e desconta créditos de IA
  if (Array.isArray(org?.modules) && (org!.modules as string[]).includes("global_keys")) {
    const m = await getMasterConfig();
    if (m.APIFY_TOKEN) { await (await import("./credits")).assertCredits("pesquisa"); return { tk: m.APIFY_TOKEN, global: true }; }
  }
  return { global: false };
}
async function token() { return (await tokenInfo()).tk; }
const chargeSearch = async (global: boolean) => { if (global) await (await import("./credits")).chargeCredits("pesquisa").catch(() => {}); };
export async function intelConnected() { return Boolean(await token()); }

// Anúncios "quentes": quem roda há muito tempo, com várias versões do mesmo criativo e muitos anúncios ativos
// é quem está tendo retorno (ninguém paga meses de anúncio que não vende). Nota de 0 a 100.
function rankAds(rows: Row[]) {
  const byPage = new Map<string, number>();
  for (const r of rows) { const k = r.pageId || r.title; byPage.set(k, (byPage.get(k) ?? 0) + 1); }
  const seen = new Set<string>(); const out: Row[] = [];
  for (const r of rows) {
    if (r.collation) { if (seen.has(r.collation)) continue; seen.add(r.collation); }
    r.pageAds = byPage.get(r.pageId || r.title) ?? 1;
    scoreAd(r);
    out.push(r);
  }
  return out.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}
function scoreAd(r: Row) {
  const d = Math.min(r.days ?? 0, 180), v = Math.min(r.variants ?? 1, 30), p = Math.min(r.pageTotal ?? r.pageAds ?? 1, 30), pl = r.platforms?.length ?? 1;
  r.score = Math.round(40 * Math.log1p(d) / Math.log1p(180) + 30 * Math.log1p(v - 1) / Math.log1p(29) + 20 * Math.log1p(p - 1) / Math.log1p(29) + 10 * Math.min(1, (pl - 1) / 3));
  r.heat = r.score >= 65 ? "🔥 Quente" : r.score >= 40 ? "Bom sinal" : "Em teste";
  // Dá para escalar: já validou (30+ dias) e o anunciante está multiplicando (várias versões ou muitos anúncios ativos)
  r.scale = (r.days ?? 0) >= 30 && ((r.variants ?? 1) >= 3 || (r.pageTotal ?? 0) >= 5);
  r.tag = r.days != null ? `Ativo há ${r.days} dias` : undefined;
}

// Quantos anúncios ATIVOS cada página tem no total (igual às ferramentas de espionagem): busca as páginas dos melhores anúncios
async function countPageAds(rows: Row[], tk: string) {
  const pages = [...new Set(rows.filter((r) => r.pageId).map((r) => r.pageId!))].slice(0, 6);
  if (!pages.length) return;
  const per = 60;
  const url = `https://api.apify.com/v2/acts/curious_coder~facebook-ads-library-scraper/run-sync-get-dataset-items?timeout=240&clean=true&maxItems=${per * pages.length}`;
  const body = { urls: pages.map((id) => ({ url: `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&view_all_page_id=${id}&media_type=all` })), count: per * pages.length, limitPerSource: per, "scrapePageAds.activeStatus": "active", "scrapePageAds.countryCode": "BR" };
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tk}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(280000) });
  if (!r.ok) return;
  const data: any[] = await r.json().catch(() => []);
  const count = new Map<string, number>();
  for (const x of Array.isArray(data) ? data : []) { const id = String(x?.page_id ?? x?.pageID ?? x?.snapshot?.page_id ?? ""); if (id) count.set(id, (count.get(id) ?? 0) + 1); }
  for (const row of rows) if (row.pageId && count.has(row.pageId)) { row.pageTotal = count.get(row.pageId); scoreAd(row); }
  rows.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}

function insights(source: string, rows: Row[]) {
  const prices = rows.map((r) => r.price).filter((x): x is number => typeof x === "number" && x > 0);
  const avg = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : undefined;
  const best = [...rows].filter((r) => r.rating).sort((a, b) => (b.rating! - a.rating!) || ((b.reviews ?? b.sold ?? 0) - (a.reviews ?? a.sold ?? 0))).slice(0, 3).map((r) => r.title.slice(0, 60));
  const disc = rows.reduce((m, r) => Math.max(m, r.discount ?? 0), 0);
  const top = [...rows].filter((r) => r.sold).sort((a, b) => b.sold! - a.sold!)[0];
  const old = rows.filter((r) => (r.days ?? 0) >= 30).length;
  if (source === "metaads") {
    const pages = new Map<string, number>(); for (const r of rows) pages.set(r.title, Math.max(pages.get(r.title) ?? 0, r.pageTotal ?? r.pageAds ?? 1));
    const days = rows.map((r) => r.days ?? 0).filter((x) => x > 0);
    return { total: rows.length, hot: rows.filter((r) => (r.score ?? 0) >= 65).length, scale: rows.filter((r) => r.scale).length, longRunning: old, avgDays: days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : undefined, videos: rows.filter((r) => r.video).length, topAdvertisers: [...pages.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, c]) => `${n} (${c} anúncios)`) };
  }
  if (source === "igcomments") return { total: rows.length, topComment: [...rows].sort((a, b) => (b.reviews ?? 0) - (a.reviews ?? 0))[0]?.text?.slice(0, 90) };
  return { total: rows.length, avgPrice: avg, minPrice: prices.length ? Math.min(...prices) : undefined, maxDiscount: disc || undefined, bestRated: best, topSeller: top ? `${top.title.slice(0, 60)} (${top.sold} vendidos)` : undefined, longRunning: source === "metaads" ? old : undefined };
}

// Roda um Actor da Apify e devolve as linhas já padronizadas (sem salvar)
async function fetchRows(src: Source, q: string, extra: string, limit: number, tk: string) {
  const url = `https://api.apify.com/v2/acts/${src.actor}/run-sync-get-dataset-items?timeout=240&clean=true&maxItems=${limit}`;
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tk}` }, body: JSON.stringify(src.input(q.trim(), extra.trim(), limit)), signal: AbortSignal.timeout(280000) }).catch((e) => { throw new Error(`Não consegui falar com a Apify: ${e.message}`); });
  if (r.status === 402) throw new Error("A conta da Apify está sem créditos.");
  if (r.status === 408) throw new Error("A busca demorou demais. Tente um termo mais específico.");
  const data: any = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`A pesquisa falhou: ${data?.error?.message ?? r.statusText}`);
  return (Array.isArray(data) ? data : []).map((x: any) => { try { return src.map(x); } catch { return null; } }).filter((x: Row | null): x is Row => Boolean(x && x.title));
}

// ---------- Produtos Campeões: garimpa Shopee, Mercado Livre e Amazon e entrega os melhores para vender como afiliado ----------
export type Champ = Row & { market: string; score: number; why?: string; publico?: string; legenda?: string; whatsapp?: string; affUrl?: string };
function affiliateUrl(market: string, url: string | undefined, cfg: Record<string, string>) {
  if (!url) return undefined;
  if (market === "Amazon" && cfg.AFF_AMAZON_TAG) { try { const u = new URL(url); u.searchParams.set("tag", cfg.AFF_AMAZON_TAG); return u.toString(); } catch { return url; } }
  return undefined;
}
export async function mineProducts(q: string) {
  if (!q.trim()) throw new Error("Digite o nicho ou produto (ex.: cozinha, pet, beleza, fitness).");
  const { tk, global } = await tokenInfo();
  if (!tk) throw new Error("Coloque a sua chave da Apify no topo desta página para começar.");
  const limit = await limitFor();
  const markets: [string, string][] = [["shopee", "Shopee"], ["mercadolivre", "Mercado Livre"], ["amazon", "Amazon"]];
  const got = await Promise.allSettled(markets.map(([id]) => fetchRows(SOURCES.find((s) => s.id === id)!, q, "", limit, tk)));
  const all: Champ[] = [];
  got.forEach((g, i) => { if (g.status === "fulfilled") for (const r of g.value) all.push({ ...r, market: markets[i][1], score: 0 }); });
  if (!all.length) throw new Error((got.find((g) => g.status === "rejected") as PromiseRejectedResult | undefined)?.reason?.message || "Nada encontrado. Tente outro nicho.");
  // Nota de 0 a 100: vendas (peso maior), avaliação, nº de avaliações e desconto
  const maxSold = Math.max(1, ...all.map((r) => r.sold ?? 0)), maxRev = Math.max(1, ...all.map((r) => r.reviews ?? 0));
  for (const r of all) {
    const s = Math.log10(1 + (r.sold ?? 0)) / Math.log10(1 + maxSold), v = Math.log10(1 + (r.reviews ?? 0)) / Math.log10(1 + maxRev);
    const rt = r.rating ? Math.max(0, (r.rating - 3.5) / 1.5) : 0.4, d = Math.min(1, (r.discount ?? 0) / 50);
    r.score = Math.round((s * 0.45 + v * 0.2 + rt * 0.25 + d * 0.1) * 100);
  }
  const top = all.sort((a, b) => b.score - a.score).slice(0, 10);
  const cfg = await getConfig();
  try {
    const ai = await generateJSON<{ itens: { n: number; por_que: string; publico: string; legenda: string; whatsapp: string }[] }>({
      system: `Você é o analista de produtos do Radar. Para cada produto campeão, explique em 1 frase por que ele vende (com base nos números), quem compra, uma legenda curta para Instagram com CTA e uma mensagem curta de WhatsApp para indicar o produto. Português do Brasil, sem markdown, sem inventar números. Responda em JSON {"itens":[{"n","por_que","publico","legenda","whatsapp"}]}.`,
      prompt: top.map((r, i) => `${i + 1}. [${r.market}] ${r.title} · preço ${r.price ?? "?"} · vendidos ${r.sold ?? "?"} · nota ${r.rating ?? "?"} · avaliações ${r.reviews ?? "?"} · desconto ${r.discount ?? 0}%`).join("\n"),
      temperature: 0.6,
    });
    for (const it of ai.itens ?? []) { const r = top[Number(it.n) - 1]; if (r) Object.assign(r, { why: it.por_que, publico: it.publico, legenda: it.legenda, whatsapp: it.whatsapp }); }
  } catch (e) { console.warn("[radar] análise IA:", (e as Error).message); }
  for (const r of top) r.affUrl = affiliateUrl(r.market, r.url, cfg);
  const ins = { total: top.length, avgPrice: top.filter((r) => r.price).reduce((a, r) => a + (r.price ?? 0), 0) / Math.max(1, top.filter((r) => r.price).length) || undefined, bestRated: top.slice(0, 3).map((r) => r.title.slice(0, 60)), topSeller: top[0] ? `${top[0].title.slice(0, 60)} (nota ${top[0].score}/100)` : undefined };
  await chargeSearch(global);
  const saved = await prisma.intelSearch.create({ data: { organizationId: currentOrgId(), source: "campeoes", query: q.trim().slice(0, 300), params: { limit } as object, items: top as object, insights: ins as object } });
  return { id: saved.id, source: "campeoes", query: saved.query, items: top, insights: ins, createdAt: saved.createdAt };
}
// O cliente cola o link de afiliado que gerou na Shopee / Mercado Livre e ele fica salvo no produto
export async function setAffiliate(searchId: string, index: number, url: string) {
  const s = await prisma.intelSearch.findFirst({ where: { id: searchId } });
  if (!s) throw new Error("Pesquisa não encontrada.");
  if (url && !/^https?:\/\//.test(url)) throw new Error("Cole o link completo (começa com https://).");
  const items = (s.items as any[]) ?? [];
  if (!items[index]) throw new Error("Produto não encontrado.");
  items[index].affUrl = url || undefined;
  await prisma.intelSearch.update({ where: { id: s.id }, data: { items: items as object } });
  return { ok: true };
}

export async function runIntel(sourceId: string, q: string, extra = "") {
  const src = SOURCES.find((s) => s.id === sourceId);
  if (!src) throw new Error("Escolha onde pesquisar.");
  if (!q.trim()) throw new Error("Digite o que você quer pesquisar.");
  const { tk, global } = await tokenInfo();
  if (!tk) throw new Error("Coloque a sua chave da Apify no topo desta página para começar.");
  const limit = await limitFor();
  const url = `https://api.apify.com/v2/acts/${src.actor}/run-sync-get-dataset-items?timeout=240&clean=true&maxItems=${limit}`;
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tk}` }, body: JSON.stringify(src.input(q.trim(), extra.trim(), limit)), signal: AbortSignal.timeout(280000) }).catch((e) => { throw new Error(`Não consegui falar com a Apify: ${e.message}`); });
  if (r.status === 402) throw new Error("A conta da Apify está sem créditos.");
  if (r.status === 408) throw new Error("A busca demorou demais. Tente um termo mais específico.");
  const data: any = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`A pesquisa falhou: ${data?.error?.message ?? r.statusText}`);
  const raw: any[] = Array.isArray(data) ? data : [];
  let rows = raw.map((x) => { try { return src.map(x); } catch { return null; } }).filter((x): x is Row => Boolean(x && x.title));
  if (src.filter && extra.trim()) {
    const words = extra.toLowerCase().split(/[,;]+/).map((w) => w.trim()).filter(Boolean);
    rows = rows.filter((r) => words.some((w) => (r.text ?? "").toLowerCase().includes(w)));
  }
  if (src.id === "metaads") { rows = rankAds(rows); await countPageAds(rows, tk).catch((e) => console.warn("[intel] contagem de anúncios da página:", e?.message)); }
  rows = rows.slice(0, src.filter ? limit * 5 : limit);
  const ins = insights(src.id, rows);
  await chargeSearch(global);
  const saved = await prisma.intelSearch.create({ data: { organizationId: currentOrgId(), source: src.id, query: q.trim().slice(0, 300), params: { extra, limit } as object, items: rows as object, insights: ins as object } });
  return { id: saved.id, source: src.id, query: saved.query, items: rows, insights: ins, createdAt: saved.createdAt, limit };
}

export async function intelHistory() {
  return prisma.intelSearch.findMany({ orderBy: { createdAt: "desc" }, take: 40, select: { id: true, source: true, query: true, insights: true, createdAt: true } });
}
export async function intelGet(id: string) {
  const s = await prisma.intelSearch.findFirst({ where: { id } });
  if (!s) throw new Error("Busca não encontrada.");
  return { id: s.id, source: s.source, query: s.query, items: s.items, insights: s.insights, createdAt: s.createdAt };
}
export async function intelDelete(id: string) { await prisma.intelSearch.deleteMany({ where: { id } }); return { ok: true }; }
export const sourcesPublic = () => SOURCES.map(({ id, group, label, hint, extraLabel, extraHint }) => ({ id, group, label, hint, extraLabel, extraHint }));

// Raio-x de um anúncio: por que está funcionando e uma versão para o produto do cliente (Lucas + Rafael)
export async function analyzeAd(searchId: string, index: number) {
  const sr = await prisma.intelSearch.findFirst({ where: { id: searchId } });
  const ad = (sr?.items as Row[] | undefined)?.[index];
  if (!ad) throw new Error("Anúncio não encontrado.");
  const { generateJSON } = await import("./ai");
  const { profileContext } = await import("./business-profile");
  const out = await generateJSON<{ gancho: string; angulo: string; estrutura: string; por_que: string; oferta: string; versao: string; roteiro: string }>({
    system: `Você é o Lucas (copywriter) com o Rafael (gestor de tráfego). Faça o raio-x deste anúncio que está no ar há bastante tempo (sinal de retorno) e crie uma versão ORIGINAL para o produto do cliente, usando a mesma estrutura e o mesmo ângulo, sem copiar frases, marca ou promessas proibidas. JSON {"gancho" (qual é o gancho e por que prende),"angulo" (dor, desejo, prova, curiosidade...),"estrutura" (passo a passo da copy),"por_que" (por que provavelmente está dando resultado: tempo no ar, versões, oferta, formato),"oferta" (como a oferta é apresentada),"versao" (texto de anúncio pronto para o produto do cliente, com gancho, corpo e CTA),"roteiro" (se for vídeo: roteiro cena a cena para o cliente gravar; se for imagem: descrição do criativo)}. Português do Brasil.`,
    prompt: `${await profileContext()}\n\nANÚNCIO (${ad.title}${ad.sub ? ` – ${ad.sub}` : ""}):\nNo ar há ${ad.days ?? "?"} dias · ${ad.variants ?? 1} anúncios com este criativo · a página tem ${ad.pageTotal ?? ad.pageAds ?? 1} anúncios ativos${ad.scale ? " · sinal de que dá para escalar" : ""} · formato ${ad.video ? "vídeo" : "imagem"} · botão: ${ad.cta ?? "-"} · destino: ${ad.dest ?? "-"}\nCOPY:\n${ad.text ?? ""}`,
    temperature: 0.6, pro: true,
  });
  return out;
}
