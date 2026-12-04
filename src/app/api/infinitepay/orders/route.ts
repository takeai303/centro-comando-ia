import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { createCheckoutLink, type LinkInput } from "@/lib/infinitepay";

export const dynamic = "force-dynamic";

export const GET = api(async (req) => {
  const status = new URL(req.url).searchParams.get("status");
  return prisma.infinitePayOrder.findMany({ where: { organizationId: currentOrgId(), ...(status ? { status } : {}) }, orderBy: { createdAt: "desc" }, take: 200 });
}, { module: "infinitepay" });

export const POST = api(async (req) => createCheckoutLink(await body<LinkInput>(req)), { module: "infinitepay" });
