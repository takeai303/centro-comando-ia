import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { sellerStats } from "@/lib/sales";

export const dynamic = "force-dynamic";

// Painel de Vendedores: faturamento, quantidade e comissão (Asaas, InfinitePay, Hotmart, PerfectPay) + vendas recentes para atribuir
export const GET = api(async (req) => {
  const period = new URL(req.url).searchParams.get("period") ?? "month";
  const now = new Date();
  const from = period === "all" ? undefined : new Date(now.getFullYear(), now.getMonth(), 1);
  const organizationId = currentOrgId();
  const [stats, pays, sales, sellers] = await Promise.all([
    sellerStats({ from }),
    prisma.payment.findMany({ where: { organizationId, status: { in: ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"] } }, orderBy: { updatedAt: "desc" }, take: 40 }),
    prisma.sale.findMany({ where: { organizationId }, orderBy: { createdAt: "desc" }, take: 40 }),
    prisma.seller.findMany({ where: { organizationId }, select: { id: true, name: true } }),
  ]);
  const recent = [
    ...pays.map((p) => ({ kind: "asaas", id: p.id, platform: "Asaas", value: p.value, product: p.description ?? "", buyer: p.customer, sellerId: p.sellerId, at: p.paymentDate ?? p.updatedAt.toISOString(), status: "approved" })),
    ...sales.map((s) => ({ kind: "sale", id: s.id, platform: s.platform === "hotmart" ? "Hotmart" : "PerfectPay", value: s.value, product: s.product, buyer: s.buyerName || s.buyerEmail, sellerId: s.sellerId, at: (s.paidAt ?? s.createdAt).toISOString(), status: s.status })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 50);
  return { stats, recent, sellers };
}, { module: ["financeiro", "equipe"] });
