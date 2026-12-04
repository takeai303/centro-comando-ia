import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";

// Resumo de comissões por vendedor no período (Total Vendido x Comissão a Pagar)
export const GET = api(async (req) => {
  const sp = new URL(req.url).searchParams;
  const now = new Date();
  const from = sp.get("from") ? new Date(`${sp.get("from")}T00:00:00-03:00`) : new Date(now.getFullYear(), now.getMonth(), 1);
  const to = sp.get("to") ? new Date(`${sp.get("to")}T23:59:59-03:00`) : now;
  const organizationId = currentOrgId();
  const sellers = await prisma.seller.findMany({ where: { organizationId }, orderBy: { name: "asc" } });
  const orders = await prisma.infinitePayOrder.findMany({ where: { organizationId, status: "PAID", sellerId: { not: null }, paidAt: { gte: from, lte: to } }, select: { sellerId: true, paidAmount: true, amount: true, commissionPct: true } });
  const rows = sellers.map((s) => {
    const mine = orders.filter((o) => o.sellerId === s.id);
    const sold = mine.reduce((t, o) => t + (o.paidAmount ?? o.amount), 0);
    const commission = mine.reduce((t, o) => t + ((o.paidAmount ?? o.amount) * (o.commissionPct ?? s.commissionPct)) / 100, 0);
    return { id: s.id, name: s.name, active: s.active, pixKey: s.pixKey, pct: s.commissionPct, count: mine.length, sold: sold / 100, commission: Math.round(commission) / 100 };
  });
  return { from: from.toISOString(), to: to.toISOString(), rows, totalSold: rows.reduce((t, r) => t + r.sold, 0), totalCommission: rows.reduce((t, r) => t + r.commission, 0) };
}, { module: "infinitepay" });
