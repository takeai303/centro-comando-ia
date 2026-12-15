// Google Places API (New) – busca empresas por nicho + cidade e identifica quem está SEM SITE no Google
import { getConfig, requireKeys } from "./settings";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const PLACES_FIELD_MASK =
  "places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.internationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,places.primaryTypeDisplayName,places.regularOpeningHours";
// Extras para o radar (posição no mapa) e para a foto real da empresa no site
const EXTRA_FIELDS = ",places.location,places.photos";

export type PlaceResult = {
  placeId: string; name: string; address: string; phone: string; whatsapp: string; website: string;
  rating: number | null; ratingCount: number | null; category: string; hours: string[];
  semSite: boolean; socialOnly: boolean; mobile: boolean;
  lat?: number | null; lng?: number | null; photo?: string; photos?: string[]; score?: number; badge?: string; reasons?: string[];
};

// Nota de oportunidade (0–100): quem mais precisa de site e tem mais chance de fechar aparece primeiro
export function opportunity(p: PlaceResult) {
  const reasons: string[] = [];
  let score = 30;
  let badge = "";
  if (!p.website) { score += 35; badge = "SEM SITE"; reasons.push("O Google não mostra site deste negócio."); }
  else if (p.socialOnly) {
    score += 25;
    badge = /instagram/i.test(p.website) ? "SÓ INSTAGRAM" : /facebook|fb\.com/i.test(p.website) ? "SÓ FACEBOOK" : /wa\.me|whatsapp/i.test(p.website) ? "SÓ WHATSAPP" : "SÓ REDE SOCIAL";
    reasons.push("O link do Google leva só para uma rede social.");
  } else score -= 25;
  if (p.rating && p.ratingCount) {
    if (p.rating >= 4.5) score += 10; else if (p.rating >= 4) score += 6;
    if (p.ratingCount >= 100) score += 12; else if (p.ratingCount >= 30) score += 7; else if (p.ratingCount >= 10) score += 3;
    reasons.push(`${p.rating.toLocaleString("pt-BR")} estrelas em ${p.ratingCount} avaliações: já tem clientela, falta o site.`);
  }
  if (p.mobile) { score += 8; reasons.push("Tem WhatsApp: dá para mandar a prévia hoje."); }
  else if (!p.whatsapp) { score -= 20; reasons.push("Sem telefone no Google."); }
  return { score: Math.max(1, Math.min(99, score)), badge, reasons };
}

const SOCIAL = /instagram\.com|facebook\.com|fb\.com|wa\.me|whatsapp\.com|linktr\.ee|tiktok\.com/i;

// Só celular vira WhatsApp: fixo (DDD + 8 dígitos começando com 2 a 5) fica só como telefone exibido
export function toWhatsapp(intl?: string, national?: string) {
  let d = String(intl || national || "").replace(/\D/g, "").replace(/^0+/, "");
  if (!d) return "";
  if (!d.startsWith("55") || d.length <= 11) d = "55" + d;
  if (d.length === 12 && /^[6-9]$/.test(d[4])) d = `${d.slice(0, 4)}9${d.slice(4)}`; // celular antigo sem o 9
  return isMobileBR(d) ? d : "";
}
export function isMobileBR(n: string) {
  const d = String(n ?? "").replace(/\D/g, "");
  return /^55[1-9]{2}9\d{8}$/.test(d);
}

export async function searchPlaces(nicho: string, cidade: string, pageToken?: string) {
  const cfg = await getConfig();
  requireKeys(cfg, ["GOOGLE_PLACES_API_KEY"], "Google Places");
  if (!nicho.trim() || !cidade.trim()) throw new Error("Informe o nicho e a cidade.");
  const res = await fetch(`${process.env.DRB_TEST_PLACES_URL || "https://places.googleapis.com"}/v1/places:searchText`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": cfg.GOOGLE_PLACES_API_KEY.trim(), "X-Goog-FieldMask": `${PLACES_FIELD_MASK}${EXTRA_FIELDS},nextPageToken` },
    body: JSON.stringify({ textQuery: `${nicho.trim()} em ${cidade.trim()}`, languageCode: "pt-BR", regionCode: "BR", pageSize: 20, ...(pageToken ? { pageToken } : {}) }),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Google Places: ${data.error?.message ?? res.statusText}`);
  const places: PlaceResult[] = (data.places ?? []).map((p: any) => {
    const website = String(p.websiteUri ?? "");
    const whatsapp = toWhatsapp(p.internationalPhoneNumber, p.nationalPhoneNumber);
    const local = whatsapp.slice(4);
    const r: PlaceResult = {
      placeId: p.id, name: p.displayName?.text ?? "", address: p.formattedAddress ?? "", phone: p.nationalPhoneNumber ?? p.internationalPhoneNumber ?? "",
      whatsapp, website, rating: p.rating ?? null, ratingCount: p.userRatingCount ?? null, category: p.primaryTypeDisplayName?.text ?? nicho,
      hours: p.regularOpeningHours?.weekdayDescriptions ?? [],
      semSite: !website && Boolean(whatsapp), socialOnly: Boolean(website) && SOCIAL.test(website), mobile: local.length === 9 && local.startsWith("9"),
      lat: p.location?.latitude ?? null, lng: p.location?.longitude ?? null, photo: p.photos?.[0]?.name ?? "", photos: (p.photos ?? []).slice(0, 4).map((x: any) => x.name).filter(Boolean),
    };
    return { ...r, ...opportunity(r) };
  });
  places.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  return { places, nextPageToken: (data.nextPageToken as string) ?? null };
}

// Baixa a 1ª foto real da empresa no Google (servidor), para usar como capa do site
export async function downloadPlacePhoto(photoName: string): Promise<{ base64: string; mime: string } | null> {
  if (!photoName) return null;
  // Foto capturada pela extensão do Maps (URL pública do Google): baixa direto, só de domínios de imagem do Google
  if (/^https:\/\//.test(photoName)) {
    let host = "";
    try { host = new URL(photoName).hostname; } catch { return null; }
    if (!/(^|\.)(googleusercontent\.com|ggpht\.com)$/.test(host)) return null;
    const r = await fetch(photoName, { signal: AbortSignal.timeout(8000), redirect: "follow" }).catch(() => null);
    if (!r?.ok) return null;
    const mime = r.headers.get("content-type") || "image/jpeg";
    if (!mime.startsWith("image/")) return null;
    const b = Buffer.from(await r.arrayBuffer());
    if (b.length < 3000 || b.length > 5_000_000) return null;
    return { base64: b.toString("base64"), mime: mime.split(";")[0] };
  }
  const cfg = await getConfig();
  if (!cfg.GOOGLE_PLACES_API_KEY) return null;
  const res = await fetch(`${process.env.DRB_TEST_PLACES_URL || "https://places.googleapis.com"}/v1/${photoName}/media?maxWidthPx=1600&key=${encodeURIComponent(cfg.GOOGLE_PLACES_API_KEY.trim())}`, { signal: AbortSignal.timeout(7000) }).catch(() => null);
  if (!res?.ok) return null;
  const mime = res.headers.get("content-type") || "image/jpeg";
  if (!mime.startsWith("image/")) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 4_500_000) return null;
  return { base64: buf.toString("base64"), mime: mime.split(";")[0] };
}
