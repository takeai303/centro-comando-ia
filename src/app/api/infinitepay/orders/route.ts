import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { createCheckoutLink, type LinkInput } from "@/lib/infinitepay";

export const dynamic = "force-dynamic";

export const GET = api(async (req) => {
  const sp = new URL(req.url).searchParams;
  const status = sp.get("status");
  const source = sp.get("source");
  const sellerId = sp.get("sellerId");
  return prisma.infinitePayOrder.findMany({
    where: { organizationId: currentOrgId(), ...(status ? { status } : {}), ...(source ? { source } : {}), ...(sellerId ? { sellerId } : {}) },
    include: { seller: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
    take: Math.min(Number(sp.get("take") ?? 300), 1000),
  });
}, { module: "infinitepay" });

export const POST = api(async (req) => createCheckoutLink(await body<LinkInput>(req)), { module: "infinitepay" });
