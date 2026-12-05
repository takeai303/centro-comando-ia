import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { getConfig, saveSettings } from "@/lib/settings";
import { listConnections, encKey, waLimitInfo } from "@/lib/wa-connections";

export const dynamic = "force-dynamic";

// Lista a conexão principal (Conexão 1) + até 3 conexões extras
export const GET = api(async (_req, _ctx, app) => {
  const cfg = await getConfig();
  const info = await waLimitInfo(currentOrgId(), app.isSuperAdmin && !app.impersonating);
  // Campos técnicos (URL/API Key/instância) nunca vão para a tela do cliente
  const connections = (await listConnections()).map((c: { id: string; slot: number; name: string; agentId: string | null }) => ({ id: c.id, slot: c.slot, name: c.name, agentId: c.agentId }));
  return { main: { number: cfg.WA_NUMBER ?? "", agentId: cfg.WA_MAIN_AGENT_ID || null, name: cfg.WA_MAIN_NAME || "" }, connections, ...info };
}, { module: "whatsapp" });

export const POST = api(async (req, _ctx, app) => {
  const b = await body<{ slot?: number; name?: string; instance?: string; url?: string; apiKey?: string; agentId?: string | null; mainAgentId?: string | null; mainName?: string }>(req);
  if (b.mainAgentId !== undefined || b.mainName !== undefined) {
    await saveSettings({ ...(b.mainAgentId !== undefined ? { WA_MAIN_AGENT_ID: b.mainAgentId ?? "" } : {}), ...(b.mainName !== undefined ? { WA_MAIN_NAME: b.mainName.trim().slice(0, 40) } : {}) });
    return { ok: true };
  }
  const organizationId = currentOrgId();
  const { limit } = await waLimitInfo(organizationId, app.isSuperAdmin && !app.impersonating);
  // Servidor/chave: só o Super Admin pode apontar outro servidor; o cliente sempre usa o servidor mestre da plataforma
  if (!(app.isSuperAdmin && !app.impersonating)) { b.url = ""; b.apiKey = ""; b.instance = ""; }
  const used = (await prisma.waConnection.findMany({ where: { organizationId }, select: { slot: true } })).map((x) => x.slot);
  const slot = Number(b.slot) || [2, 3, 4].find((s) => !used.includes(s));
  if (!slot || slot < 2 || slot > 4 || used.includes(slot)) throw new Error("Você já tem as 4 conexões (a principal + 3 extras).");
  if (slot > limit) throw new Error(`Seu plano permite ${limit} conexão(ões) de WhatsApp. Libere uma conexão adicional para usar este número.`);
  const instance = (b.instance?.trim() || `scala_${organizationId}_${slot}`).replace(/[^\w-]/g, "_").slice(0, 60);
  return prisma.waConnection.create({
    data: { organizationId, slot, name: b.name?.trim() || `Conexão ${slot}`, instance, url: b.url?.trim() ?? "", apiKey: encKey(b.apiKey?.trim() ?? ""), agentId: b.agentId || null },
  });
}, { module: "whatsapp" });
