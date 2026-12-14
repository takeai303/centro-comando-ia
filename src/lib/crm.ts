// CRM Kanban: colunas, contatos (pacientes), etiquetas e alertas
import { prisma, logActivity } from "./db";
import { currentOrgId } from "./context";

export type SystemKey = "new" | "ai" | "scheduled" | "human" | "done";

export const DEFAULT_STAGES: { name: string; color: string; systemKey: SystemKey }[] = [
  { name: "Novo Lead", color: "#8b5cf6", systemKey: "new" },
  { name: "Em Atendimento IA", color: "#22e58f", systemKey: "ai" },
  { name: "Agendado", color: "#38bdf8", systemKey: "scheduled" },
  { name: "Transferido p/ Humano", color: "#fbbf24", systemKey: "human" },
  { name: "Concluído", color: "#94a3b8", systemKey: "done" },
];

const TAG_COLORS = ["#22e58f", "#8b5cf6", "#38bdf8", "#f472b6", "#fbbf24", "#fb923c", "#f87171", "#a3e635"];

export async function ensureStages() {
  const organizationId = currentOrgId();
  const stages = await prisma.crmStage.findMany({ where: { organizationId }, orderBy: { position: "asc" } });
  if (stages.length) return stages;
  for (const [i, s] of DEFAULT_STAGES.entries()) {
    await prisma.crmStage.create({ data: { organizationId, name: s.name, color: s.color, systemKey: s.systemKey, position: i } });
  }
  return prisma.crmStage.findMany({ where: { organizationId }, orderBy: { position: "asc" } });
}

// Coluna ligada à automação; se o cliente apagou, usa a primeira coluna
export async function stageFor(key: SystemKey) {
  const stages = await ensureStages();
  return stages.find((s) => s.systemKey === key) ?? stages[0];
}

export async function ensureTags(names: string[]) {
  const organizationId = currentOrgId();
  const clean = [...new Set(names.map((n) => n.trim()).filter(Boolean))].slice(0, 10);
  for (const name of clean) {
    const exists = await prisma.crmTag.findFirst({ where: { organizationId, name } });
    if (!exists) {
      const count = await prisma.crmTag.count({ where: { organizationId } });
      await prisma.crmTag.create({ data: { organizationId, name, color: TAG_COLORS[count % TAG_COLORS.length] } });
    }
  }
  return clean;
}

export function mergeTags(current: unknown, add: string[]) {
  const base = Array.isArray(current) ? (current as string[]) : [];
  return [...new Set([...base, ...add])];
}

// Alertas falados pelo Secretário. O texto antes de ":" é a versão sem nome (privacidade).
export async function alert(message: string, kind: "lead" | "agenda" | "pagamento" | "geral" = "geral") {
  await logActivity(`alerta:${kind}`, message);
  // Pagamento recebido: avisa também no celular/PC/tablet com o app fechado (notificação push)
  if (kind === "pagamento") await import("./push").then((m) => m.pushToOrg()).catch(() => {});
}

export async function moveToStage(contactId: string, key: SystemKey) {
  const st = await stageFor(key);
  await prisma.contact.update({ where: { id: contactId }, data: { stageId: st.id } });
}

export async function addMessage(contactId: string, m: { direction: "in" | "out"; author: "patient" | "ai" | "human"; text: string; type?: "text" | "audio" | "media"; externalId?: string; kind?: string; senderName?: string }) {
  const organizationId = currentOrgId();
  const msg = await prisma.chatMessage.create({
    data: { organizationId, contactId, direction: m.direction, author: m.author, text: m.text, type: m.type ?? "text", kind: m.kind ?? "chat", externalId: m.externalId ?? null, senderName: (m.senderName ?? "").slice(0, 80) },
  });
  await prisma.contact.update({
    where: { id: contactId },
    data: {
      lastMessageAt: new Date(),
      lastMessagePreview: (m.type === "audio" ? "🎤 " : "") + m.text.slice(0, 140),
      ...(m.direction === "in" ? { unread: { increment: 1 }, lastInboundAt: new Date(), followupCount: 0 } : {}),
    },
  });
  return msg;
}

// Origem do lead pela primeira mensagem (e pelos dados de anúncio Click-to-WhatsApp)
export const ORIGINS = ["Anúncios", "Instagram", "Site", "Orgânico / Direto"] as const;
export function detectOrigin(text: string, opts: { fromAd?: boolean; channel?: string } = {}): string {
  const t = (text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (opts.fromAd || /\banuncio/.test(t)) return "Anúncios";
  if (opts.channel === "facebook") return "Facebook";
  if (opts.channel === "instagram" || /\binstagram\b|\binsta\b/.test(t)) return "Instagram";
  if (/\bsite\b/.test(t)) return "Site";
  return "Orgânico / Direto";
}
