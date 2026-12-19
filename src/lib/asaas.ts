import { currentOrgId } from "./context";
// Integração Asaas API v3 (Sandbox e Produção) via REST, header access_token
import { getConfig, requireKeys } from "./settings";
import { prisma } from "./db";

/* eslint-disable @typescript-eslint/no-explicit-any */

export const ASAAS_URLS = {
  production: "https://api.asaas.com/v3",
  sandbox: "https://api-sandbox.asaas.com/v3", // (antigo: https://sandbox.asaas.com/api/v3)
};

async function asaas(path: string, init: { method?: string; body?: unknown; query?: Record<string, string | number | undefined> } = {}) {
  const cfg = await getConfig();
  requireKeys(cfg, ["ASAAS_API_KEY"], "Asaas");
  const base = process.env.DRB_TEST_ASAAS_URL || (cfg.ASAAS_ENV === "production" ? ASAAS_URLS.production : ASAAS_URLS.sandbox);
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(init.query ?? {})) if (v !== undefined && v !== "") qs.set(k, String(v));
  const res = await fetch(`${base}${path}${qs.size ? `?${qs}` : ""}`, {
    method: init.method ?? "GET",
    headers: { access_token: cfg.ASAAS_API_KEY, "Content-Type": "application/json", "User-Agent": "centro-comando-ia" },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.errors?.map((e: any) => e.description).join("; ") || res.statusText;
    throw new Error(`Asaas (${res.status}): ${msg}`);
  }
  return data;
}

export type AsaasPayment = {
  id: string;
  customer: string;
  value: number;
  netValue?: number;
  billingType: string;
  status: string;
  dueDate: string;
  paymentDate?: string | null;
  clientPaymentDate?: string | null;
  invoiceUrl?: string;
  bankSlipUrl?: string;
  description?: string;
  dateCreated?: string;
};

export async function testAsaas() {
  const b = await asaas("/finance/balance");
  const cfg = await getConfig();
  return `Conectado (${cfg.ASAAS_ENV === "production" ? "Produção" : "Sandbox"}) — saldo R$ ${Number(b.balance ?? 0).toFixed(2)}`;
}

export async function getBalance(): Promise<number> {
  const b = await asaas("/finance/balance");
  return Number(b.balance ?? 0);
}

export async function listPayments(query: Record<string, string | number | undefined> = {}) {
  const d = await asaas("/payments", { query: { limit: 50, ...query } });
  return { data: (d.data ?? []) as AsaasPayment[], totalCount: Number(d.totalCount ?? 0), hasMore: Boolean(d.hasMore) };
}

async function listAll(query: Record<string, string | number | undefined>, max = 500) {
  const out: AsaasPayment[] = [];
  let offset = 0;
  while (out.length < max) {
    const page = await listPayments({ ...query, limit: 100, offset });
    out.push(...page.data);
    if (!page.hasMore) break;
    offset += 100;
  }
  return out;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

// Estatísticas agregadas do Asaas (GET /finance/payment/statistics)
export async function paymentStatistics(query: Record<string, string | number | undefined>) {
  const d = await asaas("/finance/payment/statistics", { query });
  return { quantity: Number(d.quantity ?? 0), value: Number(d.value ?? 0), netValue: Number(d.netValue ?? 0) };
}

// Total recebido (RECEIVED + CONFIRMED + RECEIVED_IN_CASH) para o período
async function receivedTotal(query: Record<string, string>) {
  const parts = await Promise.all(["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"].map((status) => paymentStatistics({ ...query, status })));
  return parts.reduce((a, b) => ({ quantity: a.quantity + b.quantity, value: a.value + b.value, netValue: a.netValue + b.netValue }), { quantity: 0, value: 0, netValue: 0 });
}

export async function financeSummary() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1); // 12 meses (gráfico de faturamento)

  const [balance, pending, overdue, receivedHist, confirmedMonth] = await Promise.all([
    getBalance(),
    listAll({ status: "PENDING" }, 300),
    listAll({ status: "OVERDUE" }, 300),
    listAll({ status: "RECEIVED", "paymentDate[ge]": iso(sixMonthsAgo) }, 2000),
    listAll({ status: "CONFIRMED", "paymentDate[ge]": iso(monthStart) }, 300),
  ]);

  const receivedMonth = receivedHist.filter((p) => (p.paymentDate ?? "") >= iso(monthStart));
  const months: { label: string; key: string; received: number; expected: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: iso(d).slice(0, 7), label: d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""), received: 0, expected: 0 });
  }
  for (const p of receivedHist) {
    const m = months.find((x) => x.key === (p.paymentDate ?? "").slice(0, 7));
    if (m) m.received += p.value;
  }
  for (const p of confirmedMonth) { const m = months[months.length - 1]; m.received += p.value; }
  for (const p of [...pending, ...overdue]) {
    const m = months.find((x) => x.key === p.dueDate.slice(0, 7));
    if (m) m.expected += p.value;
  }

  const sum = (l: AsaasPayment[]) => l.reduce((s, p) => s + Number(p.value || 0), 0);
  const yearStart = `${now.getFullYear()}-01-01`;
  const [year, all] = await Promise.all([
    receivedTotal({ "paymentDate[ge]": yearStart }).catch(() => null),
    receivedTotal({}).catch(() => null),
  ]);
  return {
    receivedYear: year?.value ?? null,
    receivedYearCount: year?.quantity ?? null,
    receivedAll: all?.value ?? null,
    receivedAllCount: all?.quantity ?? null,
    balance,
    receivedMonth: sum(receivedMonth) + sum(confirmedMonth),
    receivedCount: receivedMonth.length + confirmedMonth.length,
    pendingTotal: sum(pending),
    pendingCount: pending.length,
    overdueTotal: sum(overdue),
    overdueCount: overdue.length,
    cashflow: months.slice(-6),
    growth: months.map(({ key, label, received }) => ({ key, label, value: received })),
  };
}

