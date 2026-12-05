import { api, body } from "@/lib/api";
import { searchPlaces } from "@/lib/places";

export const maxDuration = 20;

// Extrator oficial Google Meu Negócio (Places API New) – usado pela Netlify Function google-places-search
export const POST = api(async (req) => {
  const b = await body<{ nicho: string; cidade: string; pageToken?: string }>(req);
  return searchPlaces(b.nicho ?? "", b.cidade ?? "", b.pageToken);
}, { module: ["prospeccao", "sites"] });
