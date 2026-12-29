// Central de Inteligência Competitiva: busca na Apify (marketplaces, delivery, Google Maps e anúncios) num formato só,
// com limite de itens por plano, cards de insights e histórico salvo (reabrir não gasta crédito de novo).
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { getConfig, getMasterConfig } from "./settings";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Row = { img?: string; title: string; sub?: string; price?: number; oldPrice?: number; discount?: number; sold?: number; rating?: number; reviews?: number; shop?: string; url?: string; tag?: string; phone?: string; site?: string; start?: string; days?: number; text?: string };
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
  { id: "ifood", group: "local", label: "Delivery (iFood)", actor: "viralanalyzer~ifood-restaurant-intelligence", hint: "O que procurar (ex.: hamburgueria, pizza) ou link do restaurante", extraLabel: "Cidade", extraHint: "Ex.: São Paulo SP",
    input: (q, e, n) => (isUrl(q) ? { restaurantUrls: [q], includeMenu: true, includeReviews: true, maxMenuItems: 30 } : { query: q, city: slug(e || "sao paulo sp"), maxRestaurants: Math.min(200, n), includeMenu: true, includeReviews: true, menuMode: "limited", maxMenuItems: 15 }),
    map: (x) => { const menu: any[] = pick(x, "menu", "menuItems", "cardapio") ?? []; const items = Array.isArray(menu) ? menu.slice(0, 4).map((m: any) => `${m.name ?? m.nome ?? ""} ${num(m.price ?? m.preco) ? `R$ ${num(m.price ?? m.preco)!.toFixed(2)}` : ""}`.trim()).filter(Boolean) : []; const revs: any[] = pick(x, "reviews", "avaliacoes") ?? []; return { img: firstImg(pick(x, "logo", "image", "imageUrl", "headerImage")) ?? firstImg(Array.isArray(menu) ? menu.find((m: any) => m.image || m.imageUrl)?.image ?? menu.find((m: any) => m.imageUrl)?.imageUrl : undefined), title: String(pick(x, "name", "nome", "restaurantName") ?? ""), sub: [pick(x, "category", "categoria"), pick(x, "deliveryTime", "tempoEntrega") && `${pick(x, "deliveryTime", "tempoEntrega")} min`, pick(x, "deliveryFee", "taxaEntrega") != null && `entrega R$ ${num(pick(x, "deliveryFee", "taxaEntrega")) ?? pick(x, "deliveryFee", "taxaEntrega")}`].filter(Boolean).join(" · "), rating: num(pick(x, "rating", "nota", "userRating")), reviews: num(pick(x, "reviewsCount", "ratingCount")), text: [items.length ? `Cardápio: ${items.join(" · ")}` : "", Array.isArray(revs) && revs.length ? `Avaliações: ${revs.slice(0, 2).map((r: any) => `"${String(r.comment ?? r.text ?? r.comentario ?? "").slice(0, 90)}"`).join(" ")}` : ""].filter(Boolean).join("\n"), url: pick(x, "url", "link") }; } },
  { id: "maps", group: "local", label: "Google Maps", actor: "compass~crawler-google-places", hint: "Nicho (ex.: clínica de estética)", extraLabel: "Cidade", extraHint: "Ex.: Salvador BA",
    input: (q, e, n) => ({ searchStringsArray: [q], locationQuery: e || "Brasil", maxCrawledPlacesPerSearch: n, language: "pt-BR", skipClosedPlaces: true }),
    map: (x) => ({ img: firstImg(pick(x, "imageUrl", "imageUrls")), title: String(pick(x, "title", "name") ?? ""), sub: pick(x, "categoryName", "address"), rating: num(pick(x, "totalScore", "rating")), reviews: num(pick(x, "reviewsCount")), phone: pick(x, "phone", "phoneUnformatted"), site: pick(x, "website"), text: pick(x, "address"), url: pick(x, "url") }) },
  { id: "metaads", group: "ads", label: "Anúncios da Meta", actor: "curious_coder~facebook-ads-library-scraper", hint: "Palavra-chave, link da página ou link da Biblioteca de Anúncios",
    input: (q, _e, n) => ({ urls: [{ url: isUrl(q) ? q : `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&q=${encodeURIComponent(q)}&search_type=keyword_unordered&media_type=all` }], count: n, limitPerSource: n, "scrapePageAds.activeStatus": "active", "scrapePageAds.countryCode": "BR" }), postLimit: true,
    map: (x) => { const sn = x.snapshot ?? x; const card = Array.isArray(sn.cards) ? sn.cards[0] : null; const start = pick(x, "start_date_formatted", "startDate", "start_date"); const t = start ? (typeof start === "number" ? start * 1000 : Date.parse(String(start))) : NaN; const days = isFinite(t) ? Math.floor((Date.now() - t) / 86400000) : undefined; return { img: firstImg(sn.images) ?? firstImg(card?.resized_image_url ?? card?.original_image_url) ?? firstImg(sn.videos?.[0]?.video_preview_image_url), title: String(pick(sn, "page_name") ?? pick(x, "page_name", "pageName") ?? "Anúncio"), sub: String(pick(sn, "title") ?? card?.title ?? ""), text: String(pick(sn, "body.text") ?? card?.body ?? pick(x, "ad_creative_body") ?? "").slice(0, 600), url: pick(sn, "link_url") ?? card?.link_url ?? pick(x, "url", "ad_library_url"), start: isFinite(t) ? new Date(t).toISOString().slice(0, 10) : undefined, days, tag: days != null && days >= 30 ? `Ativo há ${days} dias` : undefined }; } },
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
  const tk = await token();
  if (!tk) throw new Error("Coloque a sua chave da Apify no topo desta página para começar.");
  const r = await fetch(`https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items?timeout=240&clean=true&maxItems=${list.length}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tk}` }, body: JSON.stringify({ usernames: list }), signal: AbortSignal.timeout(280000) });
  if (r.status === 402) throw new Error("A conta da Apify está sem créditos.");
  const data: any = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`A pesquisa falhou: ${data?.error?.message ?? r.statusText}`);
  const rows: Row[] = (Array.isArray(data) ? data : []).map((x: any) => {
    const biz = Boolean(x.isBusinessAccount || x.businessEmail || x.businessPhoneNumber);
    return { img: firstImg(x.profilePicUrl ?? x.profilePicUrlHD), title: `@${x.username ?? ""}`, sub: x.fullName ?? "", text: String(x.biography ?? ""), reviews: num(x.followersCount), tag: biz ? (x.businessCategoryName || "Conta comercial") : "Conta pessoal", phone: biz ? x.businessPhoneNumber || undefined : undefined, site: x.externalUrl || undefined, shop: biz ? x.businessEmail || undefined : undefined, url: x.username ? `https://www.instagram.com/${x.username}/` : undefined };
  });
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
async function token() {
  const org = await prisma.organization.findUnique({ where: { id: currentOrgId() }, select: { isMaster: true } }).catch(() => null);
  const { APIFY_TOKEN } = org?.isMaster ? await getMasterConfig() : await getConfig();
  return APIFY_TOKEN || undefined;
}
export async function intelConnected() { return Boolean(await token()); }

