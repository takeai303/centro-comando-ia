import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";

// Atribui uma venda (Asaas ou Hotmart/PerfectPay) a um vendedor – guarda o % de comissão do momento
export const POST = api(async (req) => {
  const b = await body<{ kind: "asaas" | "sale"; id: string; sellerId: string | null }>(req);
  const seller = b.sellerId ? await prisma.seller.findUniqueOrThrow({ where: { id: b.sellerId } }) : null;
  const data = { sellerId: seller?.id ?? null, commissionPct: seller?.commissionPct ?? null };
  if (b.kind === "asaas") await prisma.payment.update({ where: { id: b.id }, data });
  else await prisma.sale.update({ where: { id: b.id }, data });
  return { ok: true };
}, { module: ["financeiro", "equipe"] });
