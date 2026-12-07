// Checkout próprio: o cliente escolhe Pix (Pix Automático nas assinaturas) ou cartão de crédito — sem boleto.
// Usado pelos produtos da vitrine, pelos links que a IA gera e pela ativação dos sites.
import { prisma } from "./db";
import { withOrg, withSystem, currentOrgId } from "./context";
import { appUrl } from "./settings";
import { findOrCreateCustomer, createCharge, createSubscription, subscriptionPayments } from "./asaas";

export type PayMethod = "PIX" | "CREDIT_CARD";
export const normMethod = (v: unknown): PayMethod => (/cart|card|credit|credito|crédito/i.test(String(v ?? "")) ? "CREDIT_CARD" : "PIX");
export const methodLabel = (m: string) => (m === "CREDIT_CARD" ? "cartão de crédito" : "Pix");

// Link de pagamento do produto: links antigos do Asaas (que mostravam boleto) passam a usar o checkout Pix/cartão
export function productPayUrl(p: { id: string; price: number; paymentLink: string | null }) {
  const l = (p.paymentLink ?? "").trim();
  if (l && !/asaas\.com/i.test(l)) return l; // link externo (Hotmart etc.) fica como está
  return p.price > 0 ? `${appUrl()}/pagar/p/${p.id}` : "";
}
export const sitePayUrl = (siteId: string) => `${appUrl()}/pagar/s/${siteId}`;

// Link avulso criado pela IA ou pelo secretário (valor, descrição e recorrência)
export async function createCustomLink(d: { name: string; description?: string; value: number; cycle?: "" | "MONTHLY" | "YEARLY" }) {
  if (!(d.value > 0)) throw new Error("Informe um valor maior que zero.");
  const l = await prisma.checkoutLink.create({ data: { organizationId: currentOrgId(), name: d.name.slice(0, 120), description: (d.description ?? "").slice(0, 500), value: Math.round(d.value * 100) / 100, cycle: d.cycle ?? "" } });
  return { id: l.id, url: `${appUrl()}/pagar/l/${l.id}` };
}

type Item = { orgId: string; orgName: string; hasLogo: boolean; name: string; description: string; value: number; cycle: string; image?: string };
export async function resolveCheckout(kind: string, id: string): Promise<Item | null> {
  return withSystem(async () => {
    if (kind === "p") {
      const p = await prisma.product.findUnique({ where: { id } });
      if (!p || !p.active || !(p.price > 0)) return null;
      const o = await prisma.organization.findUnique({ where: { id: p.organizationId }, select: { name: true, logo: true } });
      return { orgId: p.organizationId, orgName: o?.name ?? "", hasLogo: Boolean(o?.logo), name: p.name, description: p.description ?? "", value: p.price, cycle: p.billing === "monthly" ? "MONTHLY" : "", image: p.imageUrl ?? "" };
    }
    if (kind === "s") {
      const s = await prisma.siteClient.findUnique({ where: { id } });
      if (!s) return null;
      const o = await prisma.organization.findUnique({ where: { id: s.organizationId }, select: { name: true, logo: true } });
      return { orgId: s.organizationId, orgName: o?.name ?? "", hasLogo: Boolean(o?.logo), name: `Site ${s.name}`, description: "Site profissional + hospedagem", value: s.price || 39.9, cycle: "MONTHLY" };
    }
    if (kind === "l") {
      const l = await prisma.checkoutLink.findUnique({ where: { id } });
      if (!l) return null;
      const o = await prisma.organization.findUnique({ where: { id: l.organizationId }, select: { name: true, logo: true } });
      return { orgId: l.organizationId, orgName: o?.name ?? "", hasLogo: Boolean(o?.logo), name: l.name, description: l.description, value: l.value, cycle: l.cycle };
    }
    return null;
  });
}

// Cria a cobrança (ou assinatura) na conta Asaas da empresa dona do link e devolve a fatura
export async function payCheckout(kind: string, id: string, d: { name: string; document: string; email: string; phone: string; method: PayMethod; ref?: string }) {
  const item = await resolveCheckout(kind, id);
  if (!item) throw new Error("Link de pagamento não encontrado ou inativo.");
  const document = d.document.replace(/\D/g, "");
  if (document.length !== 11 && document.length !== 14) throw new Error("Informe um CPF ou CNPJ válido.");
  if (!/^\S+@\S+\.\S+$/.test(d.email)) throw new Error("Informe um e-mail válido.");
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const ref = d.ref ? `src=${d.ref.replace(/[^\w-]/g, "").slice(0, 20)}` : undefined;
  return withOrg(item.orgId, async () => {
    await (await import("./email-campaigns")).markEmailConversion(d.email);
    if (kind === "s") {
      const { createSiteSubscription } = await import("./sites");
      const r = await createSiteSubscription(id, { document, email: d.email, method: d.method });
      return { invoiceUrl: r.invoiceUrl ?? "" };
    }
    const customer = await findOrCreateCustomer({ name: d.name, cpfCnpj: document, email: d.email, mobilePhone: d.phone.replace(/\D/g, "") });
    // Produto da Vitrine: registra o pedido para o funil (parabéns + link de acesso + oferta seguinte)
    let extRef = ref;
    if (kind === "p") {
      const { createProductOrder } = await import("./funnel");
      const order = await createProductOrder(item.orgId, { productId: id, name: d.name, email: d.email, phone: d.phone, method: d.method, value: item.value });
      extRef = [`PROD_${order.id}`, ref].filter(Boolean).join(";");
    }
    if (item.cycle) {
      const sub = await createSubscription({ customerId: customer.id, billingType: d.method, value: item.value, nextDueDate: today, cycle: item.cycle, description: item.name, externalReference: extRef });
      let invoiceUrl = "";
      for (let i = 0; i < 4 && !invoiceUrl; i++) {
        const pays = await subscriptionPayments(sub.id).catch(() => []);
        invoiceUrl = pays[0]?.invoiceUrl ?? "";
        if (!invoiceUrl) await new Promise((res) => setTimeout(res, 900));
      }
      return { invoiceUrl };
    }
    const r = await createCharge({ customerId: customer.id, billingType: d.method, value: item.value, dueDate: today, description: item.name, externalReference: extRef });
    return { invoiceUrl: r.payment.invoiceUrl ?? "" };
  });
}
