import { api } from "@/lib/api";
import { getConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

// Quais chaves/conexões o cliente já configurou (só verdadeiro/falso; nunca devolve a chave)
export const GET = api(async () => {
  const c = await getConfig();
  const has = (k: string) => Boolean(String(c[k] ?? "").trim());
  return {
    openai: has("OPENAI_API_KEY"),
    gemini: has("GEMINI_API_KEY"),
    comtele: has("COMTELE_AUTH_KEY"),
    brevo: has("BREVO_API_KEY") && has("BREVO_SENDER_EMAIL"),
    google: has("GOOGLE_REFRESH_TOKEN"),
    asaas: has("ASAAS_API_KEY"),
    maps: has("MAPS_EXT_TOKEN"),
    espiao: has("APIFY_TOKEN"),
    voz: has("ELEVENLABS_API_KEY"),
  };
});
