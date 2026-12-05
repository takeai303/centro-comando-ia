import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { getConfig, saveSettings } from "@/lib/settings";
import { listConnections, encKey } from "@/lib/wa-connections";

export const dynamic = "force-dynamic";

// Lista a conexão principal (Conexão 1) + até 3 conexões extras
export const GET = api(async () => {
  const cfg = await getConfig();
  return { main: { number: cfg.WA_NUMBER ?? "", agentId: cfg.WA_MAIN_AGENT_ID || null }, connections: await listConnections() };
}, { module: "whatsapp" });

export const POST = api(async (req) => {
  const b = await body<{ slot?: number; name?: string; instance?: string; url?: string; apiKey?: string; agentId?: string | null; mainAgentId?: string | null }>(req);
  if (b.mainAgentId !== undefined) { await saveSettings({ WA_MAIN_AGENT_ID: b.mainAgentId ?? "" }); return { ok: true }; }
  const organizationId = currentOrgId();
  const used = (await prisma.waConnection.findMany({ where: { organizationId }, select: { slot: true } })).map((x) => x.slot);
  const slot = Number(b.slot) || [2, 3, 4].find((s) => !used.includes(s));
  if (!slot || slot < 2 || slot > 4 || used.includes(slot)) throw new Error("Você já tem as 4 conexões (a principal + 3 extras).");
  const instance = (b.instance?.trim() || `scala_${organizationId}_${slot}`).replace(/[^\w-]/g, "_").slice(0, 60);
  return prisma.waConnection.create({
    data: { organizationId, slot, name: b.name?.trim() || `Conexão ${slot}`, instance, url: b.url?.trim() ?? "", apiKey: encKey(b.apiKey?.trim() ?? ""), agentId: b.agentId || null },
  });
}, { module: "whatsapp" });
