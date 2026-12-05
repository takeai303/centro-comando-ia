// Conexões WhatsApp extras (Conexão 2, 3 e 4) – a Conexão 1 é a principal já existente
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { encrypt, decrypt } from "./crypto";
import type { WaConnRow } from "./whatsapp";

export async function loadConnection(id: string): Promise<WaConnRow | null> {
  const c = await prisma.waConnection.findUnique({ where: { id } }).catch(() => null);
  if (!c) return null;
  let apiKey = "";
  try { apiKey = c.apiKey ? decrypt(c.apiKey) : ""; } catch { apiKey = ""; }
  return { ...c, apiKey };
}

export async function listConnections() {
  const rows = await prisma.waConnection.findMany({ where: { organizationId: currentOrgId() }, orderBy: { slot: "asc" } });
  return rows.map((r) => ({ ...r, apiKey: r.apiKey ? "••••••" : "" }));
}

export const encKey = (k: string) => (k ? encrypt(k) : "");

// ── Limite de conexões (QR Codes) contratado por cliente + venda de conexões adicionais ──
export const WA_MAX = 4;
export async function waLimitInfo(orgId: string, unlimited = false) {
  const { withSystem } = await import("@/lib/context");
  const { getMasterConfig } = await import("@/lib/settings");
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId }, select: { waLimit: true, isMaster: true } }));
  const master = await getMasterConfig();
  const price = Number(String(master.WA_ADDON_PRICE || "49.90").replace(",", ".")) || 49.9;
  const limit = unlimited || org?.isMaster ? WA_MAX : Math.min(WA_MAX, Math.max(1, org?.waLimit ?? 1));
  return { limit, price, canBuy: !!master.ASAAS_API_KEY && limit < WA_MAX };
}
