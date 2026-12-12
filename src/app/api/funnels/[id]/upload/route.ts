import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Foto ou vídeo curto das páginas do funil (servido publicamente pela mesma rota das fotos dos sites)
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const f = await prisma.funnel.findFirst({ where: { id, organizationId: currentOrgId() }, select: { id: true } });
  if (!f) throw new Error("Funil não encontrado.");
  const b = await body<{ data: string }>(req);
  const m = String(b.data ?? "").match(/^data:((?:image|video)\/[\w.+-]+);base64,(.+)$/);
  if (!m) throw new Error("Arquivo inválido. Envie uma foto (JPG/PNG/WebP) ou um vídeo MP4.");
  if (m[2].length > 28_000_000) throw new Error("Arquivo grande demais (máximo 20 MB).");
  const img = await prisma.storedImage.create({ data: { organizationId: currentOrgId(), data: m[2], mimeType: m[1], prompt: `site:funnel:${f.id}` } });
  return { url: `/api/public/site-image/${img.id}` };
}, { module: "funis" });
