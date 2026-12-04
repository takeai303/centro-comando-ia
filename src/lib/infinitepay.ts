// InfinitePay Checkout Integrado: links de pagamento, consulta de pagamento e webhook de venda aprovada.
// API pública: POST https://api.checkout.infinitepay.io/links e /payment_check (preços em centavos).
import crypto from "node:crypto";
import { prisma, logActivity } from "./db";
import { currentOrgId } from "./context";
import { getConfig, requireKeys, appUrl, getSetting, saveSettings } from "./settings";
import { alert } from "./crm";
import { brl } from "./format";

/* eslint-disable @typescript-eslint/no-explicit-any */
const BASE = "https://api.checkout.infinitepay.io";

async function ip(path: string, body: unknown) {
  const cfg = await getConfig();
  requireKeys(cfg, ["INFINITEPAY_HANDLE"], "InfinitePay");
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cfg.INFINITEPAY_API_KEY ? { "X-Api-Key": cfg.INFINITEPAY_API_KEY } : {}) },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const text = await res.text();
  let data: any = {};
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) throw new Error(`InfinitePay (HTTP ${res.status}): ${data?.message ?? data?.error ?? data?.raw ?? res.statusText}`);
  return { data, cfg };
}

export function webhookSig(org: string) {
  return crypto.createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`ip:${org}`).digest("hex").slice(0, 32);
}

