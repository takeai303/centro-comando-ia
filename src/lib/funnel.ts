// Funil de vendas automático
// 1) Produto da Vitrine comprado pelo checkout → parabéns no WhatsApp e no e-mail com o link de acesso,
//    e, se o produto tiver "oferta seguinte", envia essa oferta alguns dias depois (upsell).
// 2) Clientes do painel (Matriz) → depois da garantia, ofertas de upgrade para o próximo plano.
import { prisma, logActivity } from "./db";
import { withOrg, withSystem } from "./context";
import { getConfig, appUrl } from "./settings";
import { sendText } from "./whatsapp";
import { productPayUrl } from "./checkout";
import { MASTER_ORG_ID } from "./auth";
import { notifyOrg } from "./billing";
import { PLANS, PLAN_BY_ID, MODULES, planRank, isPlanTier, type PlanTier } from "./modules";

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

async function sendWa(phone: string, text: string) {
  const to = brPhone(phone);
  if (to.length < 12) return false;
  try { await sendText(to, text); return true; } catch { return false; }
}

// ---------- Produtos da Vitrine ----------

// Chamado pelo checkout: registra o pedido para o funil (o id vai no externalReference da cobrança)
export async function createProductOrder(organizationId: string, d: { productId: string; name: string; email: string; phone: string; method: string; value: number }) {
  return prisma.productOrder.create({ data: { organizationId, productId: d.productId, name: d.name.trim(), email: d.email.trim().toLowerCase(), phone: d.phone.replace(/\D/g, ""), method: d.method, value: d.value } });
}

export const productOrderRef = (ref: string) => ref.match(/PROD_([a-z0-9]{10,40})/i)?.[1] ?? "";

// Pagamento confirmado (webhook do Asaas, já no contexto da empresa)
export async function onProductOrderPaid(orderId: string, paymentId: string) {
  const claim = await prisma.productOrder.updateMany({ where: { id: orderId, status: "pending" }, data: { status: "paid", paidAt: new Date(), paymentId } });
  if (claim.count !== 1) return ""; // renovação de assinatura ou aviso repetido: o parabéns vai uma vez só
  const o = await prisma.productOrder.findUniqueOrThrow({ where: { id: orderId } });
  const p = await prisma.product.findUnique({ where: { id: o.productId } });
  if (!p) return "";
  const cfg = await getConfig();
  const company = cfg.BUSINESS_NAME || "nossa equipe";
  const text = `🎉 Parabéns${first(o.name) ? `, ${first(o.name)}` : ""}! Sua compra de *${p.name}* foi confirmada.\n\n`
    + (p.accessUrl ? `👉 Seu acesso: ${p.accessUrl}\n\n` : "")
    + `Obrigado pela confiança! Qualquer dúvida, é só responder esta mensagem.\n— ${company}`;
  const wa = await sendWa(o.phone, text);
  const em = await sendOrgEmail(o.email, o.name, `🎉 Parabéns! Sua compra de ${p.name} foi confirmada`, text.replace(/\*/g, ""));
  // Oferta seguinte (upsell) programada
  if (p.upsellProductId) {
    const next = await prisma.product.findFirst({ where: { id: p.upsellProductId, active: true } });
    if (next) await prisma.productOrder.update({ where: { id: o.id }, data: { upsellAt: new Date(Date.now() + Math.max(0, p.upsellDays) * 86400_000) } });
  }
  return `🎉 Parabéns enviado para ${o.name || o.email} (${p.name})${wa ? " · WhatsApp" : ""}${em ? " · e-mail" : ""}`;
}

async function sendProductUpsell(orderId: string) {
  const o = await prisma.productOrder.findUniqueOrThrow({ where: { id: orderId } });
  await prisma.productOrder.update({ where: { id: o.id }, data: { upsellSentAt: new Date() } });
  const p = await prisma.product.findUnique({ where: { id: o.productId } });
  const next = p?.upsellProductId ? await prisma.product.findFirst({ where: { id: p.upsellProductId, active: true } }) : null;
  if (!p || !next) return false;
  // Já comprou a oferta? não envia
  const bought = await prisma.productOrder.count({ where: { productId: next.id, status: "paid", OR: [{ email: o.email || "-" }, { phone: o.phone || "-" }] } });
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
  const next = PLANS[planRank(current) + 1];
  if (!next) return null;
  const cur = PLAN_BY_ID[current];
  const extra = next.modules.filter((m) => !cur.modules.includes(m)).map((m) => MODULES.find((x) => x.id === m)?.label).filter(Boolean).slice(0, 5);
  const link = `${appUrl()}/assinatura?plano=${next.id}`;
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
  return { products, plans };
}
