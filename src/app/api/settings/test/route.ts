import { api, body } from "@/lib/api";
import { testProvider } from "@/lib/ai";
import { testAsaas } from "@/lib/asaas";
import { testInstagram } from "@/lib/meta";
import { testEvolution } from "@/lib/whatsapp";
import { testEmail } from "@/lib/email";
import { testCalendar } from "@/lib/calendar";
import { testElevenLabs } from "@/lib/elevenlabs";
import { testBrevo } from "@/lib/brevo";
import { testManyChat } from "@/lib/manychat";
import { testTwilio } from "@/lib/twilio";

export const maxDuration = 30;

export const POST = api(async (req) => {
  const { target, apiKey } = await body<{ target: string; apiKey?: string }>(req);
  const tests: Record<string, () => Promise<string>> = {
    openai: async () => `OpenAI respondeu: ${await testProvider("openai")}`,
    gemini: async () => `Gemini respondeu: ${await testProvider("gemini")}`,
    asaas: testAsaas,
    instagram: testInstagram,
    evolution: testEvolution,
    gmail: () => testEmail("gmail"),
    outlook: () => testEmail("outlook"),
    calendar: testCalendar,
    brevo: testBrevo,
    manychat: testManyChat,
    twilio_sms: () => testTwilio("sms"),
    twilio_call: () => testTwilio("call"),
    elevenlabs: async () => (await testElevenLabs(apiKey)).message,
  };
  const fn = tests[target];
  if (!fn) throw new Error("Teste desconhecido.");
  return { message: await fn() };
});
