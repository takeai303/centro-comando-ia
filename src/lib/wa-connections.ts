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
