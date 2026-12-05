import { api, body } from "@/lib/api";
import { getConfig, saveSettings } from "@/lib/settings";
import { listGroups } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

// Grupo do WhatsApp que recebe os avisos de novas vendas (opcional)
export const GET = api(async (_req, _ctx, app) => {
  if (app.role === "vendedor" || app.role === "contador") return { group: "", groups: [] };
  const cfg = await getConfig();
  const groups = await listGroups().catch(() => []);
  return { group: cfg.TEAM_SALES_GROUP ?? "", groups };
});

export const POST = api(async (req, _ctx, app) => {
  if (app.role === "vendedor" || app.role === "contador") throw new Error("Apenas o administrador.");
  const { group } = await body<{ group: string }>(req);
  await saveSettings({ TEAM_SALES_GROUP: group ?? "" });
  return { ok: true };
});
