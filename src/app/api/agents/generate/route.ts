import { api, body } from "@/lib/api";
import { generateAgentPrompt } from "@/lib/ai-agents";

export const maxDuration = 26;

// "Gerar Prompt Profissional com IA": produto + objetivo → prompt completo com gatilhos, objeções e fechamento
export const POST = api(async (req) => {
  const b = await body<{ product: string; objective: "sdr" | "receptivo"; company?: string; audience?: string; tone?: string; extra?: string }>(req);
  return { prompt: await generateAgentPrompt(b) };
}, { module: "agentes" });
