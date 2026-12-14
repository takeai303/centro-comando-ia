import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId, withSystem } from "@/lib/context";
import { getConfig } from "@/lib/settings";
import { createEvent } from "@/lib/calendar";
import { sendText } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

// Reunião da equipe: cria o Google Meet (Google Agenda conectada) ou usa o link do Teams colado,
// e avisa todo o time no chat do escritório, no WhatsApp de cada vendedor e no grupo de avisos.
export const POST = api(async (req, _ctx, app) => {
  if (app.role === "contador") throw new Error("Sem permissão.");
  const b = await body<{ provider: "meet" | "teams"; link?: string; title?: string; start?: string; minutes?: number; whatsapp?: boolean }>(req);
  const organizationId = currentOrgId();
  const title = (b.title || "Reunião da equipe").trim().slice(0, 120);
  const start = b.start ? new Date(b.start) : new Date(Date.now() + 60_000);
  if (isNaN(start.getTime())) throw new Error("Data/hora inválida.");
  const end = new Date(start.getTime() + Math.max(15, Math.min(240, Number(b.minutes) || 60)) * 60_000);
  const [users, sellers] = await Promise.all([
    withSystem(() => prisma.user.findMany({ where: { organizationId }, select: { email: true } })),
    prisma.seller.findMany({ where: { organizationId, active: true }, select: { email: true, whatsapp: true, name: true } }),
  ]);
  let link = (b.link ?? "").trim();
  if (b.provider === "teams") {
    if (!/^https:\/\/([\w-]+\.)*(teams\.microsoft\.com|teams\.live\.com)\//i.test(link)) throw new Error("Cole o link da reunião do Teams (começa com https://teams.microsoft.com/ ou https://teams.live.com/).");
  } else {
    const emails = [...new Set([...users.map((u) => u.email), ...sellers.map((s) => s.email)].filter((e) => /^\S+@\S+\.\S+$/.test(e ?? "")))];
    const ev = await createEvent({ title, start: start.toISOString(), end: end.toISOString(), attendees: emails, meet: true, description: "Reunião da equipe criada pelo Escritório Virtual." })
      .catch((e) => { throw new Error(`Não consegui criar o Google Meet: ${(e as Error).message}. Conecte a Google Agenda em Configurações.`); });
    link = ev.meetLink ?? "";
    if (!link) throw new Error("O Google não devolveu o link do Meet. Tente de novo em alguns segundos.");
  }
  const when = start.toLocaleString("pt-BR", { timeZone: (await getConfig()).TIMEZONE || "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const text = `📹 ${title} (${b.provider === "teams" ? "Microsoft Teams" : "Google Meet"}) – ${when}\nEntre pelo link: ${link}`;
  await prisma.teamMessage.create({ data: { organizationId, userId: app.userId, userName: app.name, role: app.role === "vendedor" ? "Vendedor" : "Admin", text } });
  let sent = 0;
  if (b.whatsapp !== false) {
    for (const s of sellers) if (s.whatsapp) { await sendText(s.whatsapp, `Olá, ${s.name.split(" ")[0]}! ${text}`).then(() => sent++).catch(() => {}); }
    const grp = (await getConfig()).TEAM_SALES_GROUP;
    if (grp) await sendText(grp, text).then(() => sent++).catch(() => {});
  }
  return { ok: true, link, sentWhatsApp: sent };
});
