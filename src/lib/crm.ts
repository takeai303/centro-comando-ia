// CRM Kanban: colunas, contatos (pacientes), etiquetas e alertas
import { prisma, logActivity } from "./db";
import { currentOrgId } from "./context";

export type SystemKey = "new" | "ai" | "followup" | "scheduled" | "human" | "won" | "done";

export const DEFAULT_STAGES: { name: string; color: string; systemKey: SystemKey }[] = [
  { name: "Novo Lead", color: "#8b5cf6", systemKey: "new" },
  { name: "Em Atendimento IA", color: "#22e58f", systemKey: "ai" },
  { name: "Follow-up", color: "#ef4444", systemKey: "followup" },
  { name: "Agendado", color: "#38bdf8", systemKey: "scheduled" },
  { name: "Transferido p/ Humano", color: "#fbbf24", systemKey: "human" },
  { name: "Comprou", color: "#16a34a", systemKey: "won" },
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

// Termômetro do lead no CRM: uma etiqueta só por vez (verde, amarelo ou vermelho)
export const INTEREST_TAGS = { interessado: ["Interessado", "#22c55e"], curioso: ["Curioso", "#fbbf24"], desinteressado: ["Desinteressado", "#ef4444"] } as const;
export async function ensureColoredTag(name: string, color: string) {
  const organizationId = currentOrgId();
  const t = await prisma.crmTag.findFirst({ where: { organizationId, name } });
  if (!t) await prisma.crmTag.create({ data: { organizationId, name, color } }).catch(() => {});
}
export async function setInterest(contactId: string, level: keyof typeof INTEREST_TAGS) {
  const [name, color] = INTEREST_TAGS[level];
  await ensureColoredTag(name, color);
  const c = await prisma.contact.findUnique({ where: { id: contactId }, select: { tags: true } });
  const others = Object.values(INTEREST_TAGS).map((x) => x[0] as string);
  const cur = (Array.isArray(c?.tags) ? (c!.tags as string[]) : []).filter((t) => !others.includes(t));
  await prisma.contact.update({ where: { id: contactId }, data: { tags: [...cur, name] as never } });
  // Sem interesse: além da etiqueta, joga o card para a coluna vermelha de "Sem interesse" (se existir no Kanban)
  if (level === "desinteressado") {
    const st = await prisma.crmStage.findFirst({
      where: { organizationId: currentOrgId(), OR: ["sem interesse", "desinteress", "perdido", "não interess", "nao interess"].map((n) => ({ name: { contains: n, mode: "insensitive" as const } })) },
      select: { id: true },
    });
    if (st) await prisma.contact.update({ where: { id: contactId }, data: { stageId: st.id } });
  }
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
  // Follow-up e Comprou: só move se a coluna existir (não joga o lead na primeira coluna por engano)
  const st = key === "followup" || key === "won" ? (await ensureStages()).find((s) => s.systemKey === key) : await stageFor(key);
  if (!st) return;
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
