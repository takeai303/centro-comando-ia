import { api, body } from "@/lib/api";
import { speechForReply } from "@/lib/tts";

export const maxDuration = 30;

// Amostra da voz configurada em "Áudio com IA"
export const POST = api(async (req) => {
  const { text } = await body<{ text?: string }>(req);
  const mp3 = await speechForReply(text || "Olá! Eu sou a assistente virtual da clínica. Como posso te ajudar hoje?");
  return new Response(new Uint8Array(mp3), { headers: { "Content-Type": "audio/mpeg" } });
}, { module: ["whatsapp", "instagram"] });
