// Quem visualizou: guarda cada mensagem enviada pelo WhatsApp e atualiza quando o WhatsApp avisa entregue / lida / ouvida.
// A leitura só chega de quem deixa a "confirmação de leitura" ligada no WhatsApp (os dois risquinhos azuis).
import { prisma } from "./db";
import { currentOrgId } from "./context";

export async function recordSent(messageId: string | undefined, to: string, preview: string, kind: "texto" | "áudio" | "mídia") {
  if (!messageId) return;
  const phone = String(to).split("@")[0].replace(/\D/g, "");
  if (!phone || to.endsWith("@g.us")) return;
  await prisma.waReceipt.create({ data: { organizationId: currentOrgId(), messageId, phone, preview: preview.slice(0, 300), kind } }).catch(() => {});
}

const RANK: Record<string, number> = { enviada: 0, entregue: 1, lida: 2, ouvida: 3 };
function toStatus(s: unknown): string | null {
  const v = String(s ?? "").toUpperCase();
  if (v === "DELIVERY_ACK" || v === "3" || v === "DELIVERED") return "entregue";
  if (v === "READ" || v === "4") return "lida";
  if (v === "PLAYED" || v === "5") return "ouvida";
  return null;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
// Evento messages.update da Evolution (v1 e v2)
export async function applyReceiptUpdates(data: any) {
  const list = Array.isArray(data) ? data : [data];
  for (const d of list) {
    const id = d?.keyId ?? d?.key?.id ?? d?.id;
    const st = toStatus(d?.status ?? d?.update?.status);
    if (!id || !st) continue;
    const fromMe = d?.fromMe ?? d?.key?.fromMe;
    if (fromMe === false) continue;
    const r = await prisma.waReceipt.findFirst({ where: { messageId: String(id) } });
    if (!r) continue;
    const now = new Date();
    const upd: Record<string, unknown> = {};
    if (RANK[st] > (RANK[r.status] ?? 0)) upd.status = st;
    if (!r.deliveredAt) upd.deliveredAt = now;
    if ((st === "lida" || st === "ouvida") && !r.readAt) upd.readAt = now;
    if (st === "ouvida" && !r.playedAt) upd.playedAt = now;
    if (Object.keys(upd).length) await prisma.waReceipt.update({ where: { id: r.id }, data: upd }).catch(() => {});
  }
}

// Lista para o painel: junta o nome do contato do CRM, do lead e da campanha de disparo
export async function listReceipts(o: { days?: number; status?: string; q?: string } = {}) {
  const since = new Date(Date.now() - (o.days ?? 7) * 86_400_000);
  const where: any = { sentAt: { gte: since } };
  if (o.status && RANK[o.status] !== undefined) where.status = o.status === "lida" ? { in: ["lida", "ouvida"] } : o.status;
  const rows = await prisma.waReceipt.findMany({ where, orderBy: { sentAt: "desc" }, take: 500 });
  const phones = [...new Set(rows.map((r) => r.phone))];
  const ids = rows.map((r) => r.messageId);
  const [contacts, leads, items] = await Promise.all([
    prisma.contact.findMany({ where: { OR: [{ phone: { in: phones } }, { externalId: { in: phones.map((p) => `${p}@s.whatsapp.net`) } }] }, select: { id: true, name: true, phone: true, externalId: true } }),
    prisma.prospectLead.findMany({ where: { phone: { in: phones } }, select: { phone: true, name: true, company: true } }),
    prisma.broadcastItem.findMany({ where: { externalId: { in: ids } }, select: { externalId: true, name: true, company: true, campaign: { select: { name: true } } } }),
  ]);
  const byPhone = (p: string) => contacts.find((c) => c.phone.replace(/\D/g, "") === p || c.externalId.startsWith(p));
  const out = rows.map((r) => {
    const c = byPhone(r.phone); const l = leads.find((x) => x.phone === r.phone); const it = items.find((x) => x.externalId === r.messageId);
    return {
      ...r,
      name: it?.name || c?.name || l?.name || "",
      company: it?.company || l?.company || "",
      contactId: c?.id ?? null,
      origin: it ? `Disparo: ${it.campaign.name}` : "Conversa / follow-up",
    };
  });
  const q = (o.q ?? "").toLowerCase().trim();
  const filtered = q ? out.filter((r) => `${r.name} ${r.company} ${r.phone} ${r.preview} ${r.origin}`.toLowerCase().includes(q)) : out;
  const count = (s: string[]) => out.filter((r) => s.includes(r.status)).length;
  return { rows: filtered, totals: { enviadas: out.length, entregues: count(["entregue", "lida", "ouvida"]), lidas: count(["lida", "ouvida"]), ouvidas: count(["ouvida"]) } };
}
