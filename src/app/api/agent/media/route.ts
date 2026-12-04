import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";
const MOD = ["whatsapp", "instagram"] as ("whatsapp" | "instagram")[];

export const GET = api(async () =>
  prisma.agentMedia.findMany({
    where: { organizationId: currentOrgId() },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, description: true, type: true, mimeType: true, fileName: true, url: true, active: true, createdAt: true },
  }), { module: MOD });

function typeFromMime(mime: string) {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  return "document";
}

// Cadastra uma mídia (arquivo em data URL de até ~4 MB) ou um link (cardápio online, link de pagamento...)
export const POST = api(async (req) => {
  const b = await body<{ name: string; description?: string; dataUrl?: string; fileName?: string; url?: string }>(req);
  if (!b.name?.trim()) throw new Error("Dê um nome para a mídia.");
  if (b.url) {
    if (!/^https?:\/\//.test(b.url)) throw new Error("Link inválido (use https://...).");
    return prisma.agentMedia.create({ data: { organizationId: currentOrgId(), name: b.name.trim(), description: b.description ?? "", type: "link", url: b.url } });
  }
  const m = b.dataUrl?.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) throw new Error("Envie um arquivo ou um link.");
  if (m[2].length > 5_600_000) throw new Error("Arquivo muito grande (máx. 4 MB).");
  return prisma.agentMedia.create({
    data: { organizationId: currentOrgId(), name: b.name.trim(), description: b.description ?? "", type: typeFromMime(m[1]), mimeType: m[1], fileName: b.fileName ?? b.name, data: m[2] },
    select: { id: true, name: true, type: true },
  });
}, { module: MOD });
