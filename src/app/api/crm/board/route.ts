import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { ensureStages } from "@/lib/crm";
import { getConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

// Kanban completo com filtros por etiqueta, coluna (status) e data
export const GET = api(async (req) => {
  const sp = new URL(req.url).searchParams;
  const organizationId = currentOrgId();
  const stages = await ensureStages();
  const where: Record<string, unknown> = { organizationId };
  if (sp.get("stage")) where.stageId = sp.get("stage");
  if (sp.get("channel")) where.channel = sp.get("channel");
  if (sp.get("origin")) where.origin = sp.get("origin");
  const dateField = sp.get("dateField") === "appointment" ? "appointmentAt" : "createdAt";
  if (sp.get("from") || sp.get("to")) {
    where[dateField] = {
      ...(sp.get("from") ? { gte: new Date(sp.get("from") + "T00:00:00") } : {}),
      ...(sp.get("to") ? { lte: new Date(sp.get("to") + "T23:59:59") } : {}),
    };
  }
  let contacts = await prisma.contact.findMany({ where, orderBy: [{ lastMessageAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }], take: 500 });
  const tag = sp.get("tag");
  if (tag) contacts = contacts.filter((c) => Array.isArray(c.tags) && (c.tags as string[]).includes(tag));
  const q = sp.get("q")?.toLowerCase();
  if (q) contacts = contacts.filter((c) => `${c.name} ${c.phone} ${c.procedure}`.toLowerCase().includes(q));
  const tags = await prisma.crmTag.findMany({ where: { organizationId }, orderBy: { name: "asc" } });
  // Quem está atendendo cada conversa: a IA (nome do agente da conexão) ou um atendente humano
  const cfg = await getConfig();
  const [agents, conns] = await Promise.all([
    prisma.aiAgent.findMany({ where: { organizationId }, select: { id: true, name: true } }).catch(() => []),
    prisma.waConnection.findMany({ where: { organizationId }, select: { id: true, agentId: true } }).catch(() => []),
  ]);
  const agentName = (id?: string | null) => (agents.find((a) => a.id === id)?.name ?? "").split(/[–-]/)[0].trim();
  const mainName = agentName(cfg.WA_MAIN_AGENT_ID) || agentName(conns.find((c) => c.agentId)?.agentId) || String(cfg.AGENT_NAME || "").split(/[–-]/)[0].trim();
  const withWho = contacts.map((c) => {
    const ia = (c.channel === "whatsapp" && c.waConnection ? agentName(conns.find((x) => x.id === c.waConnection)?.agentId) : "") || mainName;
    return { ...c, attendant: c.aiPaused ? "Atendente humano" : `IA${ia ? ` · ${ia}` : ""}` };
  });
  // Quem visualizou: a última mensagem enviada a cada contato (entregue / lida / ouvida)
  const digits = (c: { phone: string; externalId: string }) => (c.phone || "").replace(/\D/g, "") || (c.externalId.endsWith("@s.whatsapp.net") ? c.externalId.split("@")[0] : "");
  const phones = [...new Set(withWho.map(digits).filter(Boolean))];
  const recs = phones.length ? await prisma.waReceipt.findMany({ where: { organizationId, phone: { in: phones }, sentAt: { gte: new Date(Date.now() - 60 * 86_400_000) } }, orderBy: { sentAt: "desc" }, select: { phone: true, status: true, sentAt: true, deliveredAt: true, readAt: true, playedAt: true } }).catch(() => []) : [];
  const last = new Map<string, (typeof recs)[number]>();
  for (const r of recs) if (!last.has(r.phone)) last.set(r.phone, r);
  const withSeen = withWho.map((c) => ({ ...c, seen: last.get(digits(c)) ?? null }));
  const lastModel = await prisma.setting.findUnique({ where: { organizationId_key: { organizationId, key: "WHATSAPP_MODEL_LAST" } } }).catch(() => null);
  const [aiModel, aiModelAt] = (lastModel?.value ?? "").split("|");
  return { stages, contacts: withSeen, tags, aiModel: aiModel || null, aiModelAt: aiModelAt || null };
}, { module: "crm" });
