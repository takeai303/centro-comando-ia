// Agendamento de reunião com Google Meet (usado pela IA do WhatsApp, Instagram/ManyChat e Secretária)
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { getConfig } from "./settings";
import { createEvent, listEvents } from "./calendar";
import { sendBrevo } from "./brevo";
import { escapeHtml } from "./email";
import { alert, moveToStage } from "./crm";
import { dataCompleta } from "./format";

function tzOffsetStr(tz: string, at = new Date()) {
  const s = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value || "GMT-03:00";
  const m = s.match(/GMT([+-]\d{2}):?(\d{2})?/);
  return m ? `${m[1]}:${m[2] ?? "00"}` : "-03:00";
}

// "2026-12-05T15:00" (hora local) ou ISO completo → Date
export function parseLocalDateTime(v: string, tz: string) {
  const s = String(v ?? "").trim().replace(" ", "T");
  if (!s) throw new Error("Data/hora não informada.");
  const iso = /([zZ]|[+-]\d{2}:?\d{2})$/.test(s) ? s : `${s.length === 10 ? `${s}T09:00` : s}${/T\d{2}:\d{2}$/.test(s) ? ":00" : ""}${tzOffsetStr(tz)}`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) throw new Error(`Data inválida: ${v}`);
  return d;
}

export type MeetingInput = { contactId?: string | null; name: string; email: string; start: string; durationMin?: number; summary?: string; channel?: string; phone?: string };

export async function scheduleMeeting(i: MeetingInput) {
  const cfg = await getConfig();
  const tz = cfg.TIMEZONE || "America/Sao_Paulo";
  const email = String(i.email ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("E-mail do cliente inválido. Peça o e-mail correto.");
  const start = parseLocalDateTime(i.start, tz);
  if (start.getTime() < Date.now() - 5 * 60_000) throw new Error("Esse horário já passou. Ofereça um horário futuro.");
  const dur = (Number(i.durationMin) || Number(cfg.AGENT_SLOT_MINUTES) || 60) * 60_000;
  const end = new Date(start.getTime() + dur);
  // Confere conflito na agenda
  const busy = await listEvents(new Date(start.getTime() - 1), new Date(end.getTime() + 1)).catch(() => []);
  const conflict = busy.find((e) => !e.allDay && Date.parse(e.start) < end.getTime() && Date.parse(e.end) > start.getTime());
  if (conflict) throw new Error(`Horário ocupado (${dataCompleta(conflict.start, tz)}). Ofereça outro horário livre.`);

  const company = cfg.BUSINESS_NAME || "nossa equipe";
  const ev = await createEvent({
    title: `Reunião – ${i.name || email}${cfg.BUSINESS_NAME ? ` | ${cfg.BUSINESS_NAME}` : ""}`,
    start: start.toISOString(),
    end: end.toISOString(),
    description: [
      i.summary ? `Resumo do atendimento: ${i.summary}` : "Reunião agendada pelo atendimento automático.",
      "",
      `Cliente: ${i.name || "-"}`,
      `E-mail: ${email}`,
      i.phone ? `Telefone: ${i.phone}` : "",
      i.channel ? `Canal: ${i.channel}` : "",
    ].filter((l) => l !== undefined).join("\n"),
    attendees: [email],
    meet: true,
  });
  const quando = dataCompleta(ev.start, tz);
  if (i.contactId) {
    await prisma.contact.update({ where: { id: i.contactId }, data: { appointmentAt: start, appointmentEventId: ev.id, email, ...(i.name ? {} : {}) } }).catch(() => {});
    await moveToStage(i.contactId, "scheduled").catch(() => {});
  }
  await alert(`Reunião agendada: ${i.name || email} – ${quando}`, "agenda");

  // E-mail complementar em português via Brevo (se configurada)
  let brevo = false;
  if (cfg.BREVO_API_KEY && cfg.BREVO_SENDER_EMAIL) {
    const first = escapeHtml((i.name || "").split(" ")[0] || "Olá");
    const btn = ev.meetLink
      ? `<p style="text-align:center;margin:28px 0"><a href="${ev.meetLink}" style="background:#16a34a;color:#fff;text-decoration:none;padding:14px 26px;border-radius:10px;font-weight:bold;display:inline-block">Entrar no Google Meet</a></p><p style="font-size:13px;color:#555;text-align:center">Link: <a href="${ev.meetLink}">${ev.meetLink}</a></p>`
      : "";
    await sendBrevo({
      to: [{ email, name: i.name }],
      subject: `Reunião confirmada – ${quando}`,
      htmlContent: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937">
        <h2 style="margin:0 0 12px;color:#111827">Sua reunião está confirmada ✅</h2>
        <p>${first}, tudo certo! Seguem os detalhes da sua reunião com ${escapeHtml(company)}:</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:15px">
          <tr><td style="padding:8px 0;color:#6b7280">Data e horário</td><td style="padding:8px 0;font-weight:bold;text-transform:capitalize">${escapeHtml(quando)}</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280">Duração</td><td style="padding:8px 0;font-weight:bold">${Math.round(dur / 60000)} minutos</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280">Local</td><td style="padding:8px 0;font-weight:bold">Google Meet (online)</td></tr>
        </table>
        ${btn}
        <p style="font-size:13px;color:#6b7280">Você também recebeu o convite oficial do Google Agenda neste e-mail. Até lá!</p>
      </div>`,
    }).then(() => { brevo = true; }).catch(() => {});
  }
  return { id: ev.id, start: ev.start, quando, meetLink: ev.meetLink ?? null, email, brevo };
}
