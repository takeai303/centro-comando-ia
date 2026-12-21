// Assinatura do PAINEL vendida pela Matriz no Asaas: cadastro só libera após o pagamento, avisos de renovação,
// bloqueio ao vencer (com cobrança contínua até pagar) e garantia de 7 dias com estorno automático.
import { prisma, logActivity } from "./db";
import { withOrg, withSystem } from "./context";
import { MASTER_ORG_ID } from "./auth";
import { getMasterConfig, getConfig, appUrl } from "./settings";
import { findOrCreateCustomer, createSubscription, subscriptionPayments, refundPayment, cancelSubscription, tokenizeCard, updateSubscriptionValue, type AsaasPayment, type CardInput } from "./asaas";
import { renewClient, PLAN_DAYS, type Plan } from "./subscription";
import { sendText } from "./whatsapp";
import { splitForOrg } from "./affiliates";
import type { PayMethod } from "./checkout";
import { DEFAULT_PLAN_PRICES, PLAN_BY_ID, PROMO, PROMO_UP, isPlanTier, planModules, planRank, type PlanPrices, type PlanTier } from "./modules";

export const GUARANTEE_DAYS = 7;

// Regras de estorno do Asaas por meio de pagamento (informadas ao cliente por WhatsApp e e-mail)
export const REFUND_RULES: Record<string, { label: string; deadline: string; how: string; notes: string }> = {
  PIX: { label: "Pix", deadline: "até 90 dias após o pagamento", how: "o valor volta diretamente para a conta de origem via Pix", notes: "permite estorno total ou múltiplos estornos parciais" },
  CREDIT_CARD: { label: "Cartão de crédito", deadline: "até 12 meses após a compra", how: "o valor aparece como crédito na fatura do cartão em até 10 dias úteis", notes: "aceita estorno total ou parcial de cobranças confirmadas ou recebidas" },
};
const ruleOf = (method: string) => REFUND_RULES[method === "DEBIT_CARD" ? "CREDIT_CARD" : method] ?? null;