export type CustomerInput = { name: string; cpfCnpj: string; email?: string; mobilePhone?: string };

export async function listCustomers(name?: string) {
  const d = await asaas("/customers", { query: { limit: 50, name } });
  return (d.data ?? []) as { id: string; name: string; email?: string; cpfCnpj?: string; mobilePhone?: string }[];
}

export async function findOrCreateCustomer(c: CustomerInput) {
  const cpf = c.cpfCnpj.replace(/\D/g, "");
  if (cpf) {
    const found = await asaas("/customers", { query: { cpfCnpj: cpf } });
    if (found.data?.[0]) return found.data[0] as { id: string; name: string; email?: string };
  }
  return (await asaas("/customers", { method: "POST", body: { name: c.name, cpfCnpj: cpf, email: c.email || undefined, mobilePhone: c.mobilePhone?.replace(/\D/g, "") || undefined } })) as { id: string; name: string; email?: string };
}

export type ChargeInput = {
  customerId: string;
  billingType: "PIX" | "BOLETO" | "CREDIT_CARD" | "UNDEFINED";
  value: number;
  dueDate: string; // YYYY-MM-DD
  description?: string;
  installmentCount?: number; // parcelamento (boleto/cartão)
  discountValue?: number; // desconto até o vencimento
  discountType?: "FIXED" | "PERCENTAGE";
  interestPercent?: number; // juros ao mês (%)
  finePercent?: number; // multa por atraso (%)
  externalReference?: string;
};

// Formas aceitas: somente Pix e cartão de crédito (boleto e "cliente escolhe" viram Pix)
const onlyPixCard = (t: string) => (t === "CREDIT_CARD" ? "CREDIT_CARD" : "PIX");

export async function createCharge(input: ChargeInput) {
  input = { ...input, billingType: onlyPixCard(input.billingType) };
  const p = (await asaas("/payments", {
    method: "POST",
    body: {
      customer: input.customerId,
      billingType: input.billingType,
      dueDate: input.dueDate,
      description: input.description,
      ...(input.externalReference ? { externalReference: input.externalReference } : {}),
      ...(input.installmentCount && input.installmentCount > 1
        ? { installmentCount: input.installmentCount, totalValue: input.value }
        : { value: input.value }),
      ...(input.discountValue ? { discount: { value: input.discountValue, dueDateLimitDays: 0, type: input.discountType ?? "FIXED" } } : {}),
      ...(input.interestPercent ? { interest: { value: input.interestPercent } } : {}),
      ...(input.finePercent ? { fine: { value: input.finePercent, type: "PERCENTAGE" } } : {}),
    },
  })) as AsaasPayment;
  const details = await paymentDetails(p.id, p);
  await mirrorPayment(p).catch(() => {});
  return details;
}

