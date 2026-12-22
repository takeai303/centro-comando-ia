// Funil de vendas automático
// 1) Produto da Vitrine comprado pelo checkout → parabéns no WhatsApp e no e-mail com o link de acesso,
//    e, se o produto tiver "oferta seguinte", envia essa oferta alguns dias depois (upsell).
// 2) Clientes do painel (Matriz) → depois da garantia, ofertas de upgrade para o próximo plano.
import crypto from "node:crypto";
import { prisma, logActivity } from "./db";
import { withOrg, withSystem, currentOrgId } from "./context";
import { getConfig, appUrl } from "./settings";
import { sendText } from "./whatsapp";
import { productPayUrl, type PayMethod } from "./checkout";
import { findOrCreateCustomer, createCharge, createSubscription, subscriptionPayments, nfAutoOn } from "./asaas";
import { MASTER_ORG_ID } from "./auth";
import { notifyOrg } from "./billing";
import { CHECKOUT_LINKS, PLANS, PLAN_BY_ID, MODULES, planRank, isPlanTier, type PlanTier } from "./modules";

const brPhone = (p: string) => { const d = String(p ?? "").replace(/\D/g, ""); return d.length >= 10 && d.length <= 11 ? `55${d}` : d; };
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const first = (n: string) => String(n ?? "").trim().split(/\s+/)[0] || "";
const spHour = () => Number(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }));

// E-mail pela conta da própria empresa (Brevo ou Gmail/Outlook conectado). Silencioso se nada estiver configurado.
export async function sendOrgEmail(to: string, name: string, subject: string, text: string) {
  if (!/^\S+@\S+\.\S+$/.test(to)) return false;
  const cfg = await getConfig();
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#0b2342;max-width:600px;margin:0 auto;padding:24px">${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>").replace(/(https?:\/\/\S+)/g, '<a href="$1">$1</a>')}</div>`;
  try {
    if (cfg.BREVO_API_KEY && cfg.BREVO_SENDER_EMAIL) { const { sendBrevo } = await import("./brevo"); await sendBrevo({ to: [{ email: to, name: name || undefined }], subject, htmlContent: html }); }
    else { const { sendEmail } = await import("./email"); await sendEmail({ to, subject, html, text }); }
    return true;
  } catch { return false; }
}

export async function sendWa(phone: string, text: string) {
  const to = brPhone(phone);
  if (to.length < 12) return false;
  try { await sendText(to, text); return true; } catch { return false; }
}

// ---------- Produtos da Vitrine ----------

export const productOrderRef = (ref: string) => ref.match(/PROD_([a-z0-9]{10,40})/i)?.[1] ?? "";

type Buyer = { name: string; document: string; email: string; phone: string };
type BuyInput = { productId: string; buyer: Buyer; method: PayMethod; ref?: string; bump?: boolean; bumps?: string[]; buyerOrgId?: string; kind?: "main" | "bump" | "upsell" | "downsell"; parentOrderId?: string };
const round2 = (v: number) => Math.round(v * 100) / 100;

