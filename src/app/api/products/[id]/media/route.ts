import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { kindOf, MAX_VIDEO_BYTES, listProductMedia } from "@/lib/product-media";

export const GET = api(async (_req, ctx) => listProductMedia([(await ctx.params).id]), { module: "vitrine" });

// Começa o envio de uma foto/vídeo do computador (as partes chegam depois em PUT /api/products/media/:id)
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ name: string; mime: string; size: number }>(req);
  const mime = String(b.mime || "application/octet-stream");
  if (!/^(image|video)\//.test(mime)) throw new Error("Envie uma imagem (JPG, PNG, WEBP) ou um vídeo (MP4).");
  if (Number(b.size) > MAX_VIDEO_BYTES) throw new Error("Arquivo muito grande: o WhatsApp aceita vídeos de até 16 MB.");
  await prisma.product.findUniqueOrThrow({ where: { id } });
  const count = await prisma.productMedia.count({ where: { productId: id } });
  return prisma.productMedia.create({ data: { organizationId: currentOrgId(), productId: id, kind: kindOf(mime), mime, name: String(b.name ?? "").slice(0, 120), size: Number(b.size) || 0, position: count } });
}, { module: "vitrine" });