export function refundInfo(method: string) {
  const r = ruleOf(method);
  if (!r) return "O prazo de devolução depende do meio de pagamento: no Pix o valor volta para a conta de origem; no cartão aparece como crédito na fatura em até 10 dias úteis.";
  return `Pagamento via ${r.label}: ${r.how} (${r.notes}).`;
}
export function guaranteeShort() {
  return `🛡️ Garantia de ${GUARANTEE_DAYS} dias: se não gostar, peça o estorno em "Meu Plano" no painel dentro de ${GUARANTEE_DAYS} dias após o pagamento. Devolução: no Pix o valor volta para a conta de origem; no cartão vira crédito na fatura em até 10 dias úteis.`;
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

// Preços dos 4 planos (Super Admin edita; começa com os valores padrão)
export async function planPrices(): Promise<PlanPrices> {
  const c = await getMasterConfig();
  let saved: Partial<PlanPrices> = {};
  try { saved = JSON.parse(c.PLANS_PRICES || "{}"); } catch { /* usa padrão */ }
  const out = {} as PlanPrices;
  for (const t of Object.keys(DEFAULT_PLAN_PRICES) as PlanTier[]) out[t] = { ...DEFAULT_PLAN_PRICES[t], ...(saved[t] ?? {}) };
  return out;
}
export async function priceOf(tier: PlanTier, plan: Plan, keys: boolean) {
  const p = (await planPrices())[tier];
  const k = keys && PLAN_BY_ID[tier].keysOption;
  return plan === "anual" ? (k ? p.yearlyKeys : p.yearly) : (k ? p.monthlyKeys : p.monthly);
}

// Aplica o plano: permissões (com o ajuste do setor), limite de WhatsApp e de agentes
export async function applyPlan(orgId: string, tier: PlanTier, keys: boolean, sector = "") {
  const def = PLAN_BY_ID[tier];
  const k = keys && def.keysOption;
  await withSystem(() => prisma.organization.update({
    where: { id: orgId },
    data: { planTier: tier, keysIncluded: k, sector, modules: planModules(tier, k, sector), waLimit: def.wa, agentLimit: def.agents },
  }));
}

// Referência do Asaas: "PLAN_<plano>_<setor>_<cliente>" ou "UPGRADE_<plano>_<cliente>"
export function parseRef(ref: string) {
  const parts = ref.split("_");
  if (ref.startsWith("PLAN_") && parts.length >= 4) return { kind: "plan" as const, tier: parts[1], sector: parts[2], orgId: parts.slice(3).join("_") };
  // Oferta de entrada (1º mês com desconto): igual ao plano, e no 1º pagamento a assinatura passa para o valor cheio
  if (ref.startsWith("PROMO_") && parts.length >= 4) return { kind: "plan" as const, tier: parts[1], sector: parts[2], orgId: parts.slice(3).join("_"), promo: true };
  if (ref.startsWith("UPGRADE_") && parts.length >= 3) return { kind: "upgrade" as const, tier: parts[1], sector: "", orgId: parts.slice(2).join("_") };
  if (ref.startsWith("PANEL_")) return { kind: "panel" as const, tier: "", sector: "", orgId: ref.slice(6) };
  return null;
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
export async function startPanelCheckout(orgId: string, plan: Plan, d: { name: string; company: string; email: string; phone: string; document: string }, o: { tier?: PlanTier; keys?: boolean; sector?: string; method?: PayMethod; promo?: boolean; next?: string } = {}) {
  const { prices, ready } = await panelBilling();
  if (!ready) throw new Error("Pagamentos ainda não configurados. Fale com o suporte.");
  const promo = Boolean(o.promo && o.tier === PROMO.tier);
  const value = promo ? PROMO.first : o.tier ? await priceOf(o.tier, plan, Boolean(o.keys)) : prices[plan];
  const ref = o.tier ? `${promo ? "PROMO" : "PLAN"}_${o.tier}_${o.sector || "geral"}_${orgId}` : `PANEL_${orgId}`;
  const label = promo ? `Plano ${PLAN_BY_ID[o.tier!].name} com IA inclusa – 1º mês ${brl(PROMO.first)}, depois ${brl(PROMO.then)}/mês` : o.tier ? `Plano ${PLAN_BY_ID[o.tier].name}${o.keys && PLAN_BY_ID[o.tier].keysOption ? " (chaves inclusas)" : ""}` : "Painel";
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const r = await withOrg(MASTER_ORG_ID, async () => {
    const customer = await findOrCreateCustomer({ name: d.company || d.name, cpfCnpj: d.document, email: d.email, mobilePhone: d.phone });
    const sub = await subscriptionWithSplit(orgId, { successUrl: `${appUrl().replace(/\/$/, "")}/pagamento-ok${o.next && /^\/f\/[\w-]+(\/[\w-]+)?$/.test(o.next) ? `?next=${encodeURIComponent(o.next)}` : ""}`,
      customerId: customer.id, billingType: o.method ?? "PIX", value, nextDueDate: today, cycle: plan === "anual" ? "YEARLY" : "MONTHLY", // Pix (com Pix Automático) ou cartão
      description: `Scala AI – ${label} – ${plan} – ${d.company}. Sem pagamento até o vencimento, o acesso ao painel é suspenso automaticamente.`, externalReference: ref,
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

// ===== Teste grátis de 7 dias (plano Pequena e Média Empresa; as chaves de IA da Matriz ficam ligadas só durante o teste) =====
export const TRIAL_DAYS = 7;
export const TRIAL_TIER: PlanTier = "negocio";
export async function trialInfo() {
  const cfg = await getMasterConfig();
  const value = await priceOf(TRIAL_TIER, "mensal", false).catch(() => 0);
  return { enabled: cfg.TRIAL_ENABLED !== "0", days: TRIAL_DAYS, tier: TRIAL_TIER, plan: PLAN_BY_ID[TRIAL_TIER].name, value, aiDaily: Number(cfg.TRIAL_AI_DAILY || 300) || 300 };
}
// Guarda o cartão (token do Asaas) e cria a assinatura com a 1ª cobrança no dia seguinte ao fim do teste
export async function startTrialCheckout(orgId: string, d: { name: string; company: string; email: string; phone: string; document: string; postalCode: string; addressNumber: string }, card: CardInput, remoteIp: string) {
  const { ready } = await panelBilling();
  if (!ready) throw new Error("Pagamentos ainda não configurados. Fale com o suporte.");
  const value = await priceOf(TRIAL_TIER, "mensal", false);
  const due = new Date(Date.now() + TRIAL_DAYS * 86400_000).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const r = await withOrg(MASTER_ORG_ID, async () => {
    const customer = await findOrCreateCustomer({ name: d.company || d.name, cpfCnpj: d.document, email: d.email, mobilePhone: d.phone });
    const tk = await tokenizeCard(customer.id, card, { name: d.name, email: d.email, cpfCnpj: d.document, postalCode: d.postalCode, addressNumber: d.addressNumber, phone: d.phone }, remoteIp);
    const sub = await subscriptionWithSplit(orgId, {
      customerId: customer.id, billingType: "CREDIT_CARD", value, nextDueDate: due, cycle: "MONTHLY", creditCardToken: tk.token, remoteIp,
      description: `Scala AI – Plano ${PLAN_BY_ID[TRIAL_TIER].name} – mensal – ${d.company}. Teste grátis de ${TRIAL_DAYS} dias: 1ª cobrança em ${due.split("-").reverse().join("/")}.`,
      externalReference: `PLAN_${TRIAL_TIER}_geral_${orgId}`,
    });
    return { customerId: customer.id as string, subId: sub.id as string, last4: tk.last4, brand: tk.brand };
  });
  await withSystem(() => prisma.organization.update({ where: { id: orgId }, data: { asaasCustomerId: r.customerId, asaasSubId: r.subId, lastPaymentMethod: "CREDIT_CARD" } }));
  return { ...r, value, due };
}
// Cancelar durante o teste: cancela a assinatura (nada é cobrado) e o acesso vai até o fim do teste
export async function cancelTrial(orgId: string) {
  const org = await withSystem(() => prisma.organization.findUniqueOrThrow({ where: { id: orgId } }));
  if (!org.trialEndsAt || org.paidAt) throw new Error("Esta conta não está em teste grátis.");
  if (org.asaasSubId) await withOrg(MASTER_ORG_ID, () => cancelSubscription(org.asaasSubId!)).catch(() => null);
  await withSystem(() => prisma.organization.update({ where: { id: orgId }, data: { asaasSubId: "", autoBlock: true, expiresAt: org.trialEndsAt } }));
  await withOrg(MASTER_ORG_ID, () => logActivity("admin", `Teste grátis cancelado: ${org.name} (sem cobrança; acesso até ${org.trialEndsAt!.toLocaleDateString("pt-BR")})`)).catch(() => {});
  return { ok: true, until: org.trialEndsAt };
}

// Assinatura com split do vendedor; se o Asaas recusar o split, cria sem ele (o checkout nunca quebra)
async function subscriptionWithSplit(orgId: string, input: Parameters<typeof createSubscription>[0]) {
  const sp = await splitForOrg(orgId).catch(() => ({ split: undefined, status: "" as const }));
  let status = sp.status;
  const sub = await withOrg(MASTER_ORG_ID, async () => {
    if (sp.split) {
      try { return await createSubscription({ ...input, split: sp.split }); }
      catch (e) { status = "pending"; await logActivity("financeiro", `Split recusado pelo Asaas (${(e as Error).message}) – venda segue sem split, comissão pendente.`, "warn"); }
    }
    return createSubscription(input);
  });
  if (status) await withSystem(() => prisma.organization.update({ where: { id: orgId }, data: { referralSplit: status } }));
  return sub;
}

// Link da cobrança em aberto (a próxima ou a vencida) da assinatura do painel
export async function openInvoice(org: { asaasSubId: string; invoiceUrl: string }) {
  if (!org.asaasSubId) return org.invoiceUrl;
  const pays = await withOrg(MASTER_ORG_ID, () => subscriptionPayments(org.asaasSubId)).catch(() => [] as AsaasPayment[]);
  const open = pays.filter((p) => ["PENDING", "OVERDUE"].includes(p.status)).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  return open?.invoiceUrl || org.invoiceUrl;
}

// Webhook do Asaas da Matriz: pagamento confirmado → libera/renova o painel (1 vez por cobrança)
export async function onPanelPayment(orgId: string, p: AsaasPayment, ref?: ReturnType<typeof parseRef>) {
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId } }));
  if (!org || org.isMaster) return "";
  const done = Array.isArray(org.paidPayments) ? (org.paidPayments as string[]) : [];
  if (done.includes(p.id)) return "";
  // 1º pagamento do plano: libera exatamente as permissões e limites do plano (nas renovações não mexe no que o admin ajustou)
  if (ref?.kind === "plan" && isPlanTier(ref.tier) && (!org.paidAt || !org.planTier)) await applyPlan(orgId, ref.tier, org.keysIncluded, ref.sector === "geral" ? "" : ref.sector);
  const plan: Plan = org.plan === "anual" ? "anual" : "mensal";
  const first = !org.paidAt;
  // Oferta de entrada: pagou o 1º mês com desconto → as próximas cobranças da assinatura já vêm no valor cheio
  let promoLine = "";
  if (first && ref && "promo" in ref && ref.promo && org.asaasSubId) {
    try {
      await withOrg(MASTER_ORG_ID, () => updateSubscriptionValue(org.asaasSubId, PROMO.then));
      promoLine = `\nA partir do próximo mês a mensalidade é ${brl(PROMO.then)}, com a IA já ligada. Sem fidelidade.`;
      await logActivity("admin", `Oferta do 1º mês: assinatura de ${org.name} passou para ${brl(PROMO.then)} nas próximas cobranças`);
    } catch (e) { await logActivity("admin", `⚠️ Não consegui mudar a assinatura de ${org.name} para ${brl(PROMO.then)}: ${(e as Error).message}. Mude o valor no Asaas.`, "warn"); }
  }
  const { expiresAt } = await withSystem(() => renewClient(orgId, plan, `pagamento Asaas ${p.id}`));
  await withSystem(() => prisma.organization.update({
    where: { id: orgId },
    data: {
      paidPayments: [...done, p.id].slice(-50), lastPaymentId: p.id, lastPaymentAt: new Date(), lastPaymentMethod: p.billingType, lastPaymentValue: p.value,
      ...(first ? { paidAt: new Date() } : {}), trialEndsAt: null, refundStatus: "", noticeAt: null, ...(p.invoiceUrl ? { invoiceUrl: p.invoiceUrl } : {}),
    },
  }));
  const login = `${appUrl()}/login`;
  const planLine = `${org.planTier || (ref?.kind === "plan" && isPlanTier(ref.tier)) ? `Seu plano: ${PLAN_BY_ID[(org.planTier || ref!.tier) as PlanTier].name} (${plan})` : `Seu plano: ${plan}`}, válido até ${fmtDate(expiresAt)}. Login: o e-mail do cadastro.`;
  const text = first
    ? (await import("./panel-purchase")).welcomeText(org.contactName, `${planLine}${promoLine}\n${guaranteeShort()}`)
    : `✅ Pagamento confirmado! Sua assinatura do painel Scala AI (${org.name}) foi renovada até ${fmtDate(expiresAt)}. A nota fiscal chega no seu WhatsApp e e-mail assim que for emitida.${org.blockedReason === "expired" ? "\nSeu acesso já está liberado novamente." : ""}\n\nAcesse: ${login}`;
  // Funil: no parabéns do 1º pagamento já vai a oferta dos Prompts de Vendas Premium (order bump do painel)
  let bump = "";
  if (first) {
    const prem = await (await import("./premium")).premiumStatus(orgId, false).catch(() => null);
    if (prem?.product && !prem.unlocked) bump = `\n\n🎁 Para a sua IA vender ainda mais: ${prem.product.name} (IA Receptiva + IA SDR) por ${brl(prem.product.price)}, pagamento único: ${prem.product.buyUrl}`;
  }
  await notifyOrg(orgId, first ? "Sua Compra Foi Aprovada! Bem-vindo à Scala AI" : "Assinatura renovada ✅", text + bump);
  // Recomeça o funil de upgrade a partir deste 1º pagamento
  if (first) await withSystem(() => prisma.organization.update({ where: { id: orgId }, data: { upsellStep: 0, upsellAt: null } })).catch(() => {});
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
export async function requestGuaranteeRefund(orgId: string, pixKey = "") {
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId } }));
  if (!org || org.isMaster) throw new Error("Assinatura não encontrada.");
  if (!org.paidAt || !org.lastPaymentId) throw new Error("Não encontramos pagamento desta assinatura.");
  if (["refunded", "requested"].includes(org.refundStatus)) throw new Error("O estorno já foi solicitado.");
  if (Date.now() - org.paidAt.getTime() > GUARANTEE_DAYS * 86400_000) throw new Error(`O prazo da garantia de ${GUARANTEE_DAYS} dias já terminou.`);
  const method = org.lastPaymentMethod;
  let ok = true;
  let why = "";
  // Comprou pela Kiwify: pede o reembolso direto na Kiwify (todas as compras do painel feitas na garantia)
  const kiwify = /kiwify/i.test(method);
  if (kiwify) {
    try {
      const { kiwifySalesOf, kiwifyRefund } = await import("./kiwify");
      const email = (await withSystem(() => prisma.user.findFirst({ where: { organizationId: orgId }, orderBy: { createdAt: "asc" }, select: { email: true } })))?.email ?? "";
      const since = org.paidAt.getTime() - 86400_000;
      const sales = (await kiwifySalesOf(email, org.document, GUARANTEE_DAYS + 3)).filter((s) => new Date(String(s.created_at)).getTime() >= since && /scala|lancha|yacht/i.test(s.product?.name ?? ""));
      const ids = sales.length ? sales.map((s) => s.id) : [org.lastPaymentId];
      for (const id of ids) await kiwifyRefund(id, pixKey);
    } catch (e) { ok = false; why = (e as Error).message; }
  } else {
    try { await withOrg(MASTER_ORG_ID, () => refundPayment(org.lastPaymentId, `Garantia de ${GUARANTEE_DAYS} dias – ${org.name}`)); }
    catch (e) { ok = false; why = (e as Error).message; }
  }
  if (org.asaasSubId) await withOrg(MASTER_ORG_ID, () => cancelSubscription(org.asaasSubId)).catch(() => {});
  await withSystem(() => prisma.organization.update({ where: { id: orgId }, data: { status: "BLOCKED", blockedReason: "refunded", refundStatus: ok ? "refunded" : "requested", refundAt: new Date() } }));
  const value = brl(org.lastPaymentValue);
  await notifyOrg(orgId, "Solicitação de estorno – Scala AI", ok
    ? (kiwify
      ? `Recebemos seu pedido de garantia e o reembolso já foi solicitado na Kiwify. No cartão, o estorno aparece na fatura em até 2 faturas; no Pix, o valor volta pela Kiwify (normalmente em até 7 dias úteis). Você também recebe a confirmação da Kiwify por e-mail.\n\nA assinatura do painel (${org.name}) foi cancelada.`
      : `Recebemos seu pedido de garantia e o estorno de ${value} já foi aprovado. ${/PIX/i.test(method) ? "O valor volta para a conta de onde saiu o Pix em até 1 hora." : refundInfo(method)}\n\nA assinatura do painel (${org.name}) foi cancelada.`)
    : `Recebemos seu pedido de garantia para a assinatura do painel (${org.name}). Nossa equipe vai concluir o estorno de ${value} em até 2 dias úteis.${kiwify ? "" : `\n\n${refundInfo(method)}`}`);
  await withOrg(MASTER_ORG_ID, async () => {
    const { alert } = await import("./crm");
    const msg = ok ? `↩️ Estorno automático (garantia 7 dias): ${org.name} – ${value}` : `⚠️ Estorno PENDENTE (garantia 7 dias): ${org.name} – ${value}. ${kiwify ? `Faça manualmente na Kiwify: Vendas → venda ${org.lastPaymentId} → Reembolsar.` : `Faça manualmente no Asaas: Cobranças → cobrança ${org.lastPaymentId} → Estornar (autorize no app).`} Motivo: ${why}`;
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
      ? `Olá! Seu cadastro no painel Scala AI (${org.name}) está quase pronto — falta só o pagamento para liberar o acesso.\n\nPague por aqui (Pix Automático ou cartão): ${link}\n\nAssim que o pagamento for identificado, o painel é liberado automaticamente.`
      : days !== null && days > 0
        ? `Olá! Sua assinatura do painel Scala AI (${org.name}) vence em ${days} dia${days > 1 ? "s" : ""} (${fmtDate(org.expiresAt!)}).\n\nRenove por aqui para não perder o acesso: ${link}\n\n⚠️ Importante: se o pagamento não for feito até o vencimento, o acesso ao painel é suspenso automaticamente. Pagando no Pix Automático, a renovação é automática e você não corre esse risco.`
        : org.status === "BLOCKED"
          ? `Olá! Sua assinatura do painel Scala AI (${org.name}) venceu${org.expiresAt ? ` em ${fmtDate(org.expiresAt)}` : ""} e o acesso está bloqueado.\n\nPague por aqui e o painel é liberado na hora: ${link}`
          : `Olá! Sua assinatura do painel Scala AI (${org.name}) vence hoje.\n\nRenove por aqui: ${link}\n\n⚠️ Importante: se o pagamento não for feito até o vencimento, o acesso ao painel é suspenso automaticamente. Pagando no Pix Automático, a renovação é automática e você não corre esse risco.`;
    await notifyOrg(org.id, "Renovação da assinatura – Scala AI", text);
    await withSystem(() => prisma.organization.update({ where: { id: org.id }, data: { noticeAt: new Date(), invoiceUrl: link } }));
    notices++;
  }
  return { notices };
}

export const planDays = (plan: string) => PLAN_DAYS[plan] ?? 30;

// ===================== Upgrade de plano pelo próprio painel =====================
export async function startUpgrade(orgId: string, tier: PlanTier, plan: Plan, keys: boolean, d: { document?: string; email?: string; method?: PayMethod; promo?: boolean } = {}) {
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId }, include: { users: { orderBy: { createdAt: "asc" }, take: 1 } } }));
  if (!org || org.isMaster) throw new Error("Conta não encontrada.");
  const k = keys && PLAN_BY_ID[tier].keysOption;
  const sameTier = org.planTier === tier;
  if (!sameTier && planRank(tier) <= planRank(org.planTier || "essencial") && org.planTier) throw new Error("Escolha um plano acima do seu plano atual.");
  if (sameTier && (k === org.keysIncluded) && org.plan === plan) throw new Error("Você já está neste plano.");
  const { ready } = await panelBilling();
  if (!ready) throw new Error("Pagamentos ainda não configurados. Fale com o suporte.");
  const document = (d.document || org.document).replace(/\D/g, "");
  const email = (d.email || org.users[0]?.email || "").trim();
  if (document.length !== 11 && document.length !== 14) throw new Error("Informe o CPF ou CNPJ para emitir a cobrança.");
  const promo = Boolean(d.promo && tier === PROMO_UP.tier && !k && plan === "mensal");
  const value = promo ? PROMO_UP.first : await priceOf(tier, plan, k);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const r = await withOrg(MASTER_ORG_ID, async () => {
    const customer = await findOrCreateCustomer({ name: org.name, cpfCnpj: document, email, mobilePhone: org.phone });
    const sub = await subscriptionWithSplit(orgId, { successUrl: `${appUrl().replace(/\/$/, "")}/pagamento-ok?next=${encodeURIComponent("/f/scala-ai-entrada/thanks")}`,
      customerId: customer.id, billingType: d.method ?? "PIX", value, nextDueDate: today, cycle: plan === "anual" ? "YEARLY" : "MONTHLY",
      description: `Scala AI – upgrade para o plano ${PLAN_BY_ID[tier].name}${k ? " (chaves inclusas)" : ""}${promo ? ` – 1º mês ${brl(PROMO_UP.first)}, depois ${brl(PROMO_UP.then)}/mês` : ""} – ${plan} – ${org.name}. Sem pagamento até o vencimento, o acesso ao painel é suspenso automaticamente.`, externalReference: `UPGRADE_${tier}_${orgId}`,
    });
    let invoiceUrl = "";
    for (let i = 0; i < 4 && !invoiceUrl; i++) {
      const pays = await subscriptionPayments(sub.id).catch(() => []);
      invoiceUrl = pays[0]?.invoiceUrl ?? "";
      if (!invoiceUrl) await new Promise((res) => setTimeout(res, 1000));
    }
    return { customerId: customer.id as string, subId: sub.id as string, invoiceUrl };
  });
  await withSystem(() => prisma.organization.update({
    where: { id: orgId },
    data: { document, asaasCustomerId: r.customerId, pendingUpgrade: { tier, plan, keys: k, subId: r.subId, invoiceUrl: r.invoiceUrl, at: new Date().toISOString(), ...(promo ? { promo: true } : {}) } },
  }));
  return { invoiceUrl: r.invoiceUrl, value };
}

