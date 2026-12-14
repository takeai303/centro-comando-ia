import { api } from "@/lib/api";
import { prisma } from "@/lib/db";

// Cancela uma postagem agendada (ainda não publicada)
export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const p = await prisma.igPost.findUnique({ where: { id } });
  if (!p || p.status !== "pending") throw new Error("Só dá para cancelar postagens agendadas que ainda não saíram.");
  return prisma.igPost.update({ where: { id }, data: { status: "canceled" } });
}, { module: "marketing" });