// Compra de produto da Vitrine (no contexto da empresa dona do produto): cria o pedido do funil e a cobrança Pix/cartão.
// Order bump marcado no checkout entra na mesma cobrança; se um dos dois for mensal, vira um pedido separado.
export async function buyProduct(d: BuyInput): Promise<{ id: string; invoiceUrl: string; extra: { id: string; invoiceUrl: string }[] }> {
  const p = await prisma.product.findFirst({ where: { id: d.productId, active: true } });
  if (!p) throw new Error("Produto não encontrado ou inativo.");
  if (!(p.price > 0) || p.meetingOnly) throw new Error("Este produto é sob consulta: fale com a gente pelo WhatsApp para marcarmos uma conversa.");
  if (p.trackStock && p.stock <= 0) throw new Error("Produto esgotado no momento. Fale com a gente pelo WhatsApp para saber quando chega.");
  // Order bumps escolhidos no checkout (até 3). O 1º avulso entra na mesma cobrança; os demais viram pedidos separados.
  const allowed = [p.bumpProductId, (p as unknown as { bump2ProductId?: string }).bump2ProductId ?? "", (p as unknown as { bump3ProductId?: string }).bump3ProductId ?? ""].filter(Boolean);
  const wanted = (d.bumps?.length ? d.bumps.filter((x) => allowed.includes(x)) : d.bump && p.bumpProductId ? [p.bumpProductId] : []).slice(0, 3);
  const bumpList = wanted.length ? (await prisma.product.findMany({ where: { id: { in: wanted }, active: true, price: { gt: 0 }, meetingOnly: false } })).filter((x) => !(x.trackStock && x.stock <= 0)).sort((a, b) => wanted.indexOf(a.id) - wanted.indexOf(b.id)) : [];
  const cycle = p.billing === "monthly" ? "MONTHLY" : "";
  const bumpP = bumpList.find((x) => !cycle && x.billing !== "monthly") ?? bumpList[0] ?? null;
  const joinBump = Boolean(bumpP && !cycle && bumpP.billing !== "monthly");
  const value = round2(p.price + (joinBump ? bumpP!.price : 0));
  const b = d.buyer;
  const order = await prisma.productOrder.create({ data: {
    organizationId: currentOrgId(), productId: p.id, name: b.name.trim(), email: b.email.trim().toLowerCase(), phone: b.phone.replace(/\D/g, ""), document: b.document.replace(/\D/g, ""),
    method: d.method, value, kind: d.kind ?? "main", parentOrderId: d.parentOrderId ?? "", buyerOrgId: d.buyerOrgId ?? "", bumpProductId: joinBump ? bumpP!.id : "",
  } });
  const customer = await findOrCreateCustomer({ name: b.name, cpfCnpj: b.document.replace(/\D/g, ""), email: b.email, mobilePhone: b.phone.replace(/\D/g, "") });
  const src = d.ref ? `src=${d.ref.replace(/[^\w-]/g, "").slice(0, 20)}` : "";
  const extRef = [`PROD_${order.id}`, src].filter(Boolean).join(";");
  const description = joinBump ? `${p.name} + ${bumpP!.name}` : p.name;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  let invoiceUrl = "";
  if (cycle) {
    const sub = await createSubscription({ customerId: customer.id, billingType: d.method, value, nextDueDate: today, cycle, description, externalReference: extRef });
    for (let i = 0; i < 4 && !invoiceUrl; i++) {
      const pays = await subscriptionPayments(sub.id).catch(() => []);
      invoiceUrl = pays[0]?.invoiceUrl ?? "";
      if (!invoiceUrl) await new Promise((res) => setTimeout(res, 900));
    }
  } else {
    const r = await createCharge({ customerId: customer.id, billingType: d.method, value, dueDate: today, description, externalReference: extRef });
    invoiceUrl = r.payment.invoiceUrl ?? "";
  }
  await prisma.productOrder.update({ where: { id: order.id }, data: { invoiceUrl } });
  // Quem chegou no checkout já fica salvo no CRM (etiqueta "Checkout abandonado") para recuperação e disparos;
  // quando pagar, a etiqueta muda para "Cliente".
  if ((d.kind ?? "main") === "main") await checkoutToCrm({ name: b.name, phone: b.phone, email: b.email, product: p.name, value }).catch(() => {});
  const extra: { id: string; invoiceUrl: string }[] = [];
  for (const bp of bumpList) {
    if (joinBump && bp.id === bumpP!.id) continue;
    const x = await buyProduct({ ...d, productId: bp.id, bump: false, bumps: [], kind: "bump", parentOrderId: order.id });
    extra.push({ id: x.id, invoiceUrl: x.invoiceUrl });
  }
  return { id: order.id, invoiceUrl, extra };
}

// Compatível com quem já chamava (pedido sem cobrança)
export async function createProductOrder(organizationId: string, d: { productId: string; name: string; email: string; phone: string; method: string; value: number }) {
  return prisma.productOrder.create({ data: { organizationId, productId: d.productId, name: d.name.trim(), email: d.email.trim().toLowerCase(), phone: d.phone.replace(/\D/g, ""), method: d.method, value: d.value } });
}