function insights(source: string, rows: Row[]) {
  const prices = rows.map((r) => r.price).filter((x): x is number => typeof x === "number" && x > 0);
  const avg = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : undefined;
  const best = [...rows].filter((r) => r.rating).sort((a, b) => (b.rating! - a.rating!) || ((b.reviews ?? b.sold ?? 0) - (a.reviews ?? a.sold ?? 0))).slice(0, 3).map((r) => r.title.slice(0, 60));
  const disc = rows.reduce((m, r) => Math.max(m, r.discount ?? 0), 0);
  const top = [...rows].filter((r) => r.sold).sort((a, b) => b.sold! - a.sold!)[0];
  const old = rows.filter((r) => (r.days ?? 0) >= 30).length;
  if (source === "igcomments") return { total: rows.length, topComment: [...rows].sort((a, b) => (b.reviews ?? 0) - (a.reviews ?? 0))[0]?.text?.slice(0, 90) };
  return { total: rows.length, avgPrice: avg, minPrice: prices.length ? Math.min(...prices) : undefined, maxDiscount: disc || undefined, bestRated: best, topSeller: top ? `${top.title.slice(0, 60)} (${top.sold} vendidos)` : undefined, longRunning: source === "metaads" ? old : undefined };
}

export async function runIntel(sourceId: string, q: string, extra = "") {
  const src = SOURCES.find((s) => s.id === sourceId);
  if (!src) throw new Error("Escolha onde pesquisar.");
  if (!q.trim()) throw new Error("Digite o que você quer pesquisar.");
  const tk = await token();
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
  rows = rows.slice(0, src.filter ? limit * 5 : limit);
  const ins = insights(src.id, rows);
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