export async function paymentDetails(id: string, known?: AsaasPayment) {
  const p = known ?? ((await asaas(`/payments/${id}`)) as AsaasPayment);
  const out: { payment: AsaasPayment; pix?: { encodedImage: string; payload: string; expirationDate?: string }; boletoCode?: string } = { payment: p };
  if (p.billingType === "PIX" || p.billingType === "UNDEFINED") {
    try {
      out.pix = await asaas(`/payments/${id}/pixQrCode`);
    } catch {
      /* PIX indisponível (ex.: conta sem chave PIX) */
    }
  }
  if (p.billingType === "BOLETO") {
    try {
      out.boletoCode = (await asaas(`/payments/${id}/identificationField`)).identificationField;
    } catch {
      /* ignore */
    }
  }
  return out;
}

export async function cancelCharge(id: string) {
  return asaas(`/payments/${id}`, { method: "DELETE" });
}

export async function mirrorPayment(p: AsaasPayment, customerName?: string) {
  await prisma.payment.upsert({
    where: { id: p.id },
    create: {
      organizationId: currentOrgId(),
      id: p.id,
      customerId: p.customer,
      customer: customerName ?? "",
      value: Number(p.value),
      netValue: p.netValue ?? null,
      billingType: p.billingType,
      status: p.status,
      dueDate: p.dueDate,
      paymentDate: p.paymentDate ?? p.clientPaymentDate ?? null,
      invoiceUrl: p.invoiceUrl ?? null,
      description: p.description ?? null,
    },
    update: {
      status: p.status,
      value: Number(p.value),
      netValue: p.netValue ?? null,
      paymentDate: p.paymentDate ?? p.clientPaymentDate ?? null,
      invoiceUrl: p.invoiceUrl ?? null,
      ...(customerName ? { customer: customerName } : {}),
    },
  });
}

// ---------------- Operações de cobrança ----------------
export const refundCharge = (id: string, value?: number, description?: string) =>
  asaas(`/payments/${id}/refund`, { method: "POST", body: { ...(value ? { value } : {}), description } });

export const receiveInCash = (id: string, value: number, paymentDate: string) =>
  asaas(`/payments/${id}/receiveInCash`, { method: "POST", body: { paymentDate, value, notifyCustomer: false } });

export const restoreCharge = (id: string) => asaas(`/payments/${id}/restore`, { method: "POST" });

