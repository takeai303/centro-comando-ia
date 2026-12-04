import { api, body } from "@/lib/api";
import { getConfig, saveSettings } from "@/lib/settings";
import { PALETTES } from "@/lib/palettes";

export const dynamic = "force-dynamic";

export const GET = api(async () => ({ palette: (await getConfig()).APP_PALETTE || "midnight" }));

export const POST = api(async (req) => {
  const { palette } = await body<{ palette: string }>(req);
  if (!PALETTES.some((p) => p.id === palette)) throw new Error("Tema inválido.");
  await saveSettings({ APP_PALETTE: palette });
  return { ok: true };
});
