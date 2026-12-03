import { api, body } from "@/lib/api";
import { chargeFromText } from "@/lib/agents";

export const maxDuration = 60;

export const POST = api(async (req) => {
  const { text } = await body<{ text: string }>(req);
  return chargeFromText(text);
}, { module: "financeiro" });
