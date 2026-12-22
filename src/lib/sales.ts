// Vendas externas (Hotmart & PerfectPay) + faturamento e comissão por vendedor (Asaas, InfinitePay, Hotmart e PerfectPay)
import { productPayUrl } from "./checkout";
import crypto from "node:crypto";
import { prisma, logActivity } from "./db";
import { currentOrgId } from "./context";
import { getConfig, saveSettings } from "./settings";
import { alert, ensureColoredTag, ensureStages, ensureTags, stageFor } from "./crm";
import { sendText } from "./whatsapp";
import { brl } from "./format";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type ParsedSale = { platform: string; externalId: string; approved: boolean; refunded: boolean; value: number; product: string; buyerName: string; buyerEmail: string; buyerPhone: string; src: string; buyerDoc?: string };

const num = (v: any) => { const n = Number(String(v ?? "").replace(",", ".")); return isFinite(n) ? n : 0; };
const digits = (v: any) => String(v ?? "").replace(/\D/g, "");

// Hotmart (webhook 2.0) e PerfectPay (postback) – detecta pelo formato do corpo.
// Com ?platform= (Central de Integrações) usa o leitor universal para as demais plataformas.
export function parseSale(b: any, platform?: string): ParsedSale | null {
  if (platform && platform !== "hotmart" && platform !== "perfectpay") return parseGenericSale(b, platform);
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
  return parseGenericSale(b, "outra");
}

