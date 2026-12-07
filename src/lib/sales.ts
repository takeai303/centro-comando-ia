// Vendas externas (Hotmart & PerfectPay) + faturamento e comissão por vendedor (Asaas, InfinitePay, Hotmart e PerfectPay)
import { productPayUrl } from "./checkout";
import crypto from "node:crypto";
import { prisma, logActivity } from "./db";
import { currentOrgId } from "./context";
import { getConfig, saveSettings } from "./settings";
import { alert } from "./crm";
import { sendText } from "./whatsapp";
import { brl } from "./format";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type ParsedSale = { platform: "hotmart" | "perfectpay"; externalId: string; approved: boolean; refunded: boolean; value: number; product: string; buyerName: string; buyerEmail: string; buyerPhone: string; src: string };

const num = (v: any) => { const n = Number(String(v ?? "").replace(",", ".")); return isFinite(n) ? n : 0; };
const digits = (v: any) => String(v ?? "").replace(/\D/g, "");

// Hotmart (webhook 2.0) e PerfectPay (postback) – detecta pelo formato do corpo
export function parseSale(b: any): ParsedSale | null {
  if (b?.data?.purchase || String(b?.event ?? "").startsWith("PURCHASE_")) {
    const d = b.data ?? {};
    const p = d.purchase ?? {};
    const ev = String(b.event ?? "");
    const tr = p.tracking ?? p.origin ?? {};
    return {
      platform: "hotmart", externalId: String(p.transaction ?? b.id ?? crypto.randomUUID()),
      approved: ["PURCHASE_APPROVED", "PURCHASE_COMPLETE"].includes(ev) || ["APPROVED", "COMPLETE"].includes(String(p.status)),
      refunded: ["PURCHASE_REFUNDED", "PURCHASE_CHARGEBACK", "PURCHASE_CANCELED"].includes(ev),
      value: num(p.price?.value ?? p.full_price?.value), product: String(d.product?.name ?? ""),
      buyerName: String(d.buyer?.name ?? ""), buyerEmail: String(d.buyer?.email ?? "").toLowerCase(), buyerPhone: digits(d.buyer?.checkout_phone ?? d.buyer?.phone),
      src: String(tr.source_sck ?? tr.sck ?? tr.source ?? tr.src ?? d.affiliates?.[0]?.affiliate_code ?? ""),
    };
  }
  if (b?.sale_status_enum_key || b?.sale_status_enum !== undefined || b?.sale_amount !== undefined) {
    const st = String(b.sale_status_enum_key ?? "").toLowerCase();
    const m = b.metadata ?? {};
    return {
      platform: "perfectpay", externalId: String(b.code ?? b.sale_code ?? crypto.randomUUID()),
      approved: st === "approved" || Number(b.sale_status_enum) === 2,
      refunded: ["refunded", "chargeback", "cancelled", "canceled"].includes(st),
      value: num(b.sale_amount), product: String(b.product?.name ?? b.plan?.name ?? ""),
      buyerName: String(b.customer?.full_name ?? b.customer?.name ?? ""), buyerEmail: String(b.customer?.email ?? "").toLowerCase(),
      buyerPhone: digits(`${b.customer?.phone_area_code ?? ""}${b.customer?.phone_number ?? ""}`),
      src: String(m.src ?? m.utm_source ?? m.utm_campaign ?? b.src ?? ""),
    };
  }
  return null;
}

// Código de indicação = primeiro nome (ex.: "joao"); se já existir, vira joao2, joao3…
export function sellerCode(name: string) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 12) || "VEND";
}

// Vendedor: pelo código do link (?src=CODIGO), ou cruzando telefone/e-mail com o CRM (etiqueta com o código/nome do vendedor)
export async function attributeSeller(src: string, email: string, phone: string) {
  const organizationId = currentOrgId();
  const sellers = await prisma.seller.findMany({ where: { organizationId, active: true } });
  const code = src.trim().toUpperCase();
  if (code) {
    const s = sellers.find((x) => x.code.toUpperCase() === code || x.id === src.trim());
    if (s) return s;
  }
  const or: any[] = [];
  if (email) or.push({ email });
  if (phone.length >= 10) or.push({ phone: { endsWith: phone.slice(-10) } });
  if (!or.length) return null;
  const contact = await prisma.contact.findFirst({ where: { organizationId, OR: or } });
  if (!contact) return null;
  const tags = (Array.isArray(contact.tags) ? contact.tags : []).map((t: any) => String(t).toUpperCase());
  return sellers.find((s) => tags.includes(s.code.toUpperCase()) || tags.includes(s.name.toUpperCase())) ?? null;
}

