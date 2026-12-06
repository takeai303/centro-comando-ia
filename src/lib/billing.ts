// Assinatura do PAINEL vendida pela Matriz no Asaas: cadastro só libera após o pagamento, avisos de renovação,
// bloqueio ao vencer (com cobrança contínua até pagar) e garantia de 7 dias com estorno automático.
import { prisma, logActivity } from "./db";
import { withOrg, withSystem } from "./context";
import { MASTER_ORG_ID } from "./auth";
import { getMasterConfig, getConfig, appUrl } from "./settings";
import { findOrCreateCustomer, createSubscription, subscriptionPayments, refundPayment, cancelSubscription, type AsaasPayment } from "./asaas";
import { renewClient, PLAN_DAYS, type Plan } from "./subscription";
import { sendText } from "./whatsapp";

export const GUARANTEE_DAYS = 7;

// Regras de estorno do Asaas por meio de pagamento (informadas ao cliente por WhatsApp e e-mail)
export const REFUND_RULES: Record<string, { label: string; deadline: string; how: string; notes: string }> = {
  PIX: { label: "Pix", deadline: "até 90 dias após o pagamento", how: "o valor volta diretamente para a conta de origem via Pix", notes: "permite estorno total ou múltiplos estornos parciais" },
  CREDIT_CARD: { label: "Cartão de crédito", deadline: "até 12 meses após a compra", how: "o valor aparece como crédito na fatura do cartão em até 10 dias úteis", notes: "aceita estorno total ou parcial de cobranças confirmadas ou recebidas" },
  BOLETO: { label: "Boleto bancário", deadline: "até 180 dias após o pagamento", how: "o Asaas envia um link para você preencher seus dados bancários e documentos para receber a devolução", notes: "exige telefone brasileiro cadastrado e possui taxa de estorno de R$ 5,00" },
};
const ruleOf = (method: string) => REFUND_RULES[method === "DEBIT_CARD" ? "CREDIT_CARD" : method] ?? null;

export function refundInfo(method: string) {
  const r = ruleOf(method);
  if (!r) return "O prazo de devolução depende do meio de pagamento: Pix volta na conta de origem; cartão aparece como crédito na fatura em até 10 dias úteis; boleto recebe um link do Asaas para informar os dados bancários (taxa de R$ 5,00).";
  return `Pagamento via ${r.label}: ${r.how} (${r.notes}).`;
}
export function guaranteeShort() {
  return `🛡️ Garantia de ${GUARANTEE_DAYS} dias: se não gostar, peça o estorno em "Minha Assinatura" no painel dentro de ${GUARANTEE_DAYS} dias após o pagamento. Devolução: Pix volta na conta de origem; cartão vira crédito na fatura em até 10 dias úteis; boleto recebe um link do Asaas para informar os dados bancários (taxa de R$ 5,00).`;
}

export async function panelBilling() {
  const c = await getMasterConfig();
  const num = (v: string | undefined, d: number) => Number(String(v ?? "").replace(",", ".")) || d;
  return {
    required: c.SIGNUP_REQUIRE_PAYMENT !== "0",
    ready: Boolean(c.ASAAS_API_KEY),
    prices: { mensal: num(c.PANEL_PRICE_MONTHLY, 97), anual: num(c.PANEL_PRICE_YEARLY, 970) },
  };
}