// Libera o que a compra dá direito: prompts premium no painel do comprador e pedido de site (coleta de dados pela IA)
export async function deliverUnlocks(o: { id: string; email: string; phone: string; name: string; buyerOrgId: string }, products: { unlockKey: string; name: string }[], subscriptionId?: string) {
  const notes: string[] = [];
  const keys = [...new Set(products.map((p) => p.unlockKey).filter(Boolean))];
  // Mentoria Black Arkan: agendamento pela equipe e, na Lancha, os 12 meses do painel
  const mentoria = keys.includes("mentoria_lancha") ? "Lancha (imersão completa)" : keys.includes("mentoria") ? "Online" : "";
  const painel = keys.includes("mentoria_lancha") || keys.includes("painel_3m");
  if (mentoria) notes.push("📅 Em breve a nossa equipe te chama aqui no WhatsApp para agendar o dia e o horário da sua mentoria.");
  const meses = keys.includes("mentoria_lancha") ? 12 : 3;
  if (painel) notes.push(`🚀 Vamos liberar o seu acesso ao painel Scala AI (${meses} meses) e te mandar o login por aqui.`);
  if (mentoria || painel) {
    const { alert } = await import("./crm");
    await alert(`Venda aprovada ${[mentoria && `Black Arkan ${mentoria}`, painel && `painel Scala AI ${meses} meses`].filter(Boolean).join(" + ")}: ${o.name} · ${o.phone} · ${o.email}. Agende a mentoria e/ou libere o painel.`, "pagamento").catch(() => {});
  }
  for (const key of keys) {
    if (key === "prompts_premium") {
      const orgId = o.buyerOrgId || (await withSystem(() => prisma.user.findFirst({ where: { email: o.email }, select: { organizationId: true } })))?.organizationId || "";
      if (orgId) {
        await withSystem(async () => {
          const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { unlocks: true } });
          const cur = Array.isArray(org?.unlocks) ? (org!.unlocks as string[]) : [];
          if (!cur.includes(key)) await prisma.organization.update({ where: { id: orgId }, data: { unlocks: [...cur, key] } });
        });
        notes.push("✅ Os Prompts de Vendas Premium já estão liberados no seu painel: Agentes de IA → “Usar modelo pronto”.");
      }
      const { PROMPT_RECEPTIVO, PROMPT_SDR, PROMPT_FOLLOWUP } = await import("./agent-templates");
      await sendOrgEmail(o.email, o.name, "Seus 3 Scripts de Vendas para WhatsApp (Receptivo, SDR e Follow-up)",
        `Olá${first(o.name) ? `, ${first(o.name)}` : ""}! Aqui estão os seus 3 scripts. Copie, troque os trechos entre colchetes pelos dados da sua empresa e cole no seu agente de IA.\n\n===== PROMPT DA IA RECEPTIVA =====\n\n${PROMPT_RECEPTIVO}\n\n===== PROMPT DA IA SDR =====\n\n${PROMPT_SDR}\n\n===== SCRIPT DE FOLLOW-UP =====\n\n${PROMPT_FOLLOWUP}`);
      notes.push("📧 Enviamos os 3 scripts completos (Receptivo, SDR e Follow-up) para o seu e-mail.");
    }
    if (key === "site_order" || key.startsWith("site_order_")) {
      const fmt = key === "site_order_bio" ? "bio" : key === "site_order_vendas" ? "vendas" : "site";
      const { createSiteManual } = await import("./sites");
      const { onPreviewSitePaid } = await import("./site-order");
      const phone = brPhone(o.phone);
      const site = await createSiteManual({ name: o.name ? `Empresa de ${first(o.name)}` : "Novo site", niche: "", category: "", phone, email: o.email, contactName: o.name, useAi: false, format: fmt });
      const c = (await prisma.siteClient.findUniqueOrThrow({ where: { id: site.id } })).content as Record<string, unknown>;
      await prisma.siteClient.update({ where: { id: site.id }, data: { ...(subscriptionId ? { asaasSubscriptionId: subscriptionId } : {}), content: { ...c, orderPhone: phone } } });
      await onPreviewSitePaid(site.id); // pede no WhatsApp: nome, horários, endereço, serviços, Instagram e logo
      notes.push("🌐 Agora vou te pedir aqui no WhatsApp as informações da sua empresa para deixar o site pronto.");
    }
  }
  return notes;
}

