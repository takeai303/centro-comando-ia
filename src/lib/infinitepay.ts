// InfinitePay Checkout Integrado: links de pagamento, consulta de pagamento e webhook de venda aprovada.
// API pública: POST https://api.checkout.infinitepay.io/links e /payment_check (preços em centavos).
import crypto from "node:crypto";
import { prisma, logActivity } from "./db";
import { currentOrgId } from "./context";
import { getConfig, requireKeys, appUrl } from "./settings";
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
};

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
    webhook_url: `${appUrl()}/api/webhooks/infinitepay?org=${org}&sig=${webhookSig(org)}`,
    ...(customer ? { customer } : {}),
    ...(cfg.INFINITEPAY_API_KEY && input.maxInstallments ? { options: { assured_installments: false } } : {}),
  });
  const linkUrl = findUrl(data);
  const amount = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const order = await prisma.infinitePayOrder.create({
    data: { organizationId: org, orderNsu, description: input.description, amount, items, customer: customer ?? undefined, linkUrl, slug: data?.slug ?? data?.invoice_slug ?? null },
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
    const updated = await prisma.infinitePayOrder.update({
      where: { id: order.id },
      data: {
        status: "PAID", paidAmount: Number(data.paid_amount ?? data.amount ?? order.amount), installments: Number(data.installments ?? 1),
        captureMethod: data.capture_method ?? null, paidAt: new Date(),
        ...(hint?.transaction_nsu ? { transactionNsu: hint.transaction_nsu } : {}), ...(hint?.slug ? { slug: hint.slug } : {}),
      },
    });
    await logActivity("infinitepay", `💰 Venda aprovada: ${order.description} (${brl((updated.paidAmount ?? order.amount) / 100)})`);
    await alert(`Pagamento recebido na InfinitePay: ${brl((updated.paidAmount ?? order.amount) / 100)}`, "pagamento");
    return updated;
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
    methods: methods.map((m) => ({ method: m.captureMethod ?? "—", value: (m._sum.paidAmount ?? 0) / 100, count: m._count._all })),
  };
}
