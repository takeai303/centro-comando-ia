import { api, body } from "@/lib/api";
import { generateSpeech } from "@/lib/elevenlabs";
import { generateText } from "@/lib/ai";
import { logActivity } from "@/lib/db";

export const maxDuration = 60;

// Gera MP3. Com "ai": true, a IA primeiro escreve o texto a partir da instrução.
export const POST = api(async (req, _ctx, app) => {
  const { text, ai } = await body<{ text: string; ai?: boolean }>(req);
  if (!text?.trim()) throw new Error("Digite um texto.");
  const finalText = ai
    ? await generateText({ system: "Escreva um texto curto para ser falado em áudio, em português do Brasil, natural e sem emojis, sem marcações.", prompt: text })
    : text;
  const audio = await generateSpeech(finalText, app.orgId);
  await logActivity("voz", `Áudio gerado (${finalText.length} caracteres)`);
  return new Response(new Uint8Array(audio), {
    headers: { "Content-Type": "audio/mpeg", "Content-Disposition": 'inline; filename="audio.mp3"', "X-Text": encodeURIComponent(finalText.slice(0, 1500)) },
  });
}, { module: "voz" });
