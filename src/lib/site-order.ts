// Venda de site pelo WhatsApp: a IA coleta os dados (empresa, ramo, contatos, logo), gera a cobrança no Asaas
// e, quando o pagamento é confirmado, o site é criado sozinho e o link vai para o cliente já no ar.
import { prisma, logActivity } from "./db";
import { currentOrgId } from "./context";
import { createSiteManual, siteUrl } from "./sites";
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
  instagram?: string; details?: string; contactName?: string; format?: string; useLastImage?: boolean; method?: string;
};

// Última imagem que o cliente mandou no WhatsApp (até 6 h) — usada como logo
async function lastInboundImage(phone: string) {
  return prisma.storedImage.findFirst({ where: { organizationId: currentOrgId(), prompt: `wa-in:${phone}`, mimeType: { startsWith: "image/" }, createdAt: { gt: new Date(Date.now() - 6 * 3600_000) } }, orderBy: { createdAt: "desc" }, select: { id: true } });
}

function pickNiche(segment: string) {
  const s = segment.toLowerCase();
  const hit = NICHES.find((n) => s.includes(n.label.toLowerCase().split(/[ /]/)[0]) || n.id === s);
  return hit?.id ?? "";
}

const withTimeout = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);

// Atendimento receptivo: com 3 respostas (empresa, segmento, o que vende) já monta a prévia com IA.
// Fica como "preview": o cliente vê por 1 minuto, paga pelo ativar_site e depois manda logo, fotos e vídeo.
export async function createSitePreviewForContact(d: { company: string; segment: string; offer?: string; format?: string }, contact: { id: string; phone: string; name: string }) {
  // Só reaproveita a prévia se for da MESMA empresa (o mesmo contato pode pedir sites de empresas diferentes)
  const norm = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const mine = await prisma.siteClient.findMany({ where: { organizationId: currentOrgId(), OR: [{ whatsapp: contact.phone }, { content: { path: ["orderPhone"], equals: contact.phone } }] }, orderBy: { updatedAt: "desc" }, take: 20 });
  const existing = mine.find((x) => norm(x.name) === norm(d.company));
  if (existing) { await prisma.siteClient.update({ where: { id: existing.id }, data: { updatedAt: new Date() } }); return { previa: siteUrl(existing.slug), id: existing.id, ja_existia: true }; }
  const site = await createSiteManual({
    name: d.company, niche: pickNiche(d.segment), category: d.segment, format: d.format || "site", phone: contact.phone, info: d.offer, contactName: contact.name, useAi: false,
  });
  const gen = await withTimeout(generateSiteContent({ niche: nicheOf(site.niche, site.category), name: site.name, city: site.city, info: d.offer ?? "", format: site.format }), 15000).catch(() => null);
  await prisma.siteClient.update({
    where: { id: site.id },
    data: {
      status: "preview",
      ...(gen?.ai ? { description: gen.content.about, services: gen.content.services.map((x) => x.name), color: gen.content.palette.primary } : {}),
      content: { ...(gen?.ai ? { ...gen.content, contactName: contact.name } : (site.content as object)), orderPhone: contact.phone, orderContactId: contact.id, orderInfo: d.offer ?? "" },
    },
  });
  await logActivity("sites", `👀 Prévia de site criada no atendimento: ${d.company} (${d.segment})`);
  return { previa: siteUrl(site.slug), id: site.id, ja_existia: false };
}

// Imagens que o cliente mandou no WhatsApp nas últimas 6 h (da mais antiga para a mais nova)
async function inboundImages(phone: string, take = 7) {
  const list = await prisma.storedImage.findMany({ where: { organizationId: currentOrgId(), prompt: `wa-in:${phone}`, mimeType: { startsWith: "image/" }, createdAt: { gt: new Date(Date.now() - 6 * 3600_000) } }, orderBy: { createdAt: "desc" }, select: { id: true }, take });
  return list.reverse();
}
// Último vídeo curto (até 16 MB) que o cliente mandou no WhatsApp
async function inboundVideo(phone: string) {
  return prisma.storedImage.findFirst({ where: { organizationId: currentOrgId(), prompt: `wa-in:${phone}`, mimeType: { startsWith: "video/" }, createdAt: { gt: new Date(Date.now() - 24 * 3600_000) } }, orderBy: { createdAt: "desc" }, select: { id: true } });
}
// Marca as mídias usadas como do site (só assim ficam públicas em /api/public/site-image)
async function publishMedia(siteId: string, ids: string[]) {
  if (ids.length) await prisma.storedImage.updateMany({ where: { id: { in: ids }, organizationId: currentOrgId() }, data: { prompt: `site:${siteId}` } });
}

