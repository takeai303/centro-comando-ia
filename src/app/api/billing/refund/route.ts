import { api } from "@/lib/api";
import { currentOrgId } from "@/lib/context";
import { requestGuaranteeRefund } from "@/lib/billing";

// Garantia de 7 dias: estorna no Asaas, cancela a assinatura e avisa por WhatsApp e e-mail
export const POST = api(async (_req, _ctx, app) => {
  if (app.role !== "cliente" || (app.isSuperAdmin && !app.impersonating)) throw new Error("Apenas o titular da conta pode pedir o estorno.");
  if (app.impersonating) throw new Error("O estorno só pode ser pedido pelo próprio cliente (ou faça direto no Asaas).");
  return requestGuaranteeRefund(currentOrgId());
});
