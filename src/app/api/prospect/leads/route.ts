import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { importLeads, type LeadInput } from "@/lib/prospect";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const GET = api(async (req) => {
  const q = new URL(req.url).searchParams.get("q")?.trim();
  return prisma.prospectLead.findMany({
    where: { organizationId: currentOrgId(), ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { company: { contains: q, mode: "insensitive" } }, { phone: { contains: q.replace(/\D/g, "") || q } }, { city: { contains: q, mode: "insensitive" } }] } : {}) },
    orderBy: { createdAt: "desc" }, take: 5000,
  });
}, { module: ["prospeccao", "disparo"] });

export const POST = api(async (req) => {
  const { leads, source } = await body<{ leads: LeadInput[]; source?: string }>(req);
  if (!Array.isArray(leads) || !leads.length) throw new Error("Nenhum contato para importar.");
  if (leads.length > 10000) throw new Error("Importe no máximo 10.000 contatos por vez.");
  return importLeads(leads, source ?? "manual");
}, { module: ["prospeccao", "disparo"] });

export const DELETE = api(async (req) => {
  const { ids } = await body<{ ids: string[] }>(req);
  const r = await prisma.prospectLead.deleteMany({ where: { organizationId: currentOrgId(), id: { in: ids ?? [] } } });
  return { deleted: r.count };
}, { module: ["prospeccao", "disparo"] });
