import { api } from "@/lib/api";
import { transcribeAudio } from "@/lib/ai";

export const maxDuration = 30;

// Frases que o reconhecimento costuma "alucinar" em trechos de silêncio/ruído
const NOISE = /^(obrigad[oa][.!]?|tchau[.!]?|legendas? (pela|por) .*|amara\.org.*|inscreva-se.*|\.+|…|música|\[.*\]|\(.*\))$/i;

// Áudio do microfone (gravado no navegador) → texto, via OpenAI (gpt-4o-mini-transcribe) ou Gemini
export const POST = api(async (req) => {
  const mime = req.headers.get("content-type") || "audio/webm";
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length < 1500) return { text: "" };
  if (buf.length > 8 * 1024 * 1024) throw new Error("Áudio muito longo.");
  const text = (await transcribeAudio(buf.toString("base64"), mime)).trim();
  return { text: NOISE.test(text) ? "" : text };
}, { module: "secretario" });
