import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { loadConnection, encKey } from "@/lib/wa-connections";
import { setupConnection, connectionStatus, removeConnection } from "@/lib/whatsapp";

export const maxDuration = 26;

// GET ?qr=1 → status + QR Code da conexão extra
export const GET = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const c = await loadConnection(id);
  if (!c) throw new Error("Conexão não encontrada.");
  const withQr = new URL(req.url).searchParams.get("qr") === "1";
  return connectionStatus(c, withQr);
}, { module: "whatsapp" });

// POST → cria a instância na Evolution e configura o webhook (gera o QR Code em seguida)
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const c = await loadConnection(id);
  if (!c) throw new Error("Conexão não encontrada.");
  await setupConnection(c, req);
  return connectionStatus(c, true);
}, { module: "whatsapp" });

export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ name?: string; url?: string; apiKey?: string; agentId?: string | null }>(req);
  const data: Record<string, unknown> = {};
  if (b.name !== undefined) data.name = b.name.trim().slice(0, 40);
  if (b.url !== undefined) data.url = b.url.trim();
  if (b.apiKey !== undefined && b.apiKey !== "••••••") data.apiKey = encKey(b.apiKey.trim());
  if (b.agentId !== undefined) data.agentId = b.agentId || null;
  return prisma.waConnection.update({ where: { id }, data });
}, { module: "whatsapp" });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const c = await loadConnection(id);
  if (c) await removeConnection(c).catch(() => {});
  await prisma.waConnection.delete({ where: { id } });
  return { ok: true };
}, { module: "whatsapp" });