// Pagamento confirmado (webhook do Asaas, já no contexto da empresa)
export async function onProductOrderPaid(orderId: string, paymentId: string, subscriptionId?: string) {
  const claim = await prisma.productOrder.updateMany({ where: { id: orderId, status: "pending" }, data: { status: "paid", paidAt: new Date(), paymentId } });
  if (claim.count !== 1) return ""; // renovação de assinatura ou aviso repetido: o parabéns vai uma vez só
  const o = await prisma.productOrder.findUniqueOrThrow({ where: { id: orderId } });
  const p = await prisma.product.findUnique({ where: { id: o.productId } });
  if (!p) return "";
  const bump = o.bumpProductId ? await prisma.product.findUnique({ where: { id: o.bumpProductId } }) : null;
  const items = [p, ...(bump ? [bump] : [])];
  // Estoque automático: baixa 1 unidade de cada item pago (uma vez só por pedido)
  for (const it of items) if (it.trackStock) await (await import("./stock")).moveStock(it.id, -1, "venda", o.name, o.id).catch(() => {});
  await checkoutToCrm({ name: o.name, phone: o.phone, email: o.email, product: p.name, value: o.value }, true).catch(() => {});
  const cfg = await getConfig();
  const company = cfg.BUSINESS_NAME || "nossa equipe";
  const notes = await deliverUnlocks(o, items, subscriptionId).catch(() => [] as string[]);
  const access = items.filter((x) => x.accessUrl).map((x) => `👉 Acesso – ${x.name}: ${x.accessUrl}`);
  const text = `🎉 Parabéns${first(o.name) ? `, ${first(o.name)}` : ""}! Sua compra de *${items.map((x) => x.name).join(" + ")}* foi confirmada.\n\n`
    + (access.length ? `${access.join("\n")}\n\n` : "")
    + (notes.length ? `${notes.join("\n")}\n\n` : "")
    + (nfAutoOn(cfg) ? "🧾 A nota fiscal é emitida automaticamente e enviada aqui no WhatsApp e no seu e-mail.\n\n" : "")
    + `Obrigado pela confiança! Qualquer dúvida, é só responder esta mensagem.\n— ${company}`;
  const wa = await sendWa(o.phone, text);
  const em = await sendOrgEmail(o.email, o.name, `🎉 Parabéns! Sua compra de ${p.name} foi confirmada`, text.replace(/\*/g, ""));
  // Oferta seguinte (upsell) por WhatsApp/e-mail alguns dias depois — só no pedido principal
  if (p.upsellProductId && o.kind === "main") {
    const next = await prisma.product.findFirst({ where: { id: p.upsellProductId, active: true } });
    if (next) await prisma.productOrder.update({ where: { id: o.id }, data: { upsellAt: new Date(Date.now() + Math.max(0, p.upsellDays) * 86400_000) } });
  }
  return `🎉 Parabéns enviado para ${o.name || o.email} (${items.map((x) => x.name).join(" + ")})${wa ? " · WhatsApp" : ""}${em ? " · e-mail" : ""}`;
}

// ---------- Página do pedido (/pedido/[id]) : status, acesso e ofertas upsell → downsell ----------
type PubProduct = { id: string; name: string; description: string; price: number; billing: string; image: string };
const pub = (p: { id: string; name: string; description: string; price: number; billing: string; imageUrl: string }): PubProduct => ({ id: p.id, name: p.name, description: p.description, price: p.price, billing: p.billing, image: p.imageUrl });