export async function createSiteOrder(d: SiteOrderInput, contact: { id: string; phone: string; name: string }) {
  const doc = d.document.replace(/\D/g, "");
  if (doc.length !== 11 && doc.length !== 14) throw new Error("CPF (11 dígitos) ou CNPJ (14 dígitos) inválido.");
  if (!/^\S+@\S+\.\S+$/.test(d.email)) throw new Error("E-mail inválido.");
  // Já existe um pedido aberto deste contato: reaproveita (não duplica cobrança)
  const open = await prisma.siteClient.findFirst({ where: { organizationId: currentOrgId(), status: "order", content: { path: ["orderPhone"], equals: contact.phone } } });
  if (open) return { invoiceUrl: null as string | null, site: await prisma.siteClient.update({ where: { id: open.id }, data: { document: doc, email: d.email } }) };
  const wa = (d.whatsapp || contact.phone).replace(/\D/g, "");
  const site = await createSiteManual({
    name: d.company, niche: pickNiche(d.segment), category: d.segment, format: d.format, phone: wa, email: d.email, address: d.address, city: d.city,
    instagram: d.instagram, info: d.details, contactName: d.contactName || contact.name, useAi: false,
  });
  const img = d.useLastImage !== false ? await lastInboundImage(contact.phone) : null;
  if (img) await publishMedia(site.id, [img.id]);
  // Já monta o site com IA para o cliente ver a prévia (1 minuto) antes de pagar; depois do pagamento ele só entra no ar
  const gen = await withTimeout(generateSiteContent({ niche: nicheOf(site.niche, site.category), name: site.name, city: site.city, info: d.details ?? "", format: site.format }), 15000).catch(() => null);
  const base = gen?.ai ? { ...gen.content, contactName: (site.content as any)?.contactName ?? "" } : (site.content as object);
  await prisma.siteClient.update({
    where: { id: site.id },
    data: {
      status: "order", ...(img ? { logoUrl: `/api/public/site-image/${img.id}` } : {}),
      ...(gen?.ai ? { description: gen.content.about, services: gen.content.services.map((x) => x.name), color: gen.content.palette.primary } : {}),
      content: { ...base, orderPhone: contact.phone, orderContactId: contact.id, orderInfo: d.details ?? "", ...(gen?.ai ? { orderPreviewAi: true } : {}) },
    },
  });
  await logActivity("sites", `🛒 Pedido de site pelo WhatsApp: ${d.company} (${d.segment}) – aguardando pagamento`);
  // O cliente paga no checkout próprio (Pix Automático ou cartão); a assinatura nasce lá
  return { invoiceUrl: null as string | null, site: await prisma.siteClient.update({ where: { id: site.id }, data: { document: doc, email: d.email } }) };
}


