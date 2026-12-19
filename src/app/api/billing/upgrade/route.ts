import { api, body } from "@/lib/api";
import { currentOrgId } from "@/lib/context";
import { startUpgrade } from "@/lib/billing";
import { isPlanTier } from "@/lib/modules";
import { normMethod } from "@/lib/checkout";

export const maxDuration = 26;

// Upgrade de plano pelo próprio painel: cria a assinatura do novo plano no Asaas ("UPGRADE_<plano>_<cliente>")
export const POST = api(async (req, _ctx, app) => {
  if (app.role !== "cliente" || (app.isSuperAdmin && !app.impersonating)) throw new Error("O upgrade é feito pelo próprio cliente.");
  const b = await body<{ tier?: string; ciclo?: string; keys?: boolean; document?: string; email?: string; metodo?: string; promo?: boolean }>(req);
  if (!isPlanTier(b.tier)) throw new Error("Plano inválido.");
  return startUpgrade(currentOrgId(), b.tier, b.ciclo === "anual" ? "anual" : "mensal", Boolean(b.keys), { document: b.document, email: b.email, method: normMethod(b.metodo), promo: Boolean(b.promo) });
});