// Webhook: pagamento do upgrade confirmado → troca o plano na hora (permissões, WhatsApps e agentes)
export async function onUpgradePayment(orgId: string, tier: string, p: AsaasPayment & { subscription?: string }) {
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId } }));
  if (!org || org.isMaster || !isPlanTier(tier)) return "";
  const pend = (org.pendingUpgrade ?? {}) as { tier?: string; plan?: string; keys?: boolean; subId?: string; promo?: boolean };
  const subId = p.subscription ?? "";
  // Renovação mensal/anual de uma assinatura que já virou a principal: só renova
  if (subId && subId === org.asaasSubId && pend.subId !== subId) return onPanelPayment(orgId, p);
  const done = Array.isArray(org.paidPayments) ? (org.paidPayments as string[]) : [];
  if (done.includes(p.id)) return "";
  const plan: Plan = pend.plan === "anual" ? "anual" : "mensal";
  const keys = Boolean(pend.keys);
  // Downsell do funil (R$ 197 no 1º mês): as próximas cobranças já vêm no valor cheio
  if (pend.promo && subId) await withOrg(MASTER_ORG_ID, () => updateSubscriptionValue(subId, PROMO_UP.then)).catch((e) => logActivity("admin", `⚠️ Não consegui mudar a assinatura de ${org.name} para ${brl(PROMO_UP.then)}: ${(e as Error).message}. Mude o valor no Asaas.`, "warn"));
  await applyPlan(orgId, tier, keys, org.sector);
  if (org.asaasSubId && org.asaasSubId !== subId) await withOrg(MASTER_ORG_ID, () => cancelSubscription(org.asaasSubId)).catch(() => {}); // encerra a assinatura antiga
  const expiresAt = new Date(Date.now() + PLAN_DAYS[plan] * 86400_000);
  await withSystem(() => prisma.organization.update({
    where: { id: orgId },
    data: {
      plan, expiresAt, status: "ACTIVE", blockedReason: "", asaasSubId: subId || org.asaasSubId, invoiceUrl: p.invoiceUrl ?? org.invoiceUrl, pendingUpgrade: {},
      paidPayments: [...done, p.id].slice(-50), lastPaymentId: p.id, lastPaymentAt: new Date(), lastPaymentMethod: p.billingType, lastPaymentValue: p.value,
      ...(org.paidAt ? {} : { paidAt: new Date() }), refundStatus: "", noticeAt: null,
    },
  }));
  const def = PLAN_BY_ID[tier];
  await notifyOrg(orgId, `🎉 Parabéns! Upgrade para o plano ${def.name} concluído`, `🎉 Parabéns! Upgrade confirmado! Sua conta ${org.name} agora está no plano ${def.name}${keys ? " (chaves de IA inclusas)" : ""}.\n\nLiberado: ${def.wa} WhatsApp${def.wa > 1 ? "s" : ""}, ${def.agents ? `${def.agents} agentes de IA` : "agentes ilimitados"} e todas as funções do plano.\nVálido até ${fmtDate(expiresAt)}.\n\nAcesse: ${appUrl()}/login`);
  return `🚀 Upgrade: ${org.name} → plano ${def.name} (${plan}, ${brl(p.value)})`;
}
