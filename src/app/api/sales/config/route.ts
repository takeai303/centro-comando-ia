import { api, body } from "@/lib/api";
import { getConfig, saveSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

// Links de checkout (Hotmart/PerfectPay) usados para gerar os links personalizados de cada vendedor
export const GET = api(async () => ({ links: (await getConfig()).EXTERNAL_CHECKOUT_LINKS ?? "" }), { module: ["financeiro", "equipe"] });
export const POST = api(async (req) => {
  const { links } = await body<{ links: string }>(req);
  await saveSettings({ EXTERNAL_CHECKOUT_LINKS: String(links ?? "").slice(0, 8000) });
  return { ok: true };
}, { module: ["financeiro", "equipe"] });
