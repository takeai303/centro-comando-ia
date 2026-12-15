import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";

// Contatos do CRM e da Prospecção que têm e-mail
export const GET = api(async () => {
  const organizationId = currentOrgId();
  const [crm, leads] = await Promise.all([
    prisma.contact.findMany({ where: { organizationId, email: { not: "" } }, select: { id: true, name: true, email: true }, orderBy: { createdAt: "desc" }, take: 2000 }),
    prisma.prospectLead.findMany({ where: { organizationId, email: { not: "" } }, select: { id: true, name: true, company: true, email: true }, orderBy: { createdAt: "desc" }, take: 2000 }),
  ]);
  return [
    ...crm.map((c) => ({ id: c.id, name: c.name, email: c.email, source: "CRM" })),
    ...leads.map((l) => ({ id: l.id, name: l.name || l.company, company: l.company, email: l.email, source: "Prospecção" })),
  ];
}, { module: "marketing" });
