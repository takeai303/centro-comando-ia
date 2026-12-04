import { api, body } from "@/lib/api";
import { getConfig, saveSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

const MAP = {
  voiceAlerts: "VOICE_ALERTS",
  leads: "VOICE_ALERT_LEADS",
  leadName: "VOICE_ALERT_LEAD_NAME",
  agenda: "VOICE_ALERT_AGENDA",
} as const;

// Preferências do Secretário por voz (por organização)
export const GET = api(async () => {
  const c = await getConfig();
  return {
    voiceAlerts: c.VOICE_ALERTS === "on",
    leads: c.VOICE_ALERT_LEADS !== "off",
    leadName: c.VOICE_ALERT_LEAD_NAME !== "off",
    agenda: c.VOICE_ALERT_AGENDA !== "off",
    wakeWord: c.VOICE_WAKE_WORD ?? "",
    voice: c.SECRETARY_VOICE === "openai" ? "openai" : "elevenlabs",
    hasElevenLabs: Boolean(c.ELEVENLABS_API_KEY && c.ELEVENLABS_VOICE_ID),
    hasOpenAI: Boolean(c.OPENAI_API_KEY),
  };
});

export const POST = api(async (req) => {
  const b = await body<Partial<Record<keyof typeof MAP, boolean>> & { wakeWord?: string; voice?: string }>(req);
  const values: Record<string, string> = {};
  for (const [k, key] of Object.entries(MAP)) {
    const v = b[k as keyof typeof MAP];
    if (typeof v === "boolean") values[key] = v ? "on" : "off";
  }
  if (b.voice === "openai" || b.voice === "elevenlabs") values.SECRETARY_VOICE = b.voice;
  if (typeof b.wakeWord === "string") values.VOICE_WAKE_WORD = b.wakeWord.trim().slice(0, 30);
  await saveSettings(values);
  return { ok: true };
}, { module: "secretario" });
