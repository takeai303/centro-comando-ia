import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";
export const maxDuration = 26;

// Vídeos para anúncios: Reels da biblioteca (para escolher) e envio de vídeo próprio em partes
export const GET = api(async () => ({ reels: (await prisma.reel.findMany({ where: { videoUrl: { not: "" } }, orderBy: { createdAt: "desc" }, select: { id: true, title: true, videoUrl: true } })) }), { module: "trafego" });

export const POST = api(async (req) => {
  const b = await body<{ name?: string; mime?: string; size?: number }>(req);
  if (Number(b.size) > 100 * 1024 * 1024) throw new Error("Vídeo muito grande (máximo 100 MB).");
  const m = await prisma.productMedia.create({ data: { organizationId: currentOrgId(), productId: "__adv__", kind: "video", mime: b.mime || "video/mp4", name: String(b.name || "Vídeo do anúncio").slice(0, 120), size: Number(b.size) || 0 } });
  return { mid: m.id };
}, { module: "trafego" });

export const PUT = api(async (req) => {
  const b = await body<{ mid: string; idx: number; data: string }>(req);
  const data = String(b.data ?? "").replace(/^data:[^,]+,/, "");
  if (!data) throw new Error("Parte vazia.");
  await prisma.productMedia.findFirstOrThrow({ where: { id: b.mid, productId: "__adv__" } });
  await prisma.mediaChunk.upsert({ where: { mediaId_idx: { mediaId: b.mid, idx: Number(b.idx) } }, create: { organizationId: currentOrgId(), mediaId: b.mid, idx: Number(b.idx), data }, update: { data } });
  return { ok: true };
}, { module: "trafego" });

export const PATCH = api(async (req) => {
  const b = await body<{ mid: string; chunks: number }>(req);
  const got = await prisma.mediaChunk.count({ where: { mediaId: b.mid } });
  if (got < Number(b.chunks)) throw new Error("O envio não terminou. Tente novamente.");
  await prisma.productMedia.update({ where: { id: b.mid }, data: { ready: true, chunks: got } });
  return { url: `/api/public/reel-video/${b.mid}` };
}, { module: "trafego" });
