import { api, body } from "@/lib/api";
import { scheduleFromText } from "@/lib/agents";

export const maxDuration = 60;

export const POST = api(async (req) => {
  const { text } = await body<{ text: string }>(req);
  if (!text) throw new Error("Descreva a reunião.");
  return scheduleFromText(text);
}, { module: "agenda" });
