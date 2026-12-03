import { api, body } from "@/lib/api";
import { generateSpeech } from "@/lib/elevenlabs";

export const maxDuration = 30;

// Voz do Secretário via ElevenLabs. Sem ElevenLabs, responde 204 e o navegador usa a voz do sistema.
export const POST = api(async (req, _ctx, app) => {
  const { text } = await body<{ text: string }>(req);
  try {
    const mp3 = await generateSpeech((text ?? "").slice(0, 1200), app.orgId);
    return new Response(new Uint8Array(mp3), { headers: { "Content-Type": "audio/mpeg" } });
  } catch {
    return new Response(null, { status: 204 });
  }
}, { module: "secretario" });
