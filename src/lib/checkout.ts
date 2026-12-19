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
export function productPayUrl(p: { id: string; price: number; paymentLink: string | null; meetingOnly?: boolean }) {
  if (p.meetingOnly) return ""; // sob consulta: a IA agenda reunião
  const l = (p.paymentLink ?? "").trim();
  if (l.startsWith("/")) return `${appUrl()}${l}`; // link interno (ex.: /planos)
  if (l && !/asaas\.com/i.test(l)) return l; // link externo (Hotmart etc.) fica como está
  return p.price > 0 ? `${appUrl()}/pagar/p/${p.id}` : "";
}
// Imagem do produto com endereço completo (as imagens próprias ficam em /vitrine/…)
export const absUrl = (u: string | null | undefined) => (u && u.startsWith("/") ? `${appUrl()}${u}` : u ?? "");
export const sitePayUrl = (siteId: string) => `${appUrl()}/pagar/s/${siteId}`;

// Link avulso criado pela IA ou pelo secretário (valor, descrição e recorrência)
export async function createCustomLink(d: { name: string; description?: string; value: number; cycle?: "" | "MONTHLY" | "YEARLY" }) {
  if (!(d.value > 0)) throw new Error("Informe um valor maior que zero.");
  const l = await prisma.checkoutLink.create({ data: { organizationId: currentOrgId(), name: d.name.slice(0, 120), description: (d.description ?? "").slice(0, 500), value: Math.round(d.value * 100) / 100, cycle: d.cycle ?? "" } });
  return { id: l.id, url: `${appUrl()}/pagar/l/${l.id}` };
}

type Bump = { id: string; name: string; description: string; price: number; image: string; separate: boolean };
type Item = { orgId: string; orgName: string; hasLogo: boolean; name: string; description: string; value: number; cycle: string; image?: string; bump?: Bump | null; bumps?: (Bump & { billing?: string })[]; setup?: number; soldOut?: boolean };
export async function resolveCheckout(kind: string, id: string, opts?: { hideSite?: boolean }): Promise<Item | null> {
  return withSystem(async () => {
    if (kind === "p") {
      const p = await prisma.product.findUnique({ where: { id } });
      if (!p || !p.active || !(p.price > 0) || p.meetingOnly) return null;
      const o = await prisma.organization.findUnique({ where: { id: p.organizationId }, select: { name: true, logo: true } });
      // Até 3 order bumps; "?de=site" (cliente que já comprou o site) esconde o bump de site
      const ids = [p.bumpProductId, (p as unknown as { bump2ProductId?: string }).bump2ProductId ?? "", (p as unknown as { bump3ProductId?: string }).bump3ProductId ?? ""].filter(Boolean);
      const found = (ids.length ? await prisma.product.findMany({ where: { id: { in: ids }, active: true, price: { gt: 0 }, meetingOnly: false } }) : []).filter((x) => !(x.trackStock && x.stock <= 0));
      const bumps = ids.map((bid) => found.find((x) => x.id === bid)).filter((b): b is NonNullable<typeof b> => Boolean(b) && !(opts?.hideSite && b!.unlockKey.startsWith("site_order")))
        .map((b) => ({ id: b.id, name: b.name, description: b.description, price: b.price, image: b.imageUrl, separate: p.billing === "monthly" || b.billing === "monthly", billing: b.billing }));
      const bump = bumps[0] ?? null;
      return { orgId: p.organizationId, orgName: o?.name ?? "", hasLogo: Boolean(o?.logo), name: p.name, description: p.description ?? "", value: p.price, cycle: p.billing === "monthly" ? "MONTHLY" : "", image: p.imageUrl ?? "", bump, bumps, soldOut: p.trackStock && p.stock <= 0 };
    }
    if (kind === "s") {
      const s = await prisma.siteClient.findUnique({ where: { id } });
      if (!s) return null;
      const o = await prisma.organization.findUnique({ where: { id: s.organizationId }, select: { name: true, logo: true } });
      const { siteSetup } = await import("./sites");
      const setup = siteSetup(s);
      return { orgId: s.organizationId, orgName: o?.name ?? "", hasLogo: Boolean(o?.logo), name: `Site ${s.name}`, description: setup ? `Criação do site profissional (pagamento único) + hospedagem mensal de ${(s.price || 39.9).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} a partir do mês que vem` : "Site profissional + hospedagem", value: s.price || 39.9, cycle: "MONTHLY", setup };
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
export async function payCheckout(kind: string, id: string, d: { name: string; document: string; email: string; phone: string; method: PayMethod; ref?: string; bump?: boolean; bumps?: string[]; org?: string }): Promise<{ invoiceUrl: string; orderId?: string }> {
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
    // Produto da Vitrine: pedido do funil (order bump, parabéns, acesso, upsell/downsell) → página do pedido
    if (kind === "p") {
      const { buyProduct } = await import("./funnel");
      const o = await buyProduct({ productId: id, buyer: { name: d.name, document, email: d.email, phone: d.phone }, method: d.method, ref: d.ref, bump: d.bump, bumps: d.bumps, buyerOrgId: (d.org ?? "").replace(/[^\w-]/g, "").slice(0, 40) });
      return { invoiceUrl: o.invoiceUrl, orderId: o.id };
    }
    const customer = await findOrCreateCustomer({ name: d.name, cpfCnpj: document, email: d.email, mobilePhone: d.phone.replace(/\D/g, "") });
    const extRef = ref;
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
