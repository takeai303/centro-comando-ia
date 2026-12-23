// Texto → áudio MP3 para respostas da IA: Voz Nativa GPT (OpenAI) ou ElevenLabs
import { getConfig } from "./settings";
import { currentOrgId } from "./context";
import { generateSpeech } from "./elevenlabs";

export async function openaiSpeech(text: string, voice = "nova"): Promise<Buffer> {
  const cfg = await getConfig();
  if (!cfg.OPENAI_API_KEY) throw new Error("Voz GPT: cadastre a OpenAI API Key.");
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini-tts",
      voice,
      input: text.slice(0, 4000),
      response_format: "mp3",
      instructions: "Fale em português do Brasil, com tom natural, acolhedor e humano, ritmo de conversa.",
    }),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(`Voz GPT: ${d.error?.message ?? res.statusText}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

// Usa o provedor escolhido em "Áudio com IA". Voz GPT: se falhar, tenta o ElevenLabs. ElevenLabs: nunca troca de voz.
export async function speechForReply(raw: string): Promise<Buffer> {
  const cfg = await getConfig();
  // O link vai por texto (junto do áudio): no áudio a IA não lê o endereço
  const text = raw.replace(/https?:\/\/\S+/g, "o link aqui embaixo").replace(/\s{2,}/g, " ").trim() || raw;
  // Com ElevenLabs escolhido, a voz é SEMPRE a do ElevenLabs: se falhar, a resposta vai em texto
  // (não troca para outra voz no meio da conversa, que soa estranho para o cliente)
  const order = cfg.AUDIO_PROVIDER === "elevenlabs" ? ["elevenlabs"] : ["openai", "elevenlabs"];
  let lastErr: unknown;
  for (const p of order) {
    try {
      if (p === "elevenlabs") return await generateSpeech(text, currentOrgId());
      return await openaiSpeech(text, cfg.AUDIO_OPENAI_VOICE || "nova");
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Sem provedor de voz configurado.");
}
