import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";
import { sellerData, type SellerInput } from "@/lib/sellers";

export const GET = api(async () => prisma.seller.findMany({ where: { organizationId: currentOrgId() }, orderBy: [{ active: "desc" }, { name: "asc" }] }), { module: ["infinitepay", "financeiro"] });

export const POST = api(async (req) => {
  const b = await body<SellerInput>(req);
  return prisma.seller.create({ data: { organizationId: currentOrgId(), ...(sellerData({ commissionPct: 0, ...b }) as { name: string }) } });
}, { module: ["infinitepay", "financeiro"] });
