import { api, body } from "@/lib/api";
import { askSecretary } from "@/lib/secretary";

export const maxDuration = 180;

export const POST = api(async (req, _ctx, app) => {
  const { question, history, userName, tratamento } = await body<{ question: string; history?: { role: "user" | "assistant"; text: string }[]; userName?: string; tratamento?: string }>(req);
  if (!question?.trim()) throw new Error("Faça uma pergunta.");
  return askSecretary(app, question.trim(), history ?? [], { userName, tratamento });
}, { module: "secretario" });
