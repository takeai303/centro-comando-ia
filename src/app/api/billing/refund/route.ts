import { api, body } from "@/lib/api";
import { currentOrgId } from "@/lib/context";
import { requestGuaranteeRefund } from "@/lib/billing";

// Garantia de 7 dias: estorna no Asaas, cancela a assinatura e avisa por WhatsApp e e-mail
export const POST = api(async (req, _ctx, app) => {
  if (app.role !== "cliente" || (app.isSuperAdmin && !app.impersonating)) throw new Error("Apenas o titular da conta pode pedir o estorno.");
  if (app.impersonating) throw new Error("O estorno só pode ser pedido pelo próprio cliente (ou faça direto no Asaas).");
  const b = await body<{ pixKey?: string }>(req).catch(() => ({} as { pixKey?: string }));
  return requestGuaranteeRefund(currentOrgId(), String(b.pixKey ?? "").trim().slice(0, 120));
});
