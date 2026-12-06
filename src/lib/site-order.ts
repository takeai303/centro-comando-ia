// Venda de site pelo WhatsApp: a IA coleta os dados (empresa, ramo, contatos, logo), gera a cobrança no Asaas
// e, quando o pagamento é confirmado, o site é criado sozinho e o link vai para o cliente já no ar.
import { prisma, logActivity } from "./db";
import { currentOrgId } from "./context";
import { createSiteManual, createSiteSubscription, siteUrl } from "./sites";
import { generateSiteContent, nicheOf } from "./site-ai";
import { NICHES } from "./site-niches";
import { sendText } from "./whatsapp";
import { addMessage } from "./crm";
import { refundPayment, cancelSubscription, listPayments } from "./asaas";
import { getConfig } from "./settings";
import { GUARANTEE_DAYS, refundInfo } from "./billing";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type SiteOrderInput = {
  company: string; segment: string; city?: string; address?: string; whatsapp?: string; email: string; document: string;
  instagram?: string; details?: string; contactName?: string; format?: string; useLastImage?: boolean;
};

// Última imagem que o cliente mandou no WhatsApp (até 6 h) — usada como logo
async function lastInboundImage(phone: string) {
  return prisma.storedImage.findFirst({ where: { organizationId: currentOrgId(), prompt: `wa-in:${phone}`, createdAt: { gt: new Date(Date.now() - 6 * 3600_000) } }, orderBy: { createdAt: "desc" }, select: { id: true } });
}

function pickNiche(segment: string) {
  const s = segment.toLowerCase();
  const hit = NICHES.find((n) => s.includes(n.label.toLowerCase().split(/[ /]/)[0]) || n.id === s);
  return hit?.id ?? "";
}

export async function createSiteOrder(d: SiteOrderInput, contact: { id: string; phone: string; name: string }) {
  const doc = d.document.replace(/\D/g, "");
  if (doc.length !== 11 && doc.length !== 14) throw new Error("CPF (11 dígitos) ou CNPJ (14 dígitos) inválido.");
  if (!/^\S+@\S+\.\S+$/.test(d.email)) throw new Error("E-mail inválido.");
  // Já existe um pedido aberto deste contato: reaproveita (não duplica cobrança)
  const open = await prisma.siteClient.findFirst({ where: { organizationId: currentOrgId(), status: "order", content: { path: ["orderPhone"], equals: contact.phone } } });
  if (open) return createSiteSubscription(open.id, { document: doc, email: d.email });
  const wa = (d.whatsapp || contact.phone).replace(/\D/g, "");
  const site = await createSiteManual({
    name: d.company, niche: pickNiche(d.segment), category: d.segment, format: d.format, phone: wa, email: d.email, address: d.address, city: d.city,
    instagram: d.instagram, info: d.details, contactName: d.contactName || contact.name, useAi: false,
  });
  const img = d.useLastImage !== false ? await lastInboundImage(contact.phone) : null;
  await prisma.siteClient.update({
    where: { id: site.id },
    data: {
      status: "order", ...(img ? { logoUrl: `/api/public/site-image/${img.id}` } : {}),
      content: { ...(site.content as object), orderPhone: contact.phone, orderContactId: contact.id, orderInfo: d.details ?? "" },
    },
  });
  await logActivity("sites", `🛒 Pedido de site pelo WhatsApp: ${d.company} (${d.segment}) – aguardando pagamento`);
  return createSiteSubscription(site.id, { document: doc, email: d.email });
}

const withTimeout = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);

