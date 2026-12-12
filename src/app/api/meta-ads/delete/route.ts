import { api, body } from "@/lib/api";
import { logActivity } from "@/lib/db";
import { deleteAllCreated, deleteAllInAccount, deleteCampaignById } from "@/lib/meta-create";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// scope: "one" (campaignId) · "created" (todas as criadas pelo painel) · "account" (todas da conta selecionada)
export const POST = api(async (req) => {
  const b = await body<{ scope?: "one" | "created" | "account"; campaignId?: string }>(req);
  if (b.scope === "account") { const r = await deleteAllInAccount(); await logActivity("trafego", `🗑️ ${r.apagadas} campanha(s) apagadas da conta de anúncios`); return r; }
  if (b.scope === "created") { const r = await deleteAllCreated(); await logActivity("trafego", `🗑️ ${r.apagadas} campanha(s) criadas pelo painel apagadas`); return r; }
  if (!b.campaignId) throw new Error("Informe a campanha.");
  await deleteCampaignById(b.campaignId);
  await logActivity("trafego", `🗑️ Campanha ${b.campaignId} apagada`);
  return { apagadas: 1, falhas: [] };
}, { module: "trafego" });
