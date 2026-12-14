import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { igPublishStatus } from "@/lib/ig-publish";

export const dynamic = "force-dynamic";

// Biblioteca de Reels + postagens + situação do Instagram
export const GET = api(async () => {
  const [reels, posts, ig] = await Promise.all([
    prisma.reel.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.igPost.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
    igPublishStatus(),
  ]);
  return { reels, posts, ig };
}, { module: "marketing" });

// Novo Reel: cria o registro e o espaço para enviar o vídeo em partes
export const POST = api(async (req) => {
  const b = await body<{ title: string; caption?: string; mime?: string; size?: number }>(req);
  if (!b.title?.trim()) throw new Error("Dê um nome ao Reel.");
  if (Number(b.size) > 100 * 1024 * 1024) throw new Error("Vídeo muito grande (máximo 100 MB).");
  const org = currentOrgId();
  const media = await prisma.productMedia.create({ data: { organizationId: org, productId: "__reel__", kind: "video", mime: b.mime || "video/mp4", name: b.title.slice(0, 120), size: Number(b.size) || 0 } });
  const reel = await prisma.reel.create({ data: { organizationId: org, title: b.title.trim().slice(0, 120), caption: (b.caption ?? "").slice(0, 2200), mediaId: media.id } });
  return { reel, mediaId: media.id };
}, { module: "marketing" });
