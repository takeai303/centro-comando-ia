import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const POST = api(async (req) => {
  const { name, color } = await body<{ name: string; color?: string }>(req);
  if (!name?.trim()) throw new Error("Informe o nome da etiqueta.");
  const organizationId = currentOrgId();
  const existing = await prisma.crmTag.findFirst({ where: { organizationId, name: name.trim() } });
  if (existing) return prisma.crmTag.update({ where: { id: existing.id }, data: { color: color || existing.color } });
  return prisma.crmTag.create({ data: { organizationId, name: name.trim(), color: color || "#22e58f" } });
}, { module: "crm" });
