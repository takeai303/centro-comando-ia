import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const maxDuration = 26;

// Recebe uma parte (até ~2 MB) do vídeo do Reel em base64
export const PUT = api(async (req, ctx) => {
  const { mid } = await ctx.params;
  const b = await body<{ idx: number; data: string }>(req);
  const data = String(b.data ?? "").replace(/^data:[^,]+,/, "");
  if (!data) throw new Error("Parte vazia.");
  await prisma.productMedia.findFirstOrThrow({ where: { id: mid, productId: "__reel__" } });
  await prisma.mediaChunk.upsert({ where: { mediaId_idx: { mediaId: mid, idx: Number(b.idx) } }, create: { organizationId: currentOrgId(), mediaId: mid, idx: Number(b.idx), data }, update: { data } });
  return { ok: true };
}, { module: "marketing" });

// Conclui o envio e liga o vídeo ao Reel
export const POST = api(async (req, ctx) => {
  const { mid } = await ctx.params;
  const b = await body<{ chunks: number }>(req);
  const got = await prisma.mediaChunk.count({ where: { mediaId: mid } });
  if (got < Number(b.chunks)) throw new Error("O envio não terminou. Tente novamente.");
  await prisma.productMedia.update({ where: { id: mid }, data: { ready: true, chunks: got } });
  const r = await prisma.reel.findFirst({ where: { mediaId: mid } });
  if (!r) throw new Error("Reel não encontrado.");
  return prisma.reel.update({ where: { id: r.id }, data: { videoUrl: `/api/public/reel-video/${mid}` } });
}, { module: "marketing" });