export async function orderView(id: string) {
  return withSystem(async () => {
    const main0 = await prisma.productOrder.findUnique({ where: { id } });
    if (!main0) return null;
    const main = main0.parentOrderId ? (await prisma.productOrder.findUnique({ where: { id: main0.parentOrderId } })) ?? main0 : main0;
    const family = [main, ...(await prisma.productOrder.findMany({ where: { parentOrderId: main.id }, orderBy: { createdAt: "asc" } }))];
    const ids = [...new Set(family.flatMap((o) => [o.productId, o.bumpProductId]).filter(Boolean))];
    const prods = await prisma.product.findMany({ where: { id: { in: ids } } });
    const byId = Object.fromEntries(prods.map((p) => [p.id, p]));
    const org = await prisma.organization.findUnique({ where: { id: main.organizationId }, select: { name: true, logo: true } });
    const mp = byId[main.productId];
    const has = (pid: string) => family.some((o) => o.productId === pid || o.bumpProductId === pid);
    const offerOf = async (pid: string) => (pid && !has(pid) ? prisma.product.findFirst({ where: { id: pid, active: true, price: { gt: 0 }, meetingOnly: false } }) : null);
    const up = await offerOf(mp?.upsellProductId ?? "");
    const down = await offerOf(mp?.downsellProductId ?? "");
    return {
      orgName: org?.name ?? "", orgId: org?.logo ? main.organizationId : "", buyerName: first(main.name),
      items: family.map((o) => {
        const p = byId[o.productId]; const b = o.bumpProductId ? byId[o.bumpProductId] : null;
        return { id: o.id, kind: o.kind, name: [p?.name ?? "Produto", b?.name].filter(Boolean).join(" + "), value: o.value, billing: p?.billing ?? "single", status: o.status, invoiceUrl: o.status === "paid" ? "" : o.invoiceUrl,
          access: o.status === "paid" ? [p, b].filter((x) => x?.accessUrl).map((x) => ({ name: x!.name, url: x!.accessUrl })) : [] };
      }),
      mainPaid: main.status === "paid",
      thanksUrl: mp?.thanksUrl ?? "",
      offers: { upsell: up ? pub(up) : null, downsell: down ? pub(down) : null },
    };
  });
}

// Aceitou a oferta na página do pedido: gera a cobrança com os mesmos dados (1 clique)
export async function acceptOffer(orderId: string, productId: string) {
  const main0 = await withSystem(() => prisma.productOrder.findUnique({ where: { id: orderId } }));
  if (!main0) throw new Error("Pedido não encontrado.");
  const main = main0.parentOrderId ? (await withSystem(() => prisma.productOrder.findUnique({ where: { id: main0.parentOrderId } }))) ?? main0 : main0;
  return withOrg(main.organizationId, async () => {
    const mp = await prisma.product.findUnique({ where: { id: main.productId } });
    const kind = productId === mp?.upsellProductId ? "upsell" : productId === mp?.downsellProductId ? "downsell" : null;
    if (!kind) throw new Error("Oferta inválida para este pedido.");
    const dup = await prisma.productOrder.findFirst({ where: { parentOrderId: main.id, productId } });
    if (dup) return { id: dup.id, invoiceUrl: dup.status === "paid" ? "" : dup.invoiceUrl };
    if (!main.document) throw new Error("Pedido sem os dados do comprador. Use o link do produto.");
    const r = await buyProduct({ productId, buyer: { name: main.name, document: main.document, email: main.email, phone: main.phone }, method: main.method === "CREDIT_CARD" ? "CREDIT_CARD" : "PIX", buyerOrgId: main.buyerOrgId, kind, parentOrderId: main.id });
    return { id: r.id, invoiceUrl: r.invoiceUrl };
  });
}