const brPhone = (p: string) => { const d = p.replace(/\D/g, ""); return d.length >= 10 && d.length <= 11 ? `55${d}` : d; };
const fmtDate = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Envia pelo WhatsApp da Matriz e por e-mail (Brevo ou Gmail/Outlook da Matriz) — o que estiver configurado
export async function notifyOrg(orgId: string, subject: string, text: string) {
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId }, include: { users: { orderBy: { createdAt: "asc" }, take: 1 } } }));
  if (!org) return [];
  const sent: string[] = [];
  await withOrg(MASTER_ORG_ID, async () => {
    if (org.phone) { try { await sendText(brPhone(org.phone), text); sent.push("whatsapp"); } catch { /* WhatsApp da Matriz desconectado */ } }
    const to = org.users[0]?.email;
    if (to) {
      const cfg = await getConfig();
      const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#0b2342;max-width:600px;margin:0 auto;padding:24px">${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>").replace(/(https?:\/\/\S+)/g, '<a href="$1">$1</a>')}</div>`;
      try {
        if (cfg.BREVO_API_KEY && cfg.BREVO_SENDER_EMAIL) { const { sendBrevo } = await import("./brevo"); await sendBrevo({ to: [{ email: to, name: org.contactName }], subject, htmlContent: html }); sent.push("email"); }
        else { const { sendEmail } = await import("./email"); await sendEmail({ to, subject, html, text }); sent.push("email"); }
      } catch { /* e-mail não configurado na Matriz */ }
    }
  });
  return sent;
}

// Cria a assinatura (mensal/anual) no Asaas da Matriz e devolve o link da 1ª cobrança
export async function startPanelCheckout(orgId: string, plan: Plan, d: { name: string; company: string; email: string; phone: string; document: string }) {
  const { prices, ready } = await panelBilling();
  if (!ready) throw new Error("Pagamentos ainda não configurados. Fale com o suporte.");
  const value = prices[plan];
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const r = await withOrg(MASTER_ORG_ID, async () => {
    const customer = await findOrCreateCustomer({ name: d.company || d.name, cpfCnpj: d.document, email: d.email, mobilePhone: d.phone });
    const sub = await createSubscription({
      customerId: customer.id, billingType: "UNDEFINED", value, nextDueDate: today, cycle: plan === "anual" ? "YEARLY" : "MONTHLY",
      description: `Painel Scala AI – plano ${plan} – ${d.company}`, externalReference: `PANEL_${orgId}`,
    });
    let invoiceUrl = "";
    for (let i = 0; i < 4 && !invoiceUrl; i++) {
      const pays = await subscriptionPayments(sub.id).catch(() => []);
      invoiceUrl = pays[0]?.invoiceUrl ?? "";
      if (!invoiceUrl) await new Promise((res) => setTimeout(res, 1000));
    }
    return { customerId: customer.id as string, subId: sub.id as string, invoiceUrl };
  });
  await withSystem(() => prisma.organization.update({ where: { id: orgId }, data: { asaasCustomerId: r.customerId, asaasSubId: r.subId, invoiceUrl: r.invoiceUrl } }));
  return { ...r, value };
}

// Link da cobrança em aberto (a próxima ou a vencida) da assinatura do painel
export async function openInvoice(org: { asaasSubId: string; invoiceUrl: string }) {
  if (!org.asaasSubId) return org.invoiceUrl;
  const pays = await withOrg(MASTER_ORG_ID, () => subscriptionPayments(org.asaasSubId)).catch(() => [] as AsaasPayment[]);
  const open = pays.filter((p) => ["PENDING", "OVERDUE"].includes(p.status)).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  return open?.invoiceUrl || org.invoiceUrl;
}