// ---------------- Assinaturas ----------------
export type SubscriptionInput = { customerId: string; billingType: ChargeInput["billingType"]; value: number; nextDueDate: string; cycle: string; description?: string; externalReference?: string; split?: AsaasSplit[]; creditCardToken?: string; remoteIp?: string; successUrl?: string };
export async function listSubscriptions() {
  return ((await asaas("/subscriptions", { query: { limit: 100 } })).data ?? []) as any[]; // eslint-disable-line @typescript-eslint/no-explicit-any
}
// Assinatura no Pix sempre com Pix Automático (o cliente autoriza uma vez e o débito é mensal, sem esquecer de pagar).
// Se a conta ou a assinatura não estiverem aptas, o Asaas recusa o modo explícito: cria de novo sem ele para não perder a venda.
export async function createSubscription(s: SubscriptionInput) {
  // Depois de pagar, o Asaas volta o cliente sozinho para o nosso site (só funciona se o domínio for o mesmo cadastrado na conta Asaas;
  // se o Asaas recusar, cria a assinatura sem a volta automática para não perder a venda)
  if (s.successUrl) {
    const { successUrl, ...rest } = s;
    // O Asaas só aceita a volta para o domínio cadastrado na conta: tenta o domínio novo e, se recusar, o endereço antigo
    // da Railway (que redireciona para o domínio novo em /pagamento-ok)
    const alt = process.env.RAILWAY_PUBLIC_DOMAIN ? successUrl.replace(/^https?:\/\/[^/]+/, `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`) : "";
    for (const url of [successUrl, alt].filter((x, i, a) => x && a.indexOf(x) === i)) {
      try { return await createSubscriptionRaw(rest, { successUrl: url, autoRedirect: true }); }
      catch (e) { if (!/callback|successurl|dom[ií]nio|url/i.test(String((e as Error).message))) throw e; console.warn("[asaas] volta automática recusada:", url, (e as Error).message); }
    }
    return createSubscriptionRaw(rest);
  }
  return createSubscriptionRaw(s);
}
async function createSubscriptionRaw(s: SubscriptionInput, callback?: { successUrl: string; autoRedirect: boolean }) {
  const billingType = onlyPixCard(s.billingType);
  const body = { ...(callback ? { callback } : {}), customer: s.customerId, billingType, value: s.value, nextDueDate: s.nextDueDate, cycle: s.cycle, description: s.description, externalReference: s.externalReference, ...(s.split?.length ? { split: s.split } : {}), ...(s.creditCardToken ? { creditCardToken: s.creditCardToken, remoteIp: s.remoteIp } : {}) };
  if (billingType !== "PIX") return asaas("/subscriptions", { method: "POST", body });
  try {
    return await asaas("/subscriptions", { method: "POST", body: { ...body, pixAutomaticAuthorizationMode: "OPTIONAL" } });
  } catch (e) {
    if (!/\(400\)/.test(String((e as Error).message))) throw e;
    console.warn("[asaas] Pix Automático indisponível para esta assinatura, criando como Pix comum:", (e as Error).message);
    return asaas("/subscriptions", { method: "POST", body });
  }
}
// Split (repasse automático) para a carteira de um vendedor/afiliado
export type AsaasSplit = { walletId: string; percentualValue: number };
// Ativa/atualiza o split de uma assinatura existente (vale para as próximas cobranças)
export const updateSubscriptionSplit = (id: string, split: AsaasSplit[]) => asaas(`/subscriptions/${id}`, { method: "POST", body: { split, updatePendingPayments: true } });
// Muda o valor da assinatura a partir das próximas cobranças (ex.: oferta de R$ 37 no 1º mês → R$ 97)
export const updateSubscriptionValue = (id: string, value: number) => asaas(`/subscriptions/${id}`, { method: "POST", body: { value, updatePendingPayments: true } });
// Wallet ID da própria conta (para nunca fazer split para a Matriz)
export async function ownWalletId() {
  const d = await asaas("/wallets");
  return String(d?.data?.[0]?.id ?? d?.id ?? "");
}
export const cancelSubscription = (id: string) => asaas(`/subscriptions/${id}`, { method: "DELETE" });
// Estorno total de uma cobrança recebida/confirmada (precisa de saldo na conta Asaas)
// Todo estorno pedido pelo painel fica registrado: a validação de saque via webhook aprova sozinha (sem token no app do banco)
export async function refundPayment(id: string, description = "Garantia de 7 dias") {
  const orgId = currentOrgId();
  await prisma.webhookEvent.create({ data: { organizationId: orgId, source: "PANEL", event: "REFUND_REQ", payload: { payment: id, description } } }).catch(() => {});
  return asaas(`/payments/${id}/refund`, { method: "POST", body: { description } });
}

// ---------------- Links de pagamento ----------------
export type PaymentLinkInput = { name: string; description?: string; value?: number; billingType: string; chargeType: "DETACHED" | "RECURRENT" | "INSTALLMENT"; dueDateLimitDays?: number; maxInstallmentCount?: number; subscriptionCycle?: string };
export async function listPaymentLinks() {
  return ((await asaas("/paymentLinks", { query: { limit: 100 } })).data ?? []) as any[]; // eslint-disable-line @typescript-eslint/no-explicit-any
}
export const createPaymentLink = (l: PaymentLinkInput) =>
  asaas("/paymentLinks", {
    method: "POST",
    body: {
      name: l.name, description: l.description, value: l.value || undefined, billingType: onlyPixCard(l.billingType), chargeType: l.chargeType,
      dueDateLimitDays: l.dueDateLimitDays ?? 3,
      ...(l.chargeType === "INSTALLMENT" ? { maxInstallmentCount: l.maxInstallmentCount ?? 12 } : {}),
      ...(l.chargeType === "RECURRENT" ? { subscriptionCycle: l.subscriptionCycle ?? "MONTHLY" } : {}),
    },
  });
export const deletePaymentLink = (id: string) => asaas(`/paymentLinks/${id}`, { method: "DELETE" });

