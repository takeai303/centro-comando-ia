import { api, body } from "@/lib/api";
import { askSecretary } from "@/lib/secretary";

export const maxDuration = 60;

export const POST = api(async (req, _ctx, app) => {
  const { question, history } = await body<{ question: string; history?: { role: "user" | "assistant"; text: string }[] }>(req);
  if (!question?.trim()) throw new Error("Faça uma pergunta.");
  return askSecretary(app, question.trim(), history ?? []);
}, { module: "secretario" });
