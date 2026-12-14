import { api, body } from "@/lib/api";
import { generateBusinessPrompt, type BusinessBrief } from "@/lib/prompt-builder";

export const maxDuration = 60;

// Treinamento da IA → "Gerar prompt com IA" a partir das informações da empresa
export const POST = api(async (req) => ({ prompt: await generateBusinessPrompt(await body<BusinessBrief>(req)) }));