// ---------------- Notas fiscais (NFS-e) ----------------
export type InvoiceInput = {
  payment?: string; customer?: string; serviceDescription: string; observations?: string; value: number; deductions?: number;
  effectiveDate: string; municipalServiceId?: string; municipalServiceCode?: string; municipalServiceName: string;
  iss?: number; retainIss?: boolean;
};
export async function listInvoices(status?: string) {
  return ((await asaas("/invoices", { query: { limit: 100, status } })).data ?? []) as any[]; // eslint-disable-line @typescript-eslint/no-explicit-any
}
export const scheduleInvoice = (i: InvoiceInput) =>
  asaas("/invoices", {
    method: "POST",
    body: {
      ...(i.payment ? { payment: i.payment } : { customer: i.customer }),
      serviceDescription: i.serviceDescription, observations: i.observations || "", value: i.value, deductions: i.deductions ?? 0,
      effectiveDate: i.effectiveDate,
      ...(i.municipalServiceId ? { municipalServiceId: i.municipalServiceId } : { municipalServiceCode: i.municipalServiceCode }),
      municipalServiceName: i.municipalServiceName,
      taxes: { retainIss: Boolean(i.retainIss), iss: i.iss ?? 0, cofins: 0, csll: 0, inss: 0, ir: 0, pis: 0 },
    },
  });
export const authorizeInvoice = (id: string) => asaas(`/invoices/${id}/authorize`, { method: "POST" });
export const cancelInvoice = (id: string) => asaas(`/invoices/${id}/cancel`, { method: "POST" });
export async function municipalServices(description?: string) {
  return ((await asaas("/invoices/municipalServices", { query: { description, limit: 50 } })).data ?? []) as { id: string; description: string; issTax?: number }[];
}
export async function fiscalInfo() {
  try {
    return await asaas("/fiscalInfo");
  } catch {
    return null; // conta sem configuração fiscal
  }
}

// ---------------- Extrato e transferências ----------------
export async function financialTransactions(startDate: string, finishDate: string) {
  return ((await asaas("/financialTransactions", { query: { startDate, finishDate, limit: 100 } })).data ?? []) as any[]; // eslint-disable-line @typescript-eslint/no-explicit-any
}
export async function listTransfers() {
  return ((await asaas("/transfers", { query: { limit: 50 } })).data ?? []) as any[]; // eslint-disable-line @typescript-eslint/no-explicit-any
}
export const pixTransfer = (t: { value: number; pixAddressKey: string; pixAddressKeyType: string; description?: string }) =>
  asaas("/transfers", { method: "POST", body: { value: t.value, pixAddressKey: t.pixAddressKey, pixAddressKeyType: t.pixAddressKeyType, description: t.description, operationType: "PIX" } });

export const createCustomer = (c: CustomerInput) => findOrCreateCustomer(c);
export const deleteCustomer = (id: string) => asaas(`/customers/${id}`, { method: "DELETE" });

// Cobranças geradas por uma assinatura (a 1ª traz o invoiceUrl para o cliente pagar)
export async function subscriptionPayments(id: string) {
  return ((await asaas(`/subscriptions/${id}/payments`, { query: { limit: 10 } })).data ?? []) as AsaasPayment[];
}

// ---------------- Nota fiscal automática ----------------
// Ligada por padrão na Matriz (só desliga se escolher "off"); nos clientes, só quando eles ligam.
export const nfAutoOn = (cfg: Record<string, string>) => cfg.NF_AUTO === "on" || (currentOrgId() === "org_matriz" && cfg.NF_AUTO !== "off");

// Serviço da nota: o escolhido no Financeiro; se ninguém escolheu, procura "licenciamento de software" (código 1.05) na prefeitura
async function nfService(cfg: Record<string, string>) {
  if (cfg.NF_SERVICE_NAME && (cfg.NF_SERVICE_ID || cfg.NF_SERVICE_CODE)) return { id: cfg.NF_SERVICE_ID || undefined, code: cfg.NF_SERVICE_ID ? undefined : cfg.NF_SERVICE_CODE, name: cfg.NF_SERVICE_NAME, iss: Number(String(cfg.NF_ISS || "0").replace(",", ".")) || 0 };
  for (const q of ["1.05", "licenciamento", "software", "programas de computa"]) {
    const list = await municipalServices(q).catch(() => []);
    if (list[0]) return { id: list[0].id, code: undefined, name: list[0].description, iss: Number(list[0].issTax ?? 0) || 0 };
  }
  return { id: undefined, code: "1.05", name: "Licenciamento ou cessão de direito de uso de programas de computação", iss: 0 };
}