async function sendProductUpsell(orderId: string) {
  const o = await prisma.productOrder.findUniqueOrThrow({ where: { id: orderId } });
  await prisma.productOrder.update({ where: { id: o.id }, data: { upsellSentAt: new Date() } });
  const p = await prisma.product.findUnique({ where: { id: o.productId } });
  const next = p?.upsellProductId ? await prisma.product.findFirst({ where: { id: p.upsellProductId, active: true } }) : null;
  if (!p || !next) return false;
  // Já comprou a oferta? não envia
  const bought = await prisma.productOrder.count({ where: { OR: [{ productId: next.id }, { bumpProductId: next.id }], status: "paid", AND: [{ OR: [{ email: o.email || "-" }, { phone: o.phone || "-" }] }] } });
  if (bought) return false;
  const link = productPayUrl(next);
  const text = `Oi${first(o.name) ? `, ${first(o.name)}` : ""}! Tudo certo com o *${p.name}*? 😊\n\nQuem comprou ele também está aproveitando o *${next.name}*${next.description ? `: ${next.description.slice(0, 220)}` : "."}\n\n${next.price > 0 ? `Valor: ${brl(next.price)}${next.billing === "monthly" ? "/mês" : ""} (Pix ou cartão)\n` : ""}${link ? `Garanta aqui: ${link}` : "Quer que eu te mande os detalhes?"}`;
  const wa = await sendWa(o.phone, text);
  const em = await sendOrgEmail(o.email, o.name, `${first(o.name) || "Olá"}, uma oferta especial para você: ${next.name}`, text.replace(/\*/g, ""));
  if (wa || em) await logActivity("vitrine", `Oferta seguinte (${next.name}) enviada para ${o.name || o.email}`);
  return wa || em;
}

// ---------- Upgrade de plano do painel (Matriz → clientes) ----------
// Ofertas: 8 dias após o 1º pagamento (fim da garantia), 25 dias e 60 dias. Clientes antigos (pagos há mais de 70 dias) ficam de fora.
const UPGRADE_STEPS = [8, 25, 60];

function upgradeText(orgName: string, contact: string, current: PlanTier, step: number) {
  const next = PLANS.find((p) => planRank(p.id) > planRank(current));
  if (!next) return null;
  const cur = PLAN_BY_ID[current];
  const extra = next.modules.filter((m) => !cur.modules.includes(m)).map((m) => MODULES.find((x) => x.id === m)?.label).filter(Boolean).slice(0, 5);
  const link = CHECKOUT_LINKS[next.id] || `${appUrl()}/assinatura?plano=${next.id}`;
  const intro = [
    `Oi${first(contact) ? `, ${first(contact)}` : ""}! Parabéns pelos primeiros dias com o Scala AI na ${orgName} 🚀`,
    `Oi${first(contact) ? `, ${first(contact)}` : ""}! Vi que a ${orgName} já está rodando no plano ${cur.name}.`,
    `Oi${first(contact) ? `, ${first(contact)}` : ""}! Passando para lembrar de uma condição para a ${orgName} crescer.`,
  ][step] ?? "";
  return { next, text: `${intro}\n\nNo plano *${next.name}* você ganha:\n• ${next.wa} WhatsApp${next.wa > 1 ? "s" : ""} conectado${next.wa > 1 ? "s" : ""}\n• ${next.agents ? `${next.agents} agentes de IA` : "agentes de IA ilimitados"}${extra.length ? `\n• ${extra.join("\n• ")}` : ""}\n\nO upgrade é na hora, pelo próprio painel (Pix Automático ou cartão), e você paga só a diferença do período:\n${link}` };
}