// Webhook do Asaas da Matriz: pagamento confirmado → libera/renova o painel (1 vez por cobrança)
export async function onPanelPayment(orgId: string, p: AsaasPayment) {
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId } }));
  if (!org || org.isMaster) return "";
  const done = Array.isArray(org.paidPayments) ? (org.paidPayments as string[]) : [];
  if (done.includes(p.id)) return "";
  const plan: Plan = org.plan === "anual" ? "anual" : "mensal";
  const first = !org.paidAt;
  const { expiresAt } = await withSystem(() => renewClient(orgId, plan, `pagamento Asaas ${p.id}`));
  await withSystem(() => prisma.organization.update({
    where: { id: orgId },
    data: {
      paidPayments: [...done, p.id].slice(-50), lastPaymentId: p.id, lastPaymentAt: new Date(), lastPaymentMethod: p.billingType, lastPaymentValue: p.value,
      ...(first ? { paidAt: new Date() } : {}), refundStatus: "", noticeAt: null, ...(p.invoiceUrl ? { invoiceUrl: p.invoiceUrl } : {}),
    },
  }));
  const login = `${appUrl()}/login`;
  const text = first
    ? `✅ Pagamento confirmado! Seu painel Scala AI da ${org.name} está liberado.\n\nAcesse: ${login}\nLogin: o e-mail do cadastro\nPlano ${plan} válido até ${fmtDate(expiresAt)}.\n\n${guaranteeShort()}`
    : `✅ Pagamento confirmado! Sua assinatura do painel Scala AI (${org.name}) foi renovada até ${fmtDate(expiresAt)}.${org.blockedReason === "expired" ? "\nSeu acesso já está liberado novamente." : ""}\n\nAcesse: ${login}`;
  await notifyOrg(orgId, first ? "Seu painel Scala AI está liberado ✅" : "Assinatura renovada ✅", text);
  return `${first ? "🆕 Painel liberado" : "🔁 Painel renovado"}: ${org.name} (${plan}, ${brl(p.value)}) até ${fmtDate(expiresAt)}`;
}

// Estorno feito (pela garantia ou direto no Asaas): encerra a assinatura e bloqueia o painel
export async function onPanelRefund(orgId: string, p: AsaasPayment) {
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId } }));
  if (!org || org.isMaster || org.refundStatus === "refunded") return "";
  if (org.asaasSubId) await withOrg(MASTER_ORG_ID, () => cancelSubscription(org.asaasSubId)).catch(() => {});
  await withSystem(() => prisma.organization.update({ where: { id: orgId }, data: { status: "BLOCKED", blockedReason: "refunded", refundStatus: "refunded", refundAt: new Date() } }));
  await notifyOrg(orgId, "Estorno realizado – Scala AI", `Olá! O estorno de ${brl(p.value)} da sua assinatura do painel Scala AI (${org.name}) foi realizado e a assinatura foi cancelada.\n\n${refundInfo(p.billingType || org.lastPaymentMethod)}\n\nQualquer dúvida é só responder esta mensagem.`);
  return `↩️ Estorno concluído: ${org.name} (${brl(p.value)})`;
}

// Botão "Solicitar estorno" (garantia de 7 dias) no painel do cliente
export async function requestGuaranteeRefund(orgId: string) {
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId } }));
  if (!org || org.isMaster) throw new Error("Assinatura não encontrada.");
  if (!org.paidAt || !org.lastPaymentId) throw new Error("Não encontramos pagamento desta assinatura.");
  if (["refunded", "requested"].includes(org.refundStatus)) throw new Error("O estorno já foi solicitado.");
  if (Date.now() - org.paidAt.getTime() > GUARANTEE_DAYS * 86400_000) throw new Error(`O prazo da garantia de ${GUARANTEE_DAYS} dias já terminou.`);
  const method = org.lastPaymentMethod;
  let ok = true;
  let why = "";
  try { await withOrg(MASTER_ORG_ID, () => refundPayment(org.lastPaymentId, `Garantia de ${GUARANTEE_DAYS} dias – ${org.name}`)); }
  catch (e) { ok = false; why = (e as Error).message; }
  if (org.asaasSubId) await withOrg(MASTER_ORG_ID, () => cancelSubscription(org.asaasSubId)).catch(() => {});
  await withSystem(() => prisma.organization.update({ where: { id: orgId }, data: { status: "BLOCKED", blockedReason: "refunded", refundStatus: ok ? "refunded" : "requested", refundAt: new Date() } }));
  const value = brl(org.lastPaymentValue);
  await notifyOrg(orgId, "Solicitação de estorno – Scala AI", ok
    ? `Recebemos seu pedido de garantia e o estorno de ${value} já foi feito no Asaas. A assinatura do painel (${org.name}) foi cancelada.\n\n${refundInfo(method)}`
    : `Recebemos seu pedido de garantia para a assinatura do painel (${org.name}). Nossa equipe vai concluir o estorno de ${value} em até 2 dias úteis.\n\n${refundInfo(method)}`);
  await withOrg(MASTER_ORG_ID, async () => {
    const { alert } = await import("./crm");
    const msg = ok ? `↩️ Estorno automático (garantia 7 dias): ${org.name} – ${value}` : `⚠️ Estorno PENDENTE (garantia 7 dias): ${org.name} – ${value}. Faça manualmente no Asaas: Cobranças → cobrança ${org.lastPaymentId} → Estornar (autorize no app). Motivo: ${why}`;
    await logActivity("financeiro", msg, ok ? "info" : "warn");
    await alert(msg, "geral").catch(() => {});
  });
  return { ok, method, info: refundInfo(method) };
}

