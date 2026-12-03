import { api, body } from "@/lib/api";
import { listVoices } from "@/lib/elevenlabs";

export const maxDuration = 30;

// Lista as vozes da conta ElevenLabs (usa a chave digitada ou a salva da organização)
export const POST = api(async (req) => {
  const { apiKey } = await body<{ apiKey?: string }>(req);
  return { voices: await listVoices(apiKey) };
}, { module: "voz" });
