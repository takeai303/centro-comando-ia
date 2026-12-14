import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId, withSystem } from "@/lib/context";
import { planLinks } from "@/lib/affiliates";
import { planPrices } from "@/lib/billing";
import { sellerStats, sellerLinks } from "@/lib/sales";

export const dynamic = "force-dynamic";

// Painel individual do vendedor (login dele) – ou do vendedor escolhido, para o admin (?seller=ID)
export const GET = api(async (req, _ctx, app) => {
  const q = new URL(req.url).searchParams.get("seller");
  const sellerId = app.role === "vendedor" ? app.sellerId : q;
  if (!sellerId) throw new Error("Login sem vendedor vinculado.");
  const organizationId = currentOrgId();
  const seller = await prisma.seller.findUniqueOrThrow({ where: { id: sellerId } });
  const now = new Date();
  const [month, all, sales, pays] = await Promise.all([
    sellerStats({ sellerId, from: new Date(now.getFullYear(), now.getMonth(), 1) }),
    sellerStats({ sellerId }),
    prisma.sale.findMany({ where: { organizationId, sellerId, status: "approved" }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.payment.findMany({ where: { organizationId, sellerId, status: { in: ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"] } }, orderBy: { updatedAt: "desc" }, take: 30 }),
  ]);
  const recent = [
    ...sales.map((s) => ({ platform: s.platform === "hotmart" ? "Hotmart" : "PerfectPay", value: s.value, product: s.product, buyer: s.buyerName, at: (s.paidAt ?? s.createdAt).toISOString(), pct: s.commissionPct ?? seller.commissionPct })),
    ...pays.map((p) => ({ platform: "Asaas", value: p.value, product: p.description ?? "", buyer: p.customer, at: p.paymentDate ?? p.updatedAt.toISOString(), pct: p.commissionPct ?? seller.commissionPct, status: p.commissionStatus })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  // Planos da Scala AI (vendedores da Matriz) + produtos externos/vitrine, todos com ?ref=CODIGO do vendedor
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: organizationId }, select: { isMaster: true } }));
  const plans = org?.isMaster && seller.code ? planLinks(seller.code, await planPrices()) : [];
  const external = seller.code ? (await sellerLinks(seller.code)).map((l) => { const u = new URL(l.url); u.searchParams.set("ref", seller.code.toLowerCase()); return { ...l, url: u.toString() }; }) : [];
  // Vendas ativas = clientes indicados com o painel ativo; comissão pendente = vendas antes do Wallet ID
  const activeClients = org?.isMaster ? await withSystem(() => prisma.organization.count({ where: { referredBy: sellerId, status: "ACTIVE" } })) : 0;
  const pending = await prisma.payment.findMany({ where: { organizationId, sellerId, commissionStatus: { in: ["pending_wallet", "balance"] }, payoutId: null }, select: { value: true, commissionPct: true } });
  const pendingCommission = pending.reduce((t, p) => t + (p.value * (p.commissionPct ?? seller.commissionPct)) / 100, 0);
  return {
    seller: { id: seller.id, name: seller.name, code: seller.code, commissionPct: seller.commissionPct, pixKey: seller.pixKey, walletId: seller.walletId, walletAt: seller.walletAt },
    month: month[0], all: all[0], recent, links: external, plans, activeClients, pendingCommission, pendingCount: pending.length, canEditWallet: app.role === "vendedor",
  };
});
