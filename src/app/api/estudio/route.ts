import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const maxDuration = 26;

// Estúdio de Vídeo: lista os vídeos, cria vídeo animado, começa o envio do vídeo do cliente e manda editar
export const GET = api(async () => {
  const { listJobs } = await import("@/lib/estudio");
  return { jobs: await listJobs() };
}, { module: "especialistas" });

export const POST = api(async (req) => {
  const b = await body<{ acao: string; produto?: string; descricao?: string; publico?: string; estilo?: string; name?: string; mime?: string; size?: number; mediaId?: string; cortar?: boolean; marca?: boolean; id?: string; cerebro?: string; pedido?: string }>(req);
  const e = await import("@/lib/estudio");
  if (b.acao === "criar") return e.startMotion({ produto: String(b.produto ?? ""), descricao: String(b.descricao ?? ""), publico: b.publico, estilo: b.estilo, cerebro: b.cerebro });
  if (b.acao === "enviar") {
    if (!/^video\//.test(String(b.mime))) throw new Error("Envie um vídeo (MP4 ou MOV).");
    if (Number(b.size) > 120 * 1024 * 1024) throw new Error("Vídeo muito grande: até 120 MB (cerca de 3 minutos).");
    return prisma.productMedia.create({ data: { organizationId: currentOrgId(), productId: "estudio:src", kind: "video", mime: String(b.mime), name: String(b.name ?? "Meu vídeo").slice(0, 80), size: Number(b.size) || 0 } });
  }
  if (b.acao === "editar") return e.startEdit({ mediaId: String(b.mediaId ?? ""), cortar: b.cortar, marca: b.marca, cerebro: b.cerebro, pedido: b.pedido });
  if (b.acao === "excluir") { await e.deleteJob(String(b.id ?? "")); return { ok: true }; }
  if (b.acao === "whatsapp") return e.sendJobWhatsapp(String(b.id ?? ""));
  throw new Error("Ação inválida.");
}, { module: "especialistas" });
