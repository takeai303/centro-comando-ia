import { api } from "@/lib/api";
import { prisma, logActivity } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

// Marca as comissões pendentes de Wallet ID deste vendedor como acertadas manualmente (Pix/transferência)
export const POST = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const r = await prisma.payment.updateMany({ where: { organizationId: currentOrgId(), sellerId: id, commissionStatus: "pending_wallet" }, data: { commissionStatus: "paid_manual" } });
  await logActivity("equipe", `Comissões pendentes acertadas manualmente (${r.count})`);
  return { ok: true, count: r.count };
}, { module: ["financeiro", "equipe"] });
