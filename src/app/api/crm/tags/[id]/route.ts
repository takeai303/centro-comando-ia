import { api } from "@/lib/api";
import { prisma } from "@/lib/db";

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  await prisma.crmTag.delete({ where: { id } });
  return { ok: true };
}, { module: "crm" });
