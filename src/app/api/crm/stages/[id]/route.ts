import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const { name, color } = await body<{ name?: string; color?: string }>(req);
  return prisma.crmStage.update({ where: { id }, data: { ...(name ? { name: name.trim() } : {}), ...(color ? { color } : {}) } });
}, { module: "crm" });

// Exclui a coluna e move os cards dela para a primeira coluna
export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const organizationId = currentOrgId();
  const stages = await prisma.crmStage.findMany({ where: { organizationId }, orderBy: { position: "asc" } });
  if (stages.length <= 1) throw new Error("O quadro precisa de pelo menos uma coluna.");
  const target = stages.find((s) => s.id !== id)!;
  await prisma.contact.updateMany({ where: { organizationId, stageId: id }, data: { stageId: target.id } });
  await prisma.crmStage.delete({ where: { id } });
  return { ok: true };
}, { module: "crm" });