function findUrl(d: any): string | undefined {
  for (const k of ["url", "link", "checkout_url", "payment_url", "short_url"]) if (typeof d?.[k] === "string") return d[k];
  for (const v of Object.values(d ?? {})) {
    if (typeof v === "string" && /^https?:\/\//.test(v)) return v;
    if (v && typeof v === "object") { const u = findUrl(v); if (u) return u; }
  }
  return undefined;
}

export type LinkInput = {
  description: string;
  items?: { description: string; quantity: number; price: number }[]; // price em reais
  value?: number; // reais (atalho p/ 1 item)
  customer?: { name?: string; email?: string; phone_number?: string };
  maxInstallments?: number;
  sellerId?: string | null;
};

// URL pública do webhook (Netlify Function) – cada link leva a org e uma assinatura HMAC
export function webhookUrl(org: string) {
  return `${appUrl()}/.netlify/functions/infinitepay-webhook?org=${org}&sig=${webhookSig(org)}`;
}

// ---------- Forma de pagamento, taxas e comissão ----------
export type MethodKind = "pix" | "debito" | "credito" | "outro";
export function methodKind(m?: string | null): MethodKind {
  const s = (m ?? "").toLowerCase();
  if (s.includes("pix")) return "pix";
  if (s.includes("deb") || s.includes("déb")) return "debito";
  if (s.includes("cred") || s.includes("créd") || s.includes("card") || s.includes("cart")) return "credito";
  return "outro";
}
export const METHOD_LABEL: Record<MethodKind, string> = { pix: "Pix", debito: "Cartão de Débito", credito: "Cartão de Crédito", outro: "Outro" };

export async function feeFor(method: string | null | undefined, grossCents: number) {
  const cfg = await getConfig();
  const k = methodKind(method);
  const pct = Number((k === "pix" ? cfg.INFINITEPAY_FEE_PIX : k === "debito" ? cfg.INFINITEPAY_FEE_DEBIT : k === "credito" ? cfg.INFINITEPAY_FEE_CREDIT : "0")?.replace(",", ".") || 0);
  return Math.round((grossCents * (Number.isFinite(pct) ? pct : 0)) / 100);
}

// Marca uma venda como PAGA (webhook, sincronização do app, conferência manual) e dispara o "ka-ching"
export async function markPaid(orderId: string, d: { paidAmount?: number; method?: string | null; installments?: number; transactionNsu?: string | null; slug?: string | null; receiptUrl?: string | null }) {
  const order = await prisma.infinitePayOrder.findUnique({ where: { id: orderId } });
  if (!order) throw new Error("Pedido não encontrado.");
  if (order.status === "PAID") return order;
  const paid = Number(d.paidAmount) > 0 ? Math.round(Number(d.paidAmount)) : order.amount;
  const method = d.method ?? order.captureMethod;
  const fee = order.feeAmount ?? (await feeFor(method, paid));
  const updated = await prisma.infinitePayOrder.update({
    where: { id: order.id },
    data: {
      status: "PAID", paidAmount: paid, captureMethod: method ?? null, installments: d.installments ?? order.installments ?? 1, paidAt: new Date(),
      feeAmount: fee, netAmount: order.netAmount ?? paid - fee,
      transactionNsu: d.transactionNsu ?? order.transactionNsu, slug: d.slug ?? order.slug, receiptUrl: d.receiptUrl ?? order.receiptUrl,
    },
  });
  await alert(`Venda aprovada: ${brl(paid / 100)}${order.description ? ` – ${order.description}` : ""}`, "pagamento");
  return updated;
}

export async function createCheckoutLink(input: LinkInput) {
  const items = (input.items?.length ? input.items : [{ description: input.description, quantity: 1, price: Number(input.value) }])
    .map((i) => ({ description: i.description || input.description, quantity: Math.max(1, Number(i.quantity) || 1), price: Math.round(Number(i.price) * 100) }));
  if (!items.length || items.some((i) => !i.price || i.price < 100)) throw new Error("Informe um valor de pelo menos R$ 1,00.");
  const org = currentOrgId();
  const orderNsu = `drb-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`;
  const cfg = await getConfig();
  const customer = input.customer && Object.values(input.customer).some(Boolean)
    ? { ...input.customer, ...(input.customer.phone_number ? { phone_number: `+${input.customer.phone_number.replace(/\D/g, "")}` } : {}) }
    : undefined;
  const { data } = await ip("/links", {
    handle: cfg.INFINITEPAY_HANDLE.replace(/^\$/, ""),
    items,
    order_nsu: orderNsu,
    ...(cfg.INFINITEPAY_REDIRECT_URL ? { redirect_url: cfg.INFINITEPAY_REDIRECT_URL } : {}),
    webhook_url: webhookUrl(org),
    ...(customer ? { customer } : {}),
    ...(cfg.INFINITEPAY_API_KEY && input.maxInstallments ? { options: { assured_installments: false } } : {}),
  });
  const linkUrl = findUrl(data);
  const amount = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const seller = input.sellerId ? await prisma.seller.findUnique({ where: { id: input.sellerId } }) : null;
  const order = await prisma.infinitePayOrder.create({
    data: {
      organizationId: org, orderNsu, description: input.description, amount, items, customer: customer ?? undefined, linkUrl, slug: data?.slug ?? data?.invoice_slug ?? null,
      source: "link", customerName: customer?.name ?? "", sellerId: seller?.id ?? null, commissionPct: seller ? seller.commissionPct : null,
    },
  });
  await logActivity("infinitepay", `Link criado: ${input.description} (${brl(amount / 100)})`);
  return order;
}

// Consulta /payment_check e atualiza o pedido
export async function checkOrder(orderId: string, hint?: { transaction_nsu?: string; slug?: string }) {
  const order = await prisma.infinitePayOrder.findUnique({ where: { id: orderId } });
  if (!order) throw new Error("Pedido não encontrado.");
  const cfg = await getConfig();
  const { data } = await ip("/payment_check", {
    handle: cfg.INFINITEPAY_HANDLE.replace(/^\$/, ""),
    order_nsu: order.orderNsu,
    ...(hint?.transaction_nsu || order.transactionNsu ? { transaction_nsu: hint?.transaction_nsu ?? order.transactionNsu } : {}),
    ...(hint?.slug || order.slug ? { slug: hint?.slug ?? order.slug } : {}),
  });
  if (data?.paid && order.status !== "PAID") {
    return markPaid(order.id, {
      paidAmount: Number(data.paid_amount ?? data.amount ?? order.amount), method: data.capture_method ?? null, installments: Number(data.installments ?? 1),
      transactionNsu: hint?.transaction_nsu ?? null, slug: hint?.slug ?? null,
    });
  }
  return order;
}

export async function infinitePaySummary() {
  const organizationId = currentOrgId();
  const now = new Date();
  const day = new Date(now); day.setHours(0, 0, 0, 0);
  const month = new Date(now.getFullYear(), now.getMonth(), 1);
  const year = new Date(now.getFullYear(), 0, 1);
  const sum = async (from?: Date) => {
    const r = await prisma.infinitePayOrder.aggregate({ where: { organizationId, status: "PAID", ...(from ? { paidAt: { gte: from } } : {}) }, _sum: { paidAmount: true }, _count: { _all: true } });
    return { value: (r._sum.paidAmount ?? 0) / 100, count: r._count._all };
  };
  const pending = await prisma.infinitePayOrder.aggregate({ where: { organizationId, status: "PENDING" }, _sum: { amount: true }, _count: { _all: true } });
  const methods = await prisma.infinitePayOrder.groupBy({ by: ["captureMethod"], where: { organizationId, status: "PAID" }, _sum: { paidAmount: true }, _count: { _all: true } });
  return {
    today: await sum(day), month: await sum(month), year: await sum(year), all: await sum(),
    pending: { value: (pending._sum.amount ?? 0) / 100, count: pending._count._all },
    methods: Object.values(methods.reduce((acc, m) => {
      const k = methodKind(m.captureMethod);
      const cur = acc[k] ?? { method: k === "outro" ? (m.captureMethod ?? "—") : k, value: 0, count: 0 };
      cur.value += (m._sum.paidAmount ?? 0) / 100; cur.count += m._count._all;
      acc[k] = cur;
      return acc;
    }, {} as Record<string, { method: string; value: number; count: number }>)),
  };
}

// ---------- Sincronização com o app/maquininha (notificações do celular) ----------
// Token no formato <orgId>.<aleatório> para a função pública achar a organização.
export async function getSyncToken(create = true) {
  let t = await getSetting("INFINITEPAY_SYNC_TOKEN");
  if (!t && create) {
    t = `${currentOrgId()}.${crypto.randomBytes(18).toString("base64url")}`;
    await saveSettings({ INFINITEPAY_SYNC_TOKEN: t });
  }
  return t;
}
export async function rotateSyncToken() {
  await saveSettings({ INFINITEPAY_SYNC_TOKEN: `${currentOrgId()}.${crypto.randomBytes(18).toString("base64url")}` });
  return getSyncToken(false);
}

// "R$ 1.234,56" / "150,00" / 150 → centavos
export function parseBRL(v: unknown): number {
  if (typeof v === "number") return Math.round(v * 100);
  const s = String(v ?? "");
  const m = s.match(/R\$\s*([\d.]+(?:,\d{1,2})?)/i) ?? s.match(/(\d{1,3}(?:\.\d{3})*,\d{2})/) ?? s.match(/(\d+(?:[.,]\d{1,2})?)/);
  if (!m) return 0;
  let n = m[1];
  if (n.includes(",")) n = n.replace(/\./g, "").replace(",", ".");
  const f = Number(n);
  return Number.isFinite(f) ? Math.round(f * 100) : 0;
}

// Notificações que NÃO são entrada de dinheiro (Pix enviado, pagamento de conta...) são ignoradas
export function isOutgoing(texto: string) {
  const t = texto.toLowerCase();
  if (/receb|venda|aprovad|entrou|caiu|cr[ée]dito em conta|pagamento de .* aprovado/.test(t)) return false;
  return /enviad|voc[êe] pagou|transferiu para|pagamento (efetuado|realizado)|sa[ií]da|boleto pago|compra no cart[ãa]o/.test(t);
}

export async function registerAppSale(texto: string, valor?: number) {
  const organizationId = currentOrgId();
  if (isOutgoing(texto)) return { order: null, duplicated: false, ignored: true };
  const cents = Number(valor) > 0 ? Math.round(Number(valor) * 100) : parseBRL(texto);
  if (!cents) throw new Error("Não encontrei o valor na notificação.");
  // Evita duplicar a mesma notificação (o celular às vezes dispara duas vezes)
  const ref = "app:" + crypto.createHash("sha1").update(`${texto.trim()}|${cents}|${Math.floor(Date.now() / 120_000)}`).digest("hex").slice(0, 24);
  const exists = await prisma.infinitePayOrder.findFirst({ where: { organizationId, externalRef: ref } });
  if (exists) return { order: exists, duplicated: true, ignored: false };
  const method = /pix/i.test(texto) ? "pix" : /d[ée]bito/i.test(texto) ? "debit_card" : /cr[ée]dito|parcel/i.test(texto) ? "credit_card" : /boleto/i.test(texto) ? "boleto" : null;
  const order = await prisma.infinitePayOrder.create({
    data: {
      organizationId, orderNsu: `app-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`, description: "App/Maquininha InfinitePay",
      amount: cents, items: [{ description: texto.slice(0, 200), quantity: 1, price: cents }], source: "app", externalRef: ref, captureMethod: method,
    },
  });
  return { order: await markPaid(order.id, { paidAmount: cents, method }), duplicated: false, ignored: false };
}

// Venda lançada manualmente (dinheiro, maquininha sem automação, etc.)
export async function registerManualSale(d: { valor: number; forma?: string; descricao?: string; data?: string; sellerId?: string | null }) {
  const organizationId = currentOrgId();
  const cents = Math.round(Number(d.valor) * 100);
  if (!(cents >= 1)) throw new Error("Informe o valor.");
  const seller = d.sellerId ? await prisma.seller.findUnique({ where: { id: d.sellerId } }) : null;
  const when = d.data ? new Date(`${d.data}T12:00:00-03:00`) : new Date();
  const order = await prisma.infinitePayOrder.create({
    data: {
      organizationId, orderNsu: `man-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`, description: d.descricao || "Venda manual",
      customerName: d.descricao ?? "", amount: cents, items: [], source: "manual", captureMethod: d.forma || null, createdAt: when,
      sellerId: seller?.id ?? null, commissionPct: seller ? seller.commissionPct : null,
    },
  });
  const paid = await markPaid(order.id, { paidAmount: cents, method: d.forma || null });
  if (d.data) await prisma.infinitePayOrder.update({ where: { id: order.id }, data: { paidAt: when } });
  return paid;
}
