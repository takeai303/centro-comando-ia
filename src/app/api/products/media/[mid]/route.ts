import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { mediaUrl } from "@/lib/product-media";

export const maxDuration = 26;

// Recebe uma parte (até ~2 MB) do arquivo em base64
export const PUT = api(async (req, ctx) => {
  const { mid } = await ctx.params;
  const b = await body<{ idx: number; data: string }>(req);
  const data = String(b.data ?? "").replace(/^data:[^,]+,/, "");
  if (!data) throw new Error("Parte vazia.");
  await prisma.productMedia.findUniqueOrThrow({ where: { id: mid } });
  await prisma.mediaChunk.upsert({ where: { mediaId_idx: { mediaId: mid, idx: Number(b.idx) } }, create: { organizationId: currentOrgId(), mediaId: mid, idx: Number(b.idx), data }, update: { data } });
  return { ok: true };
}, { module: "vitrine" });

// Conclui o envio: a 1ª foto vira a capa do produto
export const POST = api(async (req, ctx) => {
  const { mid } = await ctx.params;
  const b = await body<{ chunks: number }>(req);
  const got = await prisma.mediaChunk.count({ where: { mediaId: mid } });
  if (got < Number(b.chunks)) throw new Error("O envio não terminou. Tente novamente.");
  const m = await prisma.productMedia.update({ where: { id: mid }, data: { ready: true, chunks: got } });
  if (m.kind === "image") {
    const p = await prisma.product.findUnique({ where: { id: m.productId } });
    if (p && !p.imageUrl) await prisma.product.update({ where: { id: p.id }, data: { imageUrl: mediaUrl(m.id) } });
  }
  return { ...m, url: mediaUrl(m.id) };
}, { module: "vitrine" });

export const DELETE = api(async (_req, ctx) => {
  const { mid } = await ctx.params;
  const m = await prisma.productMedia.findUnique({ where: { id: mid } });
  await prisma.mediaChunk.deleteMany({ where: { mediaId: mid } });
  await prisma.productMedia.delete({ where: { id: mid } });
  if (m) {
    const p = await prisma.product.findUnique({ where: { id: m.productId } });
    if (p?.imageUrl === mediaUrl(mid)) {
      const next = await prisma.productMedia.findFirst({ where: { productId: m.productId, kind: "image", ready: true } });
      await prisma.product.update({ where: { id: p.id }, data: { imageUrl: next ? mediaUrl(next.id) : "" } });
    }
  }
  return { ok: true };
}, { module: "vitrine" });
