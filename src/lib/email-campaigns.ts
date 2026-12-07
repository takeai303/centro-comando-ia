// E-mail marketing com fila no servidor: envio agora ou agendado (dia e hora), e métricas
// de abertura (pixel), clique (links rastreados) e conversão (pedido de pagamento no checkout).
import { prisma, logActivity } from "./db";
import { withOrg, withSystem } from "./context";
import { sendBrevo, textToEmailHtml } from "./brevo";
import { appUrl } from "./settings";
import { escapeHtml } from "./email";

const BATCH = 25; // e-mails por rodada (a fila roda a cada minuto e também enquanto o painel está aberto)

export type NewEmailCampaign = { name?: string; subject: string; body: string; recipients: { email: string; name?: string }[]; scheduledAt?: string | null; start?: boolean };

export async function createEmailCampaign(organizationId: string, d: NewEmailCampaign) {
  if (!d.subject?.trim() || !d.body?.trim()) throw new Error("Escreva o assunto e a mensagem.");
  const seen = new Set<string>();
  const list = (d.recipients ?? [])
    .map((r) => ({ email: String(r.email ?? "").trim().toLowerCase(), name: String(r.name ?? "").trim() }))
    .filter((r) => /^\S+@\S+\.\S+$/.test(r.email) && !seen.has(r.email) && seen.add(r.email));
  if (!list.length) throw new Error("Selecione ou cole pelo menos um e-mail válido.");
  let status = d.start ? "sending" : "draft";
  let scheduledAt: Date | null = null;
  if (d.scheduledAt) {
    scheduledAt = new Date(d.scheduledAt);
    if (isNaN(scheduledAt.getTime())) throw new Error("Data do agendamento inválida.");
    if (scheduledAt.getTime() < Date.now() - 60_000) throw new Error("Escolha uma data e hora no futuro.");
    status = "scheduled";
  }
  const c = await prisma.emailCampaign.create({ data: { organizationId, name: d.name?.trim() || d.subject.slice(0, 60), subject: d.subject, body: d.body, status, scheduledAt } });
  await prisma.emailRecipient.createMany({ data: list.map((r) => ({ organizationId, campaignId: c.id, email: r.email, name: r.name })) });
  await logActivity("marketing", `Campanha de e-mail ${status === "scheduled" ? `agendada para ${scheduledAt!.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "criada"}: ${c.name} (${list.length} contatos)`);
  return c;
}

const fillName = (s: string, name: string) => s.replace(/\{nome\}/gi, (name || "").trim().split(/\s+/)[0] || "");

// HTML final com links rastreados e pixel de abertura
export function trackedHtml(body: string, recipientId: string) {
  const base = appUrl();
  let html = /<\w+[^>]*>/.test(body) ? body : escapeHtml(body).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, "<br>");
  html = html.replace(/href=(["'])(https?:\/\/[^"']+)\1/gi, (_m, q, url) => `href=${q}${base}/api/public/em/c/${recipientId}?u=${encodeURIComponent(url.replace(/&amp;/g, "&"))}${q}`);
  return textToEmailHtml(html) + `<img src="${base}/api/public/em/o/${recipientId}" width="1" height="1" alt="" style="display:block;border:0;width:1px;height:1px" />`;
}

// Envia a próxima leva de uma campanha (seguro contra chamadas simultâneas: cada destinatário é "reservado" antes)
export async function tickEmailCampaign(id: string) {
  const c = await prisma.emailCampaign.findUnique({ where: { id } });
  if (!c) return { sent: 0, status: "missing" };
  if (c.status === "scheduled" && c.scheduledAt && c.scheduledAt <= new Date()) {
    await prisma.emailCampaign.updateMany({ where: { id, status: "scheduled" }, data: { status: "sending" } });
    c.status = "sending";
  }
  if (c.status !== "sending") return { sent: 0, status: c.status };
  const batch = await prisma.emailRecipient.findMany({ where: { campaignId: id, status: "PENDING" }, orderBy: { id: "asc" }, take: BATCH });
  if (!batch.length) {
    await prisma.emailRecipient.updateMany({ where: { campaignId: id, status: "SENDING" }, data: { status: "ERROR", error: "Envio interrompido. Use “Reenviar erros”." } });
    await prisma.emailCampaign.update({ where: { id }, data: { status: "done" } });
    await logActivity("marketing", `Campanha de e-mail concluída: ${c.name}`);
    return { sent: 0, status: "done" };
  }
  let sent = 0;
  for (const r of batch) {
    const claim = await prisma.emailRecipient.updateMany({ where: { id: r.id, status: "PENDING" }, data: { status: "SENDING" } });
    if (claim.count !== 1) continue;
    try {
      await sendBrevo({ to: [{ email: r.email, name: r.name || undefined }], subject: fillName(c.subject, r.name), htmlContent: trackedHtml(fillName(c.body, r.name), r.id) });
      await prisma.emailRecipient.update({ where: { id: r.id }, data: { status: "SENT", sentAt: new Date(), error: null } });
      sent++;
    } catch (e) {
      const msg = (e as Error).message.slice(0, 300);
      await prisma.emailRecipient.update({ where: { id: r.id }, data: { status: "ERROR", error: msg } });
      // Brevo não configurada ou chave inválida: pausa para não marcar a lista inteira como erro
      if (/configure|api key|api-key|unauthorized|401|403|BREVO/i.test(msg)) {
        await prisma.emailCampaign.update({ where: { id }, data: { status: "paused" } });
        return { sent, status: "paused", error: msg };
      }
    }
  }
  return { sent, status: "sending" };
}

// Chamado a cada minuto pela função agendada
export async function runEmailCampaigns() {
  const now = new Date();
  const due = await withSystem(() => prisma.emailCampaign.findMany({
    where: { OR: [{ status: "sending" }, { status: "scheduled", scheduledAt: { lte: now } }] },
    select: { id: true, organizationId: true }, take: 20,
  }));
  let sent = 0;
  for (const c of due) {
    const r = await withOrg(c.organizationId, () => tickEmailCampaign(c.id)).catch(() => ({ sent: 0 }));
    sent += r.sent;
  }
  return { campaigns: due.length, sent };
}

// Pessoa da lista que abriu um pedido de pagamento em até 30 dias depois do envio = conversão
export async function markEmailConversion(email: string) {
  const e = String(email ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(e)) return;
  await prisma.emailRecipient.updateMany({
    where: { email: e, status: "SENT", convertedAt: null, sentAt: { gte: new Date(Date.now() - 30 * 86400_000) } },
    data: { convertedAt: new Date() },
  }).catch(() => {});
}

export type EmailStats = { sent: number; opened: number; clicked: number; converted: number; errors: number; pending: number; openRate: number; clickRate: number; convRate: number };
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);

export async function emailStats(campaignId?: string): Promise<EmailStats> {
  const where = campaignId ? { campaignId } : {};
  const [sent, opened, clicked, converted, errors, pending] = await Promise.all([
    prisma.emailRecipient.count({ where: { ...where, status: "SENT" } }),
    prisma.emailRecipient.count({ where: { ...where, status: "SENT", openedAt: { not: null } } }),
    prisma.emailRecipient.count({ where: { ...where, status: "SENT", clickedAt: { not: null } } }),
    prisma.emailRecipient.count({ where: { ...where, status: "SENT", convertedAt: { not: null } } }),
    prisma.emailRecipient.count({ where: { ...where, status: "ERROR" } }),
    prisma.emailRecipient.count({ where: { ...where, status: { in: ["PENDING", "SENDING"] } } }),
  ]);
  return { sent, opened, clicked, converted, errors, pending, openRate: pct(opened, sent), clickRate: pct(clicked, sent), convRate: pct(converted, sent) };
}
