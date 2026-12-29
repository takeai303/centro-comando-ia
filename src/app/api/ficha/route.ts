import { api, body } from "@/lib/api";
import { QUESTIONS, getProfile, saveProfile } from "@/lib/business-profile";
import { getConfig, saveSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

// Ficha do Negócio (as 5 perguntas do Thiago) + o WhatsApp que recebe as aprovações do time
export const GET = api(async () => ({ questions: QUESTIONS, profile: await getProfile(), phone: (await getConfig()).AUTOPILOT_PHONE ?? "" }));
export const POST = api(async (req) => {
  const b = await body<Record<string, unknown>>(req);
  if (typeof b.phone === "string") await saveSettings({ AUTOPILOT_PHONE: b.phone.replace(/[^\d,;\s]/g, "").trim() });
  return saveProfile(b);
});
