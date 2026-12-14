import { api, body } from "@/lib/api";
import { getConfig, saveSettings } from "@/lib/settings";
import { listGroups } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

// Grupo do WhatsApp que recebe os avisos de novas vendas (opcional) e modelo do Escritório Virtual
export const GET = api(async (_req, _ctx, app) => {
  const cfg = await getConfig();
  const theme = cfg.OFFICE_THEME || "moderno";
  if (app.role === "vendedor" || app.role === "contador") return { group: "", groups: [], theme };
  const groups = await listGroups().catch(() => []);
  return { group: cfg.TEAM_SALES_GROUP ?? "", groups, theme };
});

export const POST = api(async (req, _ctx, app) => {
  if (app.role === "vendedor" || app.role === "contador") throw new Error("Apenas o administrador.");
  const b = await body<{ group?: string; theme?: string }>(req);
  if (b.theme !== undefined) await saveSettings({ OFFICE_THEME: String(b.theme).replace(/[^a-z]/g, "").slice(0, 20) });
  if (b.group !== undefined) await saveSettings({ TEAM_SALES_GROUP: b.group ?? "" });
  return { ok: true };
});