async function runPlanUpsells(limit: number) {
  const orgs = await withSystem(() => prisma.organization.findMany({
    where: { isMaster: false, status: "ACTIVE", paidAt: { gte: new Date(Date.now() - 70 * 86400_000) }, planTier: { notIn: ["", "agencia"] }, upsellStep: { lt: UPGRADE_STEPS.length }, refundStatus: { notIn: ["refunded", "requested"] } },
    select: { id: true, name: true, contactName: true, planTier: true, paidAt: true, upsellStep: true, upsellAt: true },
    take: 300,
  }));
  let sent = 0;
  for (const org of orgs) {
    if (sent >= limit) break;
    if (!isPlanTier(org.planTier)) continue;
    const due = org.paidAt!.getTime() + UPGRADE_STEPS[org.upsellStep] * 86400_000;
    if (Date.now() < due) continue;
    if (org.upsellAt && Date.now() - org.upsellAt.getTime() < 5 * 86400_000) continue;
    const msg = upgradeText(org.name, org.contactName, org.planTier as PlanTier, org.upsellStep);
    await withSystem(() => prisma.organization.update({ where: { id: org.id }, data: { upsellStep: msg ? org.upsellStep + 1 : UPGRADE_STEPS.length, upsellAt: new Date() } }));
    if (!msg) continue;
    await notifyOrg(org.id, `${org.name}: libere o plano ${msg.next.name} 🚀`, msg.text);
    await withOrg(MASTER_ORG_ID, () => logActivity("financeiro", `Oferta de upgrade (${msg.next.name}) enviada para ${org.name}`)).catch(() => {});
    sent++;
  }
  return sent;
}

// Chamado pelo cron (a cada 5 minutos); só envia em horário comercial
export async function runFunnels() {
  const h = spHour();
  if (h < 9 || h >= 20) return { products: 0, plans: 0 };
  const due = await withSystem(() => prisma.productOrder.findMany({ where: { status: "paid", upsellSentAt: null, upsellAt: { lte: new Date() } }, select: { id: true, organizationId: true }, take: 30 }));
  let products = 0;
  for (const o of due) if (await withOrg(o.organizationId, () => sendProductUpsell(o.id)).catch(() => false)) products++;
  const plans = await runPlanUpsells(20).catch(() => 0);
  // Funis de Vendas: checkout abandonado (15 min, 24 h, 72 h)
  const remarketing = await (await import("./funnels")).runCheckoutRemarketing(40).catch(() => 0);
  return { products, plans, remarketing };
}

// Salva/atualiza o contato do checkout no CRM com a etiqueta de recuperação
export async function checkoutToCrm(o: { name: string; phone: string; email: string; product: string; value: number }, paid = false) {
  const { ensureTags, stageFor, ensureStages, ensureColoredTag } = await import("./crm");
  const organizationId = currentOrgId();
  let phone = o.phone.replace(/\D/g, "");
  if (phone.length === 10 || phone.length === 11) phone = "55" + phone;
  const email = o.email.trim().toLowerCase();
  if (phone.length < 12 && !email) return;
  const or: { phone?: { endsWith: string }; email?: string }[] = [];
  if (phone.length >= 12) or.push({ phone: { endsWith: phone.slice(-10) } });
  if (email) or.push({ email });
  const found = await prisma.contact.findFirst({ where: { organizationId, OR: or } });
  const tags = await ensureTags(paid ? ["Cliente", o.product] : ["Checkout abandonado", o.product]);
  if (found) {
    const cur = ((Array.isArray(found.tags) ? found.tags : []) as string[]).filter((t) => !(paid && t === "Checkout abandonado"));
    const won = paid ? (await ensureStages()).find((s) => s.systemKey === "won") : null;
    if (paid) { await ensureColoredTag("Comprou", "#16a34a"); tags.push("Comprou"); }
    await prisma.contact.update({ where: { id: found.id }, data: { tags: [...new Set([...cur, ...tags])] as never, email: found.email || email, dealValue: paid ? (found.dealValue || 0) + o.value : found.dealValue || o.value, ...(won ? { stageId: won.id, followupCount: 99, callbackAt: null } : {}) } });
    return;
  }
  if (paid) return;
  const st = await stageFor("new");
  await prisma.contact.create({ data: {
    organizationId, name: (o.name || email.split("@")[0] || phone).slice(0, 120), phone: phone.length >= 12 ? phone : "", email,
    channel: phone.length >= 12 ? "whatsapp" : "manual", externalId: phone.length >= 12 ? `${phone}@s.whatsapp.net` : `manual_${crypto.randomUUID()}`,
    tags: tags as never, stageId: st?.id, origin: "Checkout", dealValue: o.value, procedure: o.product.slice(0, 120),
  } });
}
