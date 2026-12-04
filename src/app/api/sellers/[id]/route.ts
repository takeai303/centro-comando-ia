import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { sellerData, type SellerInput } from "@/lib/sellers";

export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  return prisma.seller.update({ where: { id }, data: sellerData(await body<Partial<SellerInput>>(req)) });
}, { module: ["infinitepay", "financeiro"] });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  await prisma.seller.delete({ where: { id } }); // as vendas ficam, só perdem o vínculo
  return { ok: true };
}, { module: ["infinitepay", "financeiro"] });
