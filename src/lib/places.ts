// Google Places API (New) – busca empresas por nicho + cidade e identifica quem está SEM SITE no Google
import { getConfig, requireKeys } from "./settings";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const PLACES_FIELD_MASK =
  "places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.internationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,places.primaryTypeDisplayName,places.regularOpeningHours";

export type PlaceResult = {
  placeId: string; name: string; address: string; phone: string; whatsapp: string; website: string;
  rating: number | null; ratingCount: number | null; category: string; hours: string[];
  semSite: boolean; socialOnly: boolean; mobile: boolean;
};

const SOCIAL = /instagram\.com|facebook\.com|fb\.com|wa\.me|whatsapp\.com|linktr\.ee|tiktok\.com/i;

export function toWhatsapp(intl?: string, national?: string) {
  let d = String(intl || national || "").replace(/\D/g, "");
  if (!d) return "";
  if (!d.startsWith("55")) d = "55" + d;
  return d.length === 12 || d.length === 13 ? d : "";
}

export async function searchPlaces(nicho: string, cidade: string, pageToken?: string) {
  const cfg = await getConfig();
  requireKeys(cfg, ["GOOGLE_PLACES_API_KEY"], "Google Places");
  if (!nicho.trim() || !cidade.trim()) throw new Error("Informe o nicho e a cidade.");
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": cfg.GOOGLE_PLACES_API_KEY.trim(), "X-Goog-FieldMask": `${PLACES_FIELD_MASK},nextPageToken` },
    body: JSON.stringify({ textQuery: `${nicho.trim()} em ${cidade.trim()}`, languageCode: "pt-BR", regionCode: "BR", pageSize: 20, ...(pageToken ? { pageToken } : {}) }),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Google Places: ${data.error?.message ?? res.statusText}`);
  const places: PlaceResult[] = (data.places ?? []).map((p: any) => {
    const website = String(p.websiteUri ?? "");
    const whatsapp = toWhatsapp(p.internationalPhoneNumber, p.nationalPhoneNumber);
    const local = whatsapp.slice(4);
    return {
      placeId: p.id, name: p.displayName?.text ?? "", address: p.formattedAddress ?? "", phone: p.nationalPhoneNumber ?? p.internationalPhoneNumber ?? "",
      whatsapp, website, rating: p.rating ?? null, ratingCount: p.userRatingCount ?? null, category: p.primaryTypeDisplayName?.text ?? nicho,
      hours: p.regularOpeningHours?.weekdayDescriptions ?? [],
      semSite: !website && Boolean(whatsapp), socialOnly: Boolean(website) && SOCIAL.test(website), mobile: local.length === 9 && local.startsWith("9"),
    };
  });
  return { places, nextPageToken: (data.nextPageToken as string) ?? null };
}