export async function recordExternalSale(p: ParsedSale, raw: unknown) {
  const organizationId = currentOrgId();
  const existing = await prisma.sale.findUnique({ where: { organizationId_platform_externalId: { organizationId, platform: p.platform, externalId: p.externalId } } });
  if (p.refunded) {
    if (existing) await prisma.sale.update({ where: { id: existing.id }, data: { status: "refunded" } });
    return { ok: true, refunded: true };
  }
  if (!p.approved) return { ok: true, ignored: "evento sem aprovação" };
  if (existing?.status === "approved") return { ok: true, duplicated: true };
  const seller = await attributeSeller(p.src, p.buyerEmail, p.buyerPhone);
  const data = {
    status: "approved", value: p.value, product: p.product, buyerName: p.buyerName, buyerEmail: p.buyerEmail, buyerPhone: p.buyerPhone, src: p.src,
    sellerId: seller?.id ?? null, commissionPct: seller?.commissionPct ?? null, paidAt: new Date(), raw: raw as never,
  };
  const sale = existing ? await prisma.sale.update({ where: { id: existing.id }, data }) : await prisma.sale.create({ data: { organizationId, platform: p.platform, externalId: p.externalId, ...data } });
  const label = p.platform === "hotmart" ? "Hotmart" : "PerfectPay";
  await logActivity("financeiro", `💰 Venda ${label}: ${brl(p.value)} – ${p.product}${seller ? ` (vendedor ${seller.name})` : ""}`);
  await alert(`Venda aprovada: ${brl(p.value)} – ${label}`, "pagamento");
  await announceSale(`💰 Venda aprovada (${label}): ${brl(p.value)} – ${p.product || "produto"}${seller ? ` · Vendedor: ${seller.name}` : ""}`);
  return { ok: true, saleId: sale.id };
}

// Avisa a equipe: chat interno + grupo do WhatsApp (opcional)
export async function announceSale(text: string) {
  const organizationId = currentOrgId();
  await prisma.teamMessage.create({ data: { organizationId, userName: "Scala AI", role: "sistema", text } }).catch(() => {});
  const cfg = await getConfig();
  if (cfg.TEAM_SALES_GROUP) await sendText(cfg.TEAM_SALES_GROUP, text).catch(() => {});
}

export async function externalWebhookToken() {
  const cfg = await getConfig();
  if (cfg.EXTERNAL_SALES_TOKEN) return cfg.EXTERNAL_SALES_TOKEN;
  const t = crypto.randomBytes(12).toString("hex");
  await saveSettings({ EXTERNAL_SALES_TOKEN: t });
  return t;
}

const PAID_ASAAS = ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"];

// Faturamento, quantidade e comissão (todas as origens). sellerId = null → todos os vendedores
export async function sellerStats(opts: { sellerId?: string; from?: Date } = {}) {
  const organizationId = currentOrgId();
  const sellers = await prisma.seller.findMany({ where: { organizationId, ...(opts.sellerId ? { id: opts.sellerId } : {}) } });
  const ids = sellers.map((s) => s.id);
  const since = opts.from ? { gte: opts.from } : undefined;
  const [ip, pays, sales] = await Promise.all([
    prisma.infinitePayOrder.findMany({ where: { organizationId, status: "PAID", sellerId: { in: ids }, ...(since ? { paidAt: since } : {}) } }),
    prisma.payment.findMany({ where: { organizationId, status: { in: PAID_ASAAS }, sellerId: { in: ids }, ...(since ? { updatedAt: since } : {}) } }),
    prisma.sale.findMany({ where: { organizationId, status: "approved", sellerId: { in: ids }, ...(since ? { paidAt: since } : {}) } }),
  ]);
  return sellers.map((s) => {
    const rows = [
      ...ip.filter((o) => o.sellerId === s.id).map((o) => ({ src: "InfinitePay", value: (o.paidAmount ?? o.amount) / 100, pct: o.commissionPct ?? s.commissionPct })),
      ...pays.filter((o) => o.sellerId === s.id).map((o) => ({ src: "Asaas", value: o.value, pct: o.commissionPct ?? s.commissionPct })),
      ...sales.filter((o) => o.sellerId === s.id).map((o) => ({ src: o.platform === "hotmart" ? "Hotmart" : "PerfectPay", value: o.value, pct: o.commissionPct ?? s.commissionPct })),
    ];
    const total = rows.reduce((t, r) => t + r.value, 0);
    const commission = rows.reduce((t, r) => t + (r.value * (r.pct ?? 0)) / 100, 0);
    const bySource: Record<string, number> = {};
    for (const r of rows) bySource[r.src] = (bySource[r.src] ?? 0) + r.value;
    return { seller: { id: s.id, name: s.name, code: s.code, commissionPct: s.commissionPct }, total, count: rows.length, commission, bySource };
  });
}

// Links personalizados do vendedor (?src=CODIGO) a partir dos checkouts cadastrados e da Vitrine
export async function sellerLinks(code: string) {
  const organizationId = currentOrgId();
  const cfg = await getConfig();
  const base = (cfg.EXTERNAL_CHECKOUT_LINKS ?? "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [name, url] = l.includes("|") ? l.split("|").map((x) => x.trim()) : [l, l];
    return { name, url };
  }).filter((x) => /^https?:\/\//.test(x.url));
  const products = await prisma.product.findMany({ where: { organizationId, active: true }, select: { id: true, name: true, price: true, paymentLink: true } }).catch(() => []);
  const all = [...base, ...products.map((p) => ({ name: p.name, url: productPayUrl(p) })).filter((p) => p.url)];
  return all.map((x) => {
    const u = new URL(x.url);
    u.searchParams.set("src", code);
    if (/hotmart/i.test(u.hostname)) u.searchParams.set("sck", code);
    if (/perfectpay/i.test(u.hostname)) u.searchParams.set("utm_source", code);
    return { name: x.name, url: u.toString() };
  });
}
