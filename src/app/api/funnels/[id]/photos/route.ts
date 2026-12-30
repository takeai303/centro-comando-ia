import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { addStockPhotos } from "@/lib/funnels";

export const dynamic = "force-dynamic";

// Coloca fotos de acordo com o produto nas páginas (topo e cartões)
export const POST = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const f = await prisma.funnel.findFirst({ where: { id, organizationId: currentOrgId() } });
  if (!f) throw new Error("Funil não encontrado.");
  const prod = f.productId ? await prisma.product.findFirst({ where: { id: f.productId }, select: { name: true, description: true } }) : null;
  // Refaz as fotos de acordo com o produto (troca as automáticas antigas do topo e dos cartões)
  const pages = (f.pages as unknown as { blocks: { type: string; image?: string; items?: { image?: string }[] }[] }[]).map((p) => ({ ...p, blocks: p.blocks.map((b) => (b.type === "hero" ? { ...b, image: "" } : b.type === "cards" && b.items ? { ...b, items: b.items.map((it) => ({ ...it, image: "" })) } : b)) }));
  await prisma.funnel.update({ where: { id }, data: { pages: pages as never } });
  await addStockPhotos(id, `${(prod?.name || f.name.replace(/^Funil · /, ""))} ${prod?.description ?? ""}`);
  return { pages: (await prisma.funnel.findUnique({ where: { id } }))?.pages ?? [] };
}, { module: "funis" });
