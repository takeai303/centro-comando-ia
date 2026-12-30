import { api, body } from "@/lib/api";
import { prisma, logActivity } from "@/lib/db";
import { withOrg, withSystem, currentOrgId } from "@/lib/context";
import { MASTER_ORG_ID } from "@/lib/auth";
import { createCharge, findOrCreateCustomer } from "@/lib/asaas";
import { normMethod } from "@/lib/checkout";
import { balance, creditPacks, usageAllOrgs, usageByKind } from "@/lib/credits";

export const dynamic = "force-dynamic";
export const maxDuration = 26;

// Saldo de créditos de IA, onde gastou e os pacotes à venda (Super Admin vê também o gasto de cada cliente)
export const GET = api(async () => {
  const b = await balance();
  return { ...b, usage: await usageByKind(), packs: await creditPacks(), orgs: b.master ? await usageAllOrgs() : undefined };
});

// Compra de pacote: cobrança avulsa (Pix ou cartão) no Asaas da Matriz; o webhook ("CRED_<pacote>_<cliente>") libera os créditos
export const POST = api(async (req) => {
  const b = await body<{ pack?: string; cpfCnpj?: string; email?: string; phone?: string; metodo?: string }>(req);
  const orgId = currentOrgId();
  const pack = (await creditPacks()).find((p) => p.id === b.pack);
  if (!pack) throw new Error("Escolha um pacote.");
  const doc = String(b.cpfCnpj ?? "").replace(/\D/g, "");
  if (doc.length !== 11 && doc.length !== 14) throw new Error("Informe um CPF ou CNPJ válido para emitir a cobrança.");
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId }, select: { name: true, contactName: true, phone: true } }));
  const name = org?.name || org?.contactName || "Cliente";
  const today = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  const r = await withOrg(MASTER_ORG_ID, async () => {
    const customer = await findOrCreateCustomer({ name, cpfCnpj: doc, email: b.email?.trim() || "", mobilePhone: b.phone || org?.phone || "" });
    const c = await createCharge({ customerId: customer.id, billingType: normMethod(b.metodo), value: pack.price, dueDate: today, description: `Scala AI – ${pack.credits.toLocaleString("pt-BR")} créditos de IA – ${name}`, externalReference: `CRED_${pack.id}_${orgId}` });
    await logActivity("financeiro", `Pacote de ${pack.credits} créditos de IA pedido por ${name} (${c.payment.id})`);
    return { invoiceUrl: c.payment.invoiceUrl, pix: c.pix };
  });
  return { ok: true, ...r, price: pack.price, credits: pack.credits };
});
