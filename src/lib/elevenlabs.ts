import { currentAgentVoice } from "./ai-agents";
// ElevenLabs (Voz & Áudio IA) — chave, voz e modelo salvos por organização
import { getConfig, requireKeys } from "./settings";
import { withOrg } from "./context";

const BASE = "https://api.elevenlabs.io/v1";

async function el(path: string, apiKey: string, init: RequestInit = {}) {
  const res = await fetch(`${BASE}${path}`, { ...init, headers: { "xi-api-key": apiKey, ...(init.headers ?? {}) }, cache: "no-store" });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const d = data?.detail;
    const msg = typeof d === "string" ? d : d?.message || d?.status || JSON.stringify(data) || res.statusText;
    throw new Error(`ElevenLabs (HTTP ${res.status}): ${msg}`);
  }
  return res;
}

async function keyOrSaved(apiKey?: string) {
  if (apiKey && !apiKey.includes("••")) return apiKey.trim();
  const cfg = await getConfig();
  requireKeys(cfg, ["ELEVENLABS_API_KEY"], "ElevenLabs");
  return cfg.ELEVENLABS_API_KEY;
}

// Valida a chave em GET /v1/user e devolve plano e créditos
export async function testElevenLabs(apiKey?: string) {
  const key = await keyOrSaved(apiKey);
  const u = await (await el("/user", key)).json();
  const sub = u.subscription ?? {};
  const limit = Number(sub.character_limit ?? 0);
  const used = Number(sub.character_count ?? 0);
  return {
    tier: String(sub.tier ?? "desconhecido"),
    used,
    limit,
    remaining: Math.max(0, limit - used),
    message: `Plano ${sub.tier ?? "?"} — ${Math.max(0, limit - used).toLocaleString("pt-BR")} créditos restantes de ${limit.toLocaleString("pt-BR")}`,
  };
}

export type Voice = { voice_id: string; name: string; category?: string; labels?: Record<string, string>; preview_url?: string };

export async function listVoices(apiKey?: string): Promise<Voice[]> {
  const key = await keyOrSaved(apiKey);
  const d = await (await el("/voices", key)).json();
  return (d.voices ?? []).map((v: Voice) => ({ voice_id: v.voice_id, name: v.name, category: v.category, labels: v.labels, preview_url: v.preview_url }));
}

/**
 * Converte texto em áudio MP3 usando a chave, a voz e o modelo da organização.
 * Pode ser chamado de qualquer lugar do backend (agentes, webhooks, rotinas).
 */
export async function generateSpeech(text: string, organizationId: string): Promise<Buffer> {
  return withOrg(organizationId, async () => {
    const cfg = await getConfig();
    const voice = currentAgentVoice() || cfg.ELEVENLABS_VOICE_ID;
    requireKeys({ ...cfg, ELEVENLABS_VOICE_ID: voice }, ["ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID"], "ElevenLabs");
    if (!text.trim()) throw new Error("Texto vazio.");
    // Voz pela chave da Matriz: desconta créditos de IA (1 uso de voz a cada 500 caracteres)
    const global = (cfg.__GLOBAL_USED || "").split(",").includes("ELEVENLABS_API_KEY");
    if (global) {
      const c = await import("./credits");
      await c.assertCredits("voz");
      for (let i = 0; i < Math.max(1, Math.ceil(Math.min(text.length, 5000) / 500)); i++) await c.chargeCredits("voz").catch(() => {});
    }
    const res = await el(`/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, cfg.ELEVENLABS_API_KEY, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({
        text: text.slice(0, 5000),
        model_id: cfg.ELEVENLABS_MODEL || "eleven_multilingual_v2",
        voice_settings: { stability: 0.5, similarity_boost: 0.75 },
      }),
    });
    return Buffer.from(await res.arrayBuffer());
  });
}
