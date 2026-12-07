import { api, body } from "@/lib/api";
import { prisma, logActivity } from "@/lib/db";
import { withOrg, withSystem, currentOrgId } from "@/lib/context";
import { MASTER_ORG_ID } from "@/lib/auth";
import { findOrCreateCustomer, createSubscription, subscriptionPayments } from "@/lib/asaas";
import { waLimitInfo, WA_MAX } from "@/lib/wa-connections";
import { normMethod } from "@/lib/checkout";

export const dynamic = "force-dynamic";
export const maxDuration = 26;

// Venda de +1 conexão de WhatsApp: assinatura mensal criada na conta Asaas da MATRIZ (plataforma).
// O webhook do Asaas da Matriz (externalReference "ADDON_WA_<orgId>") libera a conexão automaticamente.
export const POST = api(async (req) => {
  const b = await body<{ cpfCnpj?: string; email?: string; phone?: string; metodo?: string }>(req);
  const orgId = currentOrgId();
  const { limit, price, canBuy } = await waLimitInfo(orgId);
  if (limit >= WA_MAX) throw new Error("Você já tem o máximo de 4 conexões de WhatsApp.");
  if (!canBuy) throw new Error("A venda de conexões adicionais ainda não está disponível. Fale com o suporte.");
  const doc = String(b.cpfCnpj ?? "").replace(/\D/g, "");
  if (doc.length !== 11 && doc.length !== 14) throw new Error("Informe um CPF ou CNPJ válido para emitir a cobrança.");
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId }, select: { name: true, contactName: true } }));
  const name = org?.name || org?.contactName || "Cliente";
  const today = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  const result = await withOrg(MASTER_ORG_ID, async () => {
    const customer = await findOrCreateCustomer({ name, cpfCnpj: doc, email: b.email?.trim() || "", mobilePhone: b.phone || "" });
    const sub = await createSubscription({
      customerId: customer.id, billingType: normMethod(b.metodo), value: price, nextDueDate: today, cycle: "MONTHLY",
      description: `Conexão WhatsApp adicional – ${name}`, externalReference: `ADDON_WA_${orgId}`,
    });
    let invoiceUrl = "";
    for (let i = 0; i < 4 && !invoiceUrl; i++) {
      const pays = await subscriptionPayments(sub.id).catch(() => []);
      invoiceUrl = pays[0]?.invoiceUrl ?? "";
      if (!invoiceUrl) await new Promise((r) => setTimeout(r, 1200));
    }
    await logActivity("financeiro", `Conexão WhatsApp adicional solicitada por ${name} (assinatura ${sub.id})`);
    return { subscriptionId: sub.id as string, invoiceUrl };
  });
  return { ok: true, ...result, price };
}, { module: "whatsapp" });
