import { api } from "@/lib/api";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// Últimos pedidos da Vitrine pelo checkout próprio, com a etapa do funil (parabéns e oferta seguinte)
export const GET = api(async () => {
  const orders = await prisma.productOrder.findMany({ orderBy: { createdAt: "desc" }, take: 60 });
  const ids = [...new Set(orders.map((o) => o.productId))];
  const products = await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, upsellProductId: true } });
  const names = Object.fromEntries(products.map((p) => [p.id, p.name]));
  const upsell = Object.fromEntries(products.map((p) => [p.id, p.upsellProductId]));
  const upNames = Object.fromEntries((await prisma.product.findMany({ where: { id: { in: Object.values(upsell).filter(Boolean) } }, select: { id: true, name: true } })).map((p) => [p.id, p.name]));
  return orders.map((o) => ({ ...o, product: names[o.productId] ?? "Produto removido", upsellName: upNames[upsell[o.productId] ?? ""] ?? "" }));
}, { module: "vitrine" });