// ---------- Leitor universal (Kiwify, Eduzz, Monetizze, Braip, Ticto, Greenn, Hubla, Guru, Yampi, Shopify, Stripe, Pagar.me, Kirvano, Logzz, HeroSpark…) ----------
type Leaf = { path: string[]; key: string; value: any; parent: any };
function leaves(o: any, path: string[] = [], out: Leaf[] = [], depth = 0): Leaf[] {
  if (!o || typeof o !== "object" || depth > 7) return out;
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === "object") leaves(v, [...path, k.toLowerCase()], out, depth + 1);
    else out.push({ path, key: k.toLowerCase(), value: v, parent: o });
  }
  return out;
}
const CENTS_PLATFORMS = ["stripe", "pagarme", "pagbank", "ticto", "hubla", "kiwify"];
const BUYER = /customer|buyer|client|comprador|cliente|contact|contato|user|usuario|lead|billing|purchaser/;
const PRODUCT = /product|produto|item|line_items|offer|oferta|plan|plano|course|curso/;
function money(v: any) {
  if (typeof v === "number") return v;
  const t = String(v ?? "").replace(/[^\d.,-]/g, "");
  if (!t) return 0;
  const n = /,\d{1,2}$/.test(t) ? Number(t.replace(/\./g, "").replace(",", ".")) : Number(t.replace(/,/g, ""));
  return isFinite(n) ? n : 0;
}
export function parseGenericSale(b: any, platform: string): ParsedSale | null {
  if (!b || typeof b !== "object") return null;
  const L = leaves(b);
  if (!L.length) return null;
  const pick = (keys: RegExp, path?: RegExp) => L.filter((l) => keys.test(l.key) && (!path || path.test(l.path.join("."))) && l.value !== null && l.value !== "").sort((a, c) => a.path.length - c.path.length)[0];
  // Situação
  const st = L.filter((l) => /status|event|evento|type|topic|situacao|webhook_event_type/.test(l.key) && typeof l.value !== "object").map((l) => String(l.value).toLowerCase()).join(" | ");
  const refunded = /refund|reembols|chargeback|chargedback|estorn|devolv|cancel/.test(st) && !/aprovad|approved|paid\b/.test(st.split("|")[0] ?? "");
  const legacyPaid = L.some((l) => (l.key === "trans_status" && String(l.value) === "3") || (l.key === "codigo_status" && String(l.value) === "2"));
  const approved = !refunded && (legacyPaid || /approv|aprovad|\bpaid\b|pago|complete|finaliz|succeeded|confirmed|authorized|order\.paid|order_paid|sale_approved|received|captur|concluid/.test(st))
    && !/pending|aguard|waiting|expired|refused|recusad|failed|abandon/.test(st.replace(/payment_status_updated/g, ""));
  // Valor
  let value = 0;
  const cents = pick(/^(total_?cents|totalcents|amount_?cents|value_?cents|price_?cents)$/);
  if (cents) value = money(cents.value) / 100;
  else {
    const v = pick(/^(paid_amount|amount_total|amount_received|amount_paid|charge_amount|sale_amount|trans_value|value_total|total_price|totalprice|total_paid|valor_total|valor_pago|full_price|price|preco|valor|total|amount|value)$/);
    if (v) {
      value = money(v.value);
      if (CENTS_PLATFORMS.includes(platform) && /^\d+$/.test(String(v.value))) value = value / 100;
    }
  }
  // Comprador
  const first = pick(/^(full_name|fullname|name|nome|nome_completo|client_name|cus_name|customer_name|buyer_name|first_name|firstname)$/, BUYER) ?? pick(/^(client_name|cus_name|customer_name|buyer_name)$/);
  let buyerName = first ? String(first.value) : "";
  if (first && /first/.test(first.key)) { const last = Object.entries(first.parent).find(([k]) => /^last_?name$/i.test(k)); if (last) buyerName += ` ${last[1]}`; }
  const emails = L.filter((l) => typeof l.value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(l.value.trim()));
  const email = emails.find((l) => BUYER.test(l.path.join(".")) || /cus_|client_|customer|buyer/.test(l.key)) ?? emails[0];
  let buyerPhone = "";
  const ph = L.filter((l) => /phone|cel|mobile|telefone|whatsapp|fone/.test(l.key) && digits(l.value).length >= 8).sort((a, c) => (BUYER.test(c.path.join(".")) ? 1 : 0) - (BUYER.test(a.path.join(".")) ? 1 : 0))[0];
  if (ph) {
    buyerPhone = digits(ph.value);
    const ddd = Object.entries(ph.parent).find(([k]) => /^(ddd|area_?code|area|phone_area_code)$/i.test(k));
    if (ddd && buyerPhone.length <= 9) buyerPhone = digits(ddd[1]) + buyerPhone;
  } else {
    const num2 = pick(/^(number|numero)$/, /phone|telefone|mobile|cel/);
    if (num2) { const ddd = Object.entries(num2.parent).find(([k]) => /^(ddd|area_?code|area)$/i.test(k)); buyerPhone = digits(ddd?.[1]) + digits(num2.value); }
  }
  const prod = pick(/^(product_name|productname|nome_produto|offer_name|plan_name)$/) ?? pick(/^(name|nome|title|titulo|description|descricao)$/, PRODUCT);
  // Plano dentro do produto (Kiwify: Subscription.plan.name / oferta): junta ao nome para o painel saber qual plano foi comprado
  const plan = pick(/^(name|nome|plan_name|offer_name)$/, /(^|\.)(plan|plano|offer|oferta)(\.|$)/i);
  const prodName = [prod ? String(prod.value) : "", plan && plan !== prod && String(plan.value) !== String(prod?.value) ? String(plan.value) : ""].filter(Boolean).join(" · ");
  // CPF/CNPJ do comprador (Kiwify: Customer.CPF / CNPJ): trava o acesso ao painel nesse documento
  const docLeaf = L.filter((l) => /^(cpf|cnpj|document|documento|doc|cpf_cnpj|cpfcnpj|tax_id|taxid|identification|national_id)$/.test(l.key) && [11, 14].includes(digits(l.value).length))
    .sort((a, c) => (BUYER.test(c.path.join(".")) ? 1 : 0) - (BUYER.test(a.path.join(".")) ? 1 : 0))[0];
  const buyerDoc = docLeaf ? digits(docLeaf.value) : "";
  const id = pick(/^(transaction|transaction_id|trans_cod|trans_key|order_id|orderid|sale_id|sale_code|invoice_id|codigo|code|hash|order_number|id)$/);
  const src = pick(/^(src|sck|utm_source|utm_campaign|source)$/);
  if (!id && !email && !value) return null;
  return {
    platform, externalId: String(id?.value ?? crypto.randomUUID()), approved, refunded, value: Math.round(value * 100) / 100,
    buyerDoc, product: prodName, buyerName: buyerName.trim(), buyerEmail: String(email?.value ?? "").trim().toLowerCase(), buyerPhone, src: src ? String(src.value) : "",
  };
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
  const label = platformLabel(p.platform);
  await buyerToCrm(p, label).catch(() => {});
  await logActivity("financeiro", `💰 Venda ${label}: ${brl(p.value)} – ${p.product}${seller ? ` (vendedor ${seller.name})` : ""}`);
  await alert(`Venda aprovada ${brl(p.value)} – ${label}`, "pagamento");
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

const LABELS: Record<string, string> = { hotmart: "Hotmart", perfectpay: "PerfectPay", kiwify: "Kiwify", eduzz: "Eduzz", monetizze: "Monetizze", braip: "Braip", ticto: "Ticto", greenn: "Greenn", hubla: "Hubla", guru: "Digital Manager Guru", yampi: "Yampi", shopify: "Shopify", nuvemshop: "Nuvemshop", stripe: "Stripe", pagarme: "Pagar.me", pagbank: "PagBank", infinitepay: "InfinitePay", asaas: "Asaas", kirvano: "Kirvano", lastlink: "Lastlink", voomp: "Voomp", yever: "Yever", principia: "Principia", tmb: "TMB", cartpanda: "Cartpanda", logzz: "Logzz", herospark: "HeroSpark", outra: "Plataforma externa" };
export function platformLabel(p: string) { return LABELS[p] ?? p; }

// Comprador de plataforma externa entra no CRM (sem duplicar), com a etiqueta da plataforma
async function buyerToCrm(p: ParsedSale, label: string) {
  const organizationId = currentOrgId();
  let phone = p.buyerPhone.replace(/\D/g, "");
  if (phone.length === 10 || phone.length === 11) phone = "55" + phone;
  const email = p.buyerEmail;
  if (phone.length < 12 && !email) return;
  const or: any[] = [];
  if (phone.length >= 12) or.push({ phone: { endsWith: phone.slice(-10) } });
  if (email) or.push({ email });
  const found = await prisma.contact.findFirst({ where: { organizationId, OR: or } });
  const tags = await ensureTags([label, "Cliente"]);
  await ensureColoredTag("Comprou", "#16a34a");
  tags.push("Comprou");
  if (found) {
    const cur = (Array.isArray(found.tags) ? found.tags : []) as string[];
    const done = (await ensureStages()).find((s) => s.systemKey === "won") ?? (await stageFor("done"));
    // Comprou: vai para a coluna Comprou com o valor da compra (antes ficava parado em "Em atendimento" com o valor)
    await prisma.contact.update({ where: { id: found.id }, data: { tags: [...new Set([...cur, ...tags])] as never, dealValue: (found.dealValue || 0) + p.value, email: found.email || email, ...(done ? { stageId: done.id } : {}), followupCount: 99, callbackAt: null } });
    return;
  }
  const st = (await ensureStages()).find((s) => s.systemKey === "won") ?? (await stageFor("done"));
  await prisma.contact.create({ data: {
    organizationId, name: (p.buyerName || email.split("@")[0] || phone).slice(0, 120), phone: phone.length >= 12 ? phone : "", email,
    channel: phone.length >= 12 ? "whatsapp" : "manual", externalId: phone.length >= 12 ? `${phone}@s.whatsapp.net` : `manual_${crypto.randomUUID()}`,
    tags: tags as never, stageId: st?.id, origin: label, dealValue: p.value, procedure: p.product.slice(0, 120),
  } });
}