// Chamado pelo webhook do Asaas quando o pedido é pago: gera o site com IA e entrega o link
export async function deliverSiteOrder(siteId: string, payment?: { id: string; billingType: string; value: number }) {
  const site = await prisma.siteClient.findUnique({ where: { id: siteId } });
  if (!site || site.status !== "order") return null;
  const old = (site.content ?? {}) as any;
  // A prévia já foi gerada com IA no pedido: entra no ar exatamente o que o cliente viu
  const gen = old.orderPreviewAi ? null : await withTimeout(generateSiteContent({ niche: nicheOf(site.niche, site.category), name: site.name, city: site.city, info: old.orderInfo, format: site.format }), 15000).catch(() => null);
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
  const text = `🎉 Pagamento confirmado! O site da ${site.name} já está no ar:\n${url}\n\nEle já tem botão de WhatsApp, mapa e funciona no celular. Quer mudar algum texto, foto, serviço ou cor? É só me pedir aqui (seu plano inclui até 3 alterações por mês e suporte direto aqui pelo WhatsApp).\n\n🛡️ Garantia de ${GUARANTEE_DAYS} dias: se não gostar, é só pedir o estorno por aqui dentro de ${GUARANTEE_DAYS} dias.`;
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

// ===================== Site da prévia (disparo) pago → coleta os dados completos e entrega pronto =====================
const monthKey = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
export const SITE_EDITS_PER_MONTH = 3;

// Webhook: a prévia enviada no disparo foi paga → pede as informações completas para finalizar o site
export async function onPreviewSitePaid(siteId: string, payment?: { id: string; billingType: string; value: number }) {
  const site = await prisma.siteClient.findUnique({ where: { id: siteId } });
  if (!site) return;
  const c = (site.content ?? {}) as any;
  const first = !c.paidAt;
  await prisma.siteClient.update({
    where: { id: site.id },
    data: { status: "active", content: { ...c, ...(first ? { paidAt: new Date().toISOString(), paymentId: payment?.id ?? "", paymentMethod: payment?.billingType ?? "", paymentValue: payment?.value ?? site.price, awaitingInfo: true } : {}) } },
  });
  if (!first) return;
  const to = String(c.orderPhone || site.whatsapp);
  const text = `🎉 Pagamento confirmado! Obrigado pela confiança.\n\n🧾 A nota fiscal é emitida automaticamente e eu te envio aqui e no seu e-mail.\n\nAgora vou deixar o site da ${site.name} completo, com a cara da sua empresa. Me envie aqui, por favor:\n1. A logo da empresa (pode ser foto ou arquivo)\n2. Nome exato da empresa e um pouco sobre ela (história, diferenciais)\n3. Endereço completo e telefone/WhatsApp de contato\n4. Horários de funcionamento\n5. O que vocês oferecem: cardápio, serviços ou produtos (com preços, se quiser mostrar)\n6. Instagram\n\n📸 Fotos são opcionais: o site já vai com fotos profissionais do seu segmento. Se quiser, mande fotos do seu ambiente ou dos seus produtos (até 5 MB cada) e eu coloco no lugar.\n🎬 Vídeo também é opcional: até 16 MB aqui mesmo, ou o link do YouTube.\n\nAssim que você me mandar, o site fica pronto e eu te envio o link no ar. 🚀`;
  if (to) {
    await sendText(to, text).catch(() => {});
    const contact = await prisma.contact.findFirst({ where: { organizationId: currentOrgId(), phone: to } });
    if (contact) await addMessage(contact.id, { direction: "out", author: "ai", text, type: "text" }).catch(() => {});
  }
  await logActivity("sites", `💰 Prévia paga: ${site.name} – aguardando as informações completas do cliente`);
}

// IA: recebeu as informações completas → atualiza dados, gera o conteúdo com IA, usa a logo enviada e entrega no ar
export async function finalizeSite(siteId: string, d: { name?: string; hours?: string; address?: string; city?: string; services?: string; instagram?: string; extra?: string; useLastImage?: boolean; videoUrl?: string; usePhotos?: boolean }, contactPhone: string) {
  const site = await prisma.siteClient.findUniqueOrThrow({ where: { id: siteId } });
  const old = (site.content ?? {}) as any;
  const name = d.name?.trim() || site.name;
  const info = [d.services && `Serviços/produtos: ${d.services}`, d.hours && `Horários: ${d.hours}`, d.address && `Endereço: ${d.address}`, d.extra].filter(Boolean).join("\n");
  const gen = await withTimeout(generateSiteContent({ niche: nicheOf(site.niche, site.category), name, city: d.city || site.city, info, format: site.format }), 15000).catch(() => null);
  // Primeira imagem enviada = logo; as demais = fotos do site
  const imgs = await inboundImages(contactPhone);
  const img = d.useLastImage !== false ? (imgs[0] ?? null) : null;
  const photos = d.usePhotos !== false ? imgs.slice(img ? 1 : 0).map((x) => `/api/public/site-image/${x.id}`) : [];
  const videoUrl = /youtu\.?be/i.test(d.videoUrl ?? "") ? String(d.videoUrl).trim() : old.videoUrl ?? "";
  const vid = await inboundVideo(contactPhone);
  const videoFile = vid ? `/api/public/site-image/${vid.id}` : old.videoFile ?? "";
  await publishMedia(site.id, [...imgs.map((x) => x.id), ...(vid ? [vid.id] : [])]);
  const content = { ...(gen?.ai ? gen.content : old), contactName: old.contactName ?? "", hours: d.hours ?? old.hours ?? "", paidAt: old.paidAt, paymentId: old.paymentId, paymentMethod: old.paymentMethod, paymentValue: old.paymentValue, orderPhone: old.orderPhone, awaitingInfo: false, edits: old.edits, videoUrl, videoFile };
  await prisma.siteClient.update({
    where: { id: site.id },
    data: {
      name, content, status: "active",
      ...(d.address ? { address: d.address } : {}), ...(d.city ? { city: d.city } : {}), ...(d.instagram ? { instagram: d.instagram.replace(/^@/, "") } : {}),
      ...(img ? { logoUrl: `/api/public/site-image/${img.id}` } : {}),
      ...(photos.length ? { images: photos } : {}),
      ...(gen?.ai ? { description: gen.content.about, services: gen.content.services.map((x) => x.name), color: gen.content.palette.primary } : {}),
    },
  });
  await logActivity("sites", `✅ Site finalizado com os dados do cliente e entregue: ${name}`);
  return { link: siteUrl(site.slug), alteracoes_por_mes: SITE_EDITS_PER_MONTH };
}

// Alterações do cliente pelo WhatsApp: até 2 por mês
export async function editSiteLimited(siteId: string, instruction: string) {
  const site = await prisma.siteClient.findUniqueOrThrow({ where: { id: siteId } });
  const c = (site.content ?? {}) as any;
  const m = monthKey();
  const used = c.edits?.month === m ? Number(c.edits.count) || 0 : 0;
  if (used >= SITE_EDITS_PER_MONTH) return { sucesso: false, erro: `O plano inclui ${SITE_EDITS_PER_MONTH} alterações por mês e elas já foram usadas. A próxima alteração fica disponível no início do mês que vem.` };
  const { aiEditSite } = await import("./site-ai");
  await aiEditSite(siteId, instruction);
  const fresh = await prisma.siteClient.findUniqueOrThrow({ where: { id: siteId } });
  await prisma.siteClient.update({ where: { id: siteId }, data: { content: { ...((fresh.content ?? {}) as object), edits: { month: m, count: used + 1 } } } });
  return { sucesso: true, link: siteUrl(site.slug), alteracoes_restantes_no_mes: SITE_EDITS_PER_MONTH - used - 1 };
}
