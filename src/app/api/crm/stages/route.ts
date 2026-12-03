import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { ensureStages } from "@/lib/crm";

export const POST = api(async (req) => {
  const { name, color, order } = await body<{ name?: string; color?: string; order?: string[] }>(req);
  const organizationId = currentOrgId();
  if (order?.length) {
    for (const [i, id] of order.entries()) await prisma.crmStage.update({ where: { id }, data: { position: i } });
    return { ok: true };
  }
  if (!name?.trim()) throw new Error("Informe o nome da coluna.");
  const stages = await ensureStages();
  return prisma.crmStage.create({ data: { organizationId, name: name.trim(), color: color || "#8b5cf6", position: stages.length } });
}, { module: "crm" });
