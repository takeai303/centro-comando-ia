import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { withSystem, currentOrgId } from "@/lib/context";
import { GUARANTEE_DAYS, REFUND_RULES, openInvoice, panelBilling, planPrices, priceOf } from "@/lib/billing";
import { isPlanTier } from "@/lib/modules";

export const dynamic = "force-dynamic";

// Minha Assinatura (cliente): plano, dias restantes, link de pagamento/renovação e garantia de 7 dias
export const GET = api(async () => {
  const id = currentOrgId();
  const o = await withSystem(() => prisma.organization.findUniqueOrThrow({ where: { id } }));
  const daysLeft = o.expiresAt ? Math.ceil((o.expiresAt.getTime() - Date.now()) / 86400_000) : null;
  const guaranteeUntil = o.paidAt ? new Date(o.paidAt.getTime() + GUARANTEE_DAYS * 86400_000) : null;
  const { prices } = await panelBilling();
  return {
    plan: o.plan, expiresAt: o.expiresAt, daysLeft, status: o.status, paidAt: o.paidAt, guaranteeUntil,
    canRefund: Boolean(guaranteeUntil && guaranteeUntil.getTime() > Date.now() && o.lastPaymentId && !o.refundStatus),
    refundStatus: o.refundStatus, lastPaymentMethod: o.lastPaymentMethod, lastPaymentValue: o.lastPaymentValue, lastPaymentAt: o.lastPaymentAt,
    hasSubscription: Boolean(o.asaasSubId), invoiceUrl: o.asaasSubId ? await openInvoice(o).catch(() => o.invoiceUrl) : "",
    price: isPlanTier(o.planTier) && o.plan ? await priceOf(o.planTier, o.plan === "anual" ? "anual" : "mensal", o.keysIncluded) : o.plan === "anual" ? prices.anual : o.plan === "mensal" ? prices.mensal : null,
    rules: REFUND_RULES, guaranteeDays: GUARANTEE_DAYS,
    planTier: o.planTier, keysIncluded: o.keysIncluded, waLimit: o.waLimit, agentLimit: o.agentLimit, hasDocument: Boolean(o.document),
    plans: await planPrices(), pendingUpgrade: o.pendingUpgrade,
    trialEndsAt: !o.paidAt && o.trialEndsAt && o.trialEndsAt.getTime() > Date.now() ? o.trialEndsAt : null, trialCanceled: Boolean(!o.paidAt && o.trialEndsAt && !o.asaasSubId),
  };
});
