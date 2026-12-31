import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { deliver } from "@/lib/attendant";
import { stageFor } from "@/lib/crm";
import { getConfig } from "@/lib/settings";
import { getEvent } from "@/lib/calendar";

export const dynamic = "force-dynamic";

export const GET = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const withMeeting = new URL(req.url).searchParams.get("meeting") === "1";
  const contact = await prisma.contact.findUnique({ where: { id } });
  if (!contact) throw new Error("Contato não encontrado.");
  const messages = await prisma.chatMessage.findMany({ where: { contactId: id }, orderBy: { createdAt: "asc" }, take: 300 });
  if (contact.unread) await prisma.contact.update({ where: { id }, data: { unread: 0 } });
  // Reunião do cliente (link do Meet) – só na abertura do card, para não consultar o Google a cada 5 s
  let meeting: { title: string; start: string; end: string; meetLink: string | null } | null = null;
  if (withMeeting && contact.appointmentEventId) {
    const cfg = await getConfig();
    if (cfg.GOOGLE_REFRESH_TOKEN) {
      const ev = await getEvent(contact.appointmentEventId).catch(() => null);
      if (ev) meeting = { title: ev.title, start: ev.start, end: ev.end, meetLink: ev.meetLink ?? null };
    }
  }
  // Quem visualizou: entregue / lida / ouvida de cada mensagem enviada
  const ids = messages.filter((m) => m.direction === "out" && m.externalId).map((m) => m.externalId!);
  const recs = ids.length ? await prisma.waReceipt.findMany({ where: { messageId: { in: ids } }, select: { messageId: true, status: true, deliveredAt: true, readAt: true, playedAt: true } }).catch(() => []) : [];
  const withSeen = messages.map((m) => ({ ...m, seen: m.externalId ? recs.find((r) => r.messageId === m.externalId) ?? null : null }));
  return { contact, messages: withSeen, meeting };
}, { module: "crm" });

// Atendente envia mensagem: a IA é pausada automaticamente para este contato
export const POST = api(async (req, ctx, app) => {
  const { id } = await ctx.params;
  const { text } = await body<{ text: string }>(req);
  if (!text?.trim()) throw new Error("Mensagem vazia.");
  const c = await prisma.contact.findUnique({ where: { id } });
  if (!c) throw new Error("Contato não encontrado.");
  if (c.channel === "manual") throw new Error("Este lead não tem WhatsApp/Instagram vinculado.");
  const to = c.channel === "whatsapp" ? c.phone || c.externalId : c.externalId;
  if (!c.aiPaused) {
    const h = Number((await getConfig()).HUMAN_REACTIVATE_HOURS ?? 24);
    await prisma.contact.update({ where: { id }, data: { aiPaused: true, aiPausedUntil: h > 0 ? new Date(Date.now() + h * 3600_000) : null, stageId: (await stageFor("human")).id } });
  }
  await deliver(c.channel as "whatsapp" | "instagram", to, c.id, text.trim(), { author: "human", senderName: app.name });
  return { ok: true };
}, { module: "crm" });
