import { api, body } from "@/lib/api";
import { generateSpeech } from "@/lib/elevenlabs";
import { openaiSpeech } from "@/lib/tts";
import { getConfig } from "@/lib/settings";

export const maxDuration = 30;

// Voz da Secretária: ElevenLabs (se configurado) → voz do ChatGPT (OpenAI TTS) → 204 (o navegador usa a voz do sistema)
export const POST = api(async (req, _ctx, app) => {
  const { text } = await body<{ text: string }>(req);
  const t = (text ?? "").slice(0, 1500);
  if (!t.trim()) return new Response(null, { status: 204 });
  const cfg = await getConfig();
  const order = cfg.SECRETARY_VOICE === "openai" ? ["openai", "elevenlabs"] : ["elevenlabs", "openai"];
  for (const p of order) {
    try {
      const mp3 = p === "elevenlabs" ? await generateSpeech(t, app.orgId) : await openaiSpeech(t, cfg.AUDIO_OPENAI_VOICE || "nova");
      return new Response(new Uint8Array(mp3), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
    } catch { /* tenta o próximo */ }
  }
  return new Response(null, { status: 204 });
}, { module: "secretario" });