// Cron: aviso de renovação (3 dias antes), no vencimento e todo dia depois de vencido até pagar
export async function runBillingNotices() {
  const { ready } = await panelBilling();
  if (!ready) return { notices: 0 };
  const hour = Number(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }));
  const soon = new Date(Date.now() + 3 * 86400_000);
  const orgs = await withSystem(() => prisma.organization.findMany({
    where: { isMaster: false, asaasSubId: { not: "" }, refundStatus: { notIn: ["refunded", "requested"] }, OR: [{ expiresAt: { lte: soon } }, { blockedReason: "awaiting_payment" }] },
    take: 200,
  }));
  let notices = 0;
  for (const org of orgs) {
    // Vencido com bloqueio automático: bloqueia já (o painel do admin mostra na hora)
    if (org.status === "ACTIVE" && org.autoBlock && org.expiresAt && org.expiresAt.getTime() < Date.now()) {
      await withSystem(() => prisma.organization.update({ where: { id: org.id }, data: { status: "BLOCKED", blockedReason: "expired" } }));
      org.status = "BLOCKED"; org.blockedReason = "expired";
    }
    if (hour < 9 || hour >= 20) continue; // só em horário comercial
    if (org.noticeAt && Date.now() - org.noticeAt.getTime() < 20 * 3600_000) continue; // no máximo 1 aviso por dia
    if (org.blockedReason === "awaiting_payment" && Date.now() - org.createdAt.getTime() < 3600_000) continue;
    if (notices >= 25) break;
    const link = await openInvoice(org).catch(() => org.invoiceUrl);
    if (!link) continue;
    const days = org.expiresAt ? Math.ceil((org.expiresAt.getTime() - Date.now()) / 86400_000) : null;
    const text = org.blockedReason === "awaiting_payment"
      ? `Olá! Seu cadastro no painel Scala AI (${org.name}) está quase pronto — falta só o pagamento para liberar o acesso.\n\nPague por aqui (Pix, cartão ou boleto): ${link}\n\nAssim que o pagamento for identificado, o painel é liberado automaticamente.`
      : days !== null && days > 0
        ? `Olá! Sua assinatura do painel Scala AI (${org.name}) vence em ${days} dia${days > 1 ? "s" : ""} (${fmtDate(org.expiresAt!)}).\n\nRenove por aqui para não perder o acesso: ${link}`
        : org.status === "BLOCKED"
          ? `Olá! Sua assinatura do painel Scala AI (${org.name}) venceu${org.expiresAt ? ` em ${fmtDate(org.expiresAt)}` : ""} e o acesso está bloqueado.\n\nPague por aqui e o painel é liberado na hora: ${link}`
          : `Olá! Sua assinatura do painel Scala AI (${org.name}) vence hoje.\n\nRenove por aqui: ${link}`;
    await notifyOrg(org.id, "Renovação da assinatura – Scala AI", text);
    await withSystem(() => prisma.organization.update({ where: { id: org.id }, data: { noticeAt: new Date(), invoiceUrl: link } }));
    notices++;
  }
  return { notices };
}

export const planDays = (plan: string) => PLAN_DAYS[plan] ?? 30;
