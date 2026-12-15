import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";

// Contatos do CRM com telefone (para usar no disparo em massa)
export const GET = api(async () => {
  const list = await prisma.contact.findMany({ where: { organizationId: currentOrgId(), phone: { not: "" }, channel: { not: "instagram" } }, select: { id: true, name: true, phone: true, origin: true, stage: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 5000 });
  return list.map((c) => ({ id: c.id, name: c.name, phone: c.phone, origin: c.origin, stage: c.stage?.name ?? "" }));
}, { module: ["prospeccao", "disparo"] });