// Chamado pelo webhook do Asaas quando o pedido é pago: gera o site com IA e entrega o link
export async function deliverSiteOrder(siteId: string, payment?: { id: string; billingType: string; value: number }) {
  const site = await prisma.siteClient.findUnique({ where: { id: siteId } });
  if (!site || site.status !== "order") return null;
  const old = (site.content ?? {}) as any;
  const gen = await withTimeout(generateSiteContent({ niche: nicheOf(site.niche, site.category), name: site.name, city: site.city, info: old.orderInfo, format: site.format }), 15000).catch(() => null);
  const content = gen?.ai ? { ...gen.content, contactName: old.contactName ?? "", offer: { ...gen.content.offer, checkoutUrl: old.offer?.checkoutUrl ?? "" } } : old;
  const paid = { paidAt: new Date().toISOString(), paymentId: payment?.id ?? "", paymentMethod: payment?.billingType ?? "", paymentValue: payment?.value ?? site.price };
  await prisma.siteClient.update({
    where: { id: site.id },
    data: {
      status: "active",
      content: { ...content, orderPhone: old.orderPhone, orderContactId: old.orderContactId, orderInfo: old.orderInfo, ...paid },
      ...(gen?.ai ? { description: gen.content.about, services: gen.content.services.map((x) => x.name), color: gen.content.palette.primary } : {}),
    },
  });
  const url = siteUrl(site.slug);
  const text = `🎉 Pagamento confirmado! O site da ${site.name} já está no ar:\n${url}\n\nEle já tem botão de WhatsApp, mapa e funciona no celular. Quer mudar algum texto, foto, serviço ou cor? É só me pedir aqui que eu ajusto.\n\n🛡️ Garantia de ${GUARANTEE_DAYS} dias: se não gostar, é só pedir o estorno por aqui dentro de ${GUARANTEE_DAYS} dias.`;
  const to = String(old.orderPhone || site.whatsapp);
  if (to) {
    await sendText(to, text).catch(() => {});
    if (old.orderContactId) await addMessage(old.orderContactId, { direction: "out", author: "ai", text, type: "text" }).catch(() => {});
  }
  if (site.email) {
    const { sendEmail } = await import("./email");
    const cfg = await getConfig();
    const send = cfg.BREVO_API_KEY && cfg.BREVO_SENDER_EMAIL
      ? import("./brevo").then((m) => m.sendBrevo({ to: [{ email: site.email }], subject: `Seu site está no ar – ${site.name}`, htmlContent: text.replace(/\n/g, "<br>") }))
      : sendEmail({ to: site.email, subject: `Seu site está no ar – ${site.name}`, text });
    await send.catch(() => {});
  }
  await logActivity("sites", `✅ Site pago gerado e entregue: ${site.name} – ${url}`);
  return url;
}

// Garantia de 7 dias do site: estorna o pagamento, cancela a assinatura e tira o site do ar
export async function refundSiteGuarantee(siteId: string) {
  const site = await prisma.siteClient.findUnique({ where: { id: siteId } });
  if (!site) throw new Error("Site não encontrado.");
  const c = (site.content ?? {}) as any;
  if (!c.paidAt) throw new Error("Não encontramos o pagamento deste site.");
  if (c.refundStatus) throw new Error("O estorno já foi solicitado.");
  if (Date.now() - new Date(c.paidAt).getTime() > GUARANTEE_DAYS * 86400_000) throw new Error(`O prazo da garantia de ${GUARANTEE_DAYS} dias já terminou.`);
  let paymentId = c.paymentId as string;
  let method = c.paymentMethod as string;
  if (!paymentId && site.asaasSubscriptionId) {
    const pays = ((await listPayments({ subscription: site.asaasSubscriptionId } as any).catch(() => ({ data: [] }))) as any).data ?? [];
    const p = pays.find((x: any) => ["RECEIVED", "CONFIRMED"].includes(x.status));
    paymentId = p?.id ?? ""; method = p?.billingType ?? method;
  }
  let ok = Boolean(paymentId);
  if (paymentId) await refundPayment(paymentId, `Garantia de ${GUARANTEE_DAYS} dias – site ${site.name}`).catch(() => { ok = false; });
  if (site.asaasSubscriptionId) await cancelSubscription(site.asaasSubscriptionId).catch(() => {});
  await prisma.siteClient.update({ where: { id: site.id }, data: { status: "overdue", content: { ...c, refundStatus: ok ? "refunded" : "requested", refundAt: new Date().toISOString() } } });
  const { alert } = await import("./crm");
  await alert(ok ? `↩️ Estorno automático do site ${site.name} (garantia ${GUARANTEE_DAYS} dias)` : `⚠️ Estorno PENDENTE do site ${site.name}: faça no Asaas → Cobranças → Estornar (autorize no app).`, "geral").catch(() => {});
  return { ok, info: refundInfo(method) };
}
