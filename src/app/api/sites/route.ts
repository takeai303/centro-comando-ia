import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { createSiteManual, siteUrl } from "@/lib/sites";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  const list = await prisma.siteClient.findMany({ where: { organizationId: currentOrgId() }, orderBy: { createdAt: "desc" }, take: 2000 });
  return list.map((s) => ({ ...s, url: siteUrl(s.slug) }));
}, { module: "sites" });

export const POST = api(async (req) => {
  const b = await body<{ name: string; category?: string; phone?: string; email?: string; address?: string; city?: string }>(req);
  if (!b.name?.trim()) throw new Error("Informe o nome da empresa.");
  return createSiteManual(b);
}, { module: "sites" });
