import { api, body } from "@/lib/api";
import { testProvider } from "@/lib/ai";
import { testAsaas } from "@/lib/asaas";
import { testMeta } from "@/lib/meta";
import { testEmail } from "@/lib/email";
import { testCalendar } from "@/lib/calendar";

export const maxDuration = 30;

export const POST = api(async (req) => {
  const { target } = await body<{ target: string }>(req);
  const tests: Record<string, () => Promise<string>> = {
    openai: async () => `OpenAI respondeu: ${await testProvider("openai")}`,
    gemini: async () => `Gemini respondeu: ${await testProvider("gemini")}`,
    asaas: testAsaas,
    meta: testMeta,
    gmail: () => testEmail("gmail"),
    outlook: () => testEmail("outlook"),
    calendar: testCalendar,
  };
  const fn = tests[target];
  if (!fn) throw new Error("Teste desconhecido.");
  return { message: await fn() };
});