// Pagamento confirmado → agenda a NFS-e para hoje (o Asaas emite sozinho)
export async function autoInvoice(p: { id: string; value: number; description?: string | null }) {
  const cfg = await getConfig();
  if (!nfAutoOn(cfg)) return "";
  const sv = await nfService(cfg);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const inv = await scheduleInvoice({
    payment: p.id,
    serviceDescription: String(p.description || cfg.BUSINESS_NAME || "Prestação de serviços").slice(0, 250),
    observations: "Nota fiscal emitida automaticamente.",
    value: p.value, effectiveDate: today,
    municipalServiceId: sv.id, municipalServiceCode: sv.code, municipalServiceName: sv.name, iss: sv.iss,
  });
  return `🧾 Nota fiscal automática agendada para hoje (${inv?.id ?? ""}) – serviço: ${sv.name}.`;
}

export async function getCustomer(id: string) {
  return (await asaas(`/customers/${id}`)) as { id: string; name: string; email?: string; mobilePhone?: string; phone?: string };
}

// Faturamento por período: "12m" (últimos 12 meses), "ano:2026" (meses de um ano) ou "tudo" (por ano)
export async function revenueSeries(period: string) {
  const now = new Date();
  const M = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const key = (d: string) => d.slice(0, 7);
  let from: Date, to: Date | null = null;
  const yr = /^ano:(\d{4})$/.exec(period)?.[1];
  if (period === "tudo") from = new Date(2015, 0, 1);
  else if (yr) { from = new Date(Number(yr), 0, 1); to = new Date(Number(yr), 11, 31); }
  else from = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const q = { "paymentDate[ge]": iso(from), ...(to ? { "paymentDate[le]": iso(to) } : {}) };
  const [rec, conf] = await Promise.all([listAll({ status: "RECEIVED", ...q }, 5000), listAll({ status: "CONFIRMED", ...q }, 500)]);
  const pays = [...rec, ...conf].map((p) => ({ d: p.paymentDate || p.clientPaymentDate || p.dueDate || "", v: Number(p.value) || 0 })).filter((p) => p.d);
  let pts: { key: string; label: string; value: number }[] = [];
  if (period === "tudo") {
    const years = pays.map((p) => Number(p.d.slice(0, 4)));
    const first = years.length ? Math.min(...years) : now.getFullYear();
    for (let y = first; y <= now.getFullYear(); y++) pts.push({ key: String(y), label: String(y), value: 0 });
    for (const p of pays) { const m = pts.find((x) => x.key === p.d.slice(0, 4)); if (m) m.value += p.v; }
  } else {
    const start = yr ? new Date(Number(yr), 0, 1) : from;
    for (let i = 0; i < 12; i++) { const d = new Date(start.getFullYear(), start.getMonth() + i, 1); pts.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: M[d.getMonth()] + (yr || d.getMonth() ? "" : `/${String(d.getFullYear()).slice(2)}`), value: 0 }); }
    for (const p of pays) { const m = pts.find((x) => x.key === key(p.d)); if (m) m.value += p.v; }
  }
  pts = pts.map((p) => ({ ...p, value: Math.round(p.value * 100) / 100 }));
  const firstYear = pays.length ? Math.min(...pays.map((p) => Number(p.d.slice(0, 4)))) : now.getFullYear();
  return { period, points: pts, years: Array.from({ length: now.getFullYear() - firstYear + 1 }, (_, i) => now.getFullYear() - i) };
}

// Guarda o cartão no Asaas (token) sem cobrar agora: usado no teste grátis, a 1ª cobrança vem no fim do teste
export type CardInput = { holderName: string; number: string; expiryMonth: string; expiryYear: string; ccv: string };
export async function tokenizeCard(customerId: string, card: CardInput, holder: { name: string; email: string; cpfCnpj: string; postalCode: string; addressNumber: string; phone: string }, remoteIp: string) {
  const r = await asaas("/creditCard/tokenizeCreditCard", { method: "POST", body: { customer: customerId, creditCard: card, creditCardHolderInfo: { ...holder, mobilePhone: holder.phone }, remoteIp } });
  if (!r?.creditCardToken) throw new Error("O cartão não foi aceito. Confira os dados ou use outro cartão.");
  return { token: String(r.creditCardToken), last4: String(r.creditCardNumber ?? "").slice(-4), brand: String(r.creditCardBrand ?? "") };
}
