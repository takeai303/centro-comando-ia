import { api, body } from "@/lib/api";
import { getConfig, saveSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const GET = api(async () => ({ voiceAlerts: (await getConfig()).VOICE_ALERTS === "on" }));

export const POST = api(async (req) => {
  const { voiceAlerts } = await body<{ voiceAlerts: boolean }>(req);
  await saveSettings({ VOICE_ALERTS: voiceAlerts ? "on" : "off" });
  return { voiceAlerts };
}, { module: "secretario" });
