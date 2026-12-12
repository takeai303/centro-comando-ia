import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { addStockPhotos } from "@/lib/funnels";

export const dynamic = "force-dynamic";

// Coloca fotos profissionais do segmento nas páginas (topo e cartões) que ainda estão sem foto
export const POST = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const f = await prisma.funnel.findFirst({ where: { id, organizationId: currentOrgId() } });
  if (!f) throw new Error("Funil não encontrado.");
  const prod = f.productId ? await prisma.product.findFirst({ where: { id: f.productId }, select: { name: true, description: true } }) : null;
  await addStockPhotos(id, `${f.name} ${prod?.name ?? ""} ${prod?.description ?? ""}`);
  return { pages: (await prisma.funnel.findUnique({ where: { id } }))?.pages ?? [] };
}, { module: "funis" });
