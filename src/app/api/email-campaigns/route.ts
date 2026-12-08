import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { createEmailCampaign, emailStats, tickEmailCampaign, type NewEmailCampaign } from "@/lib/email-campaigns";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Lista as campanhas com as métricas de cada uma + o total geral
export const GET = api(async () => {
  const list = await prisma.emailCampaign.findMany({ orderBy: { createdAt: "desc" }, take: 50, select: { id: true, name: true, subject: true, status: true, scheduledAt: true, createdAt: true } });
  const items = await Promise.all(list.map(async (c) => ({ ...c, stats: await emailStats(c.id) })));
  return { total: await emailStats(), campaigns: items };
}, { module: "marketing" });

// Cria a campanha: enviar agora (start) ou agendar (scheduledAt). test: manda só para um e-mail, na hora, e devolve o erro da Brevo se houver

export const POST = api(async (req) => {
  const b = await body<NewEmailCampaign & { test?: string }>(req);
  if (b.test) {
    const { sendBrevo, textToEmailHtml } = await import("@/lib/brevo");
    const to = String(b.test).trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(to)) throw new Error("Informe um e-mail válido para o teste.");
    const fill = (s: string) => s.replace(/\{nome\}/gi, "Teste");
    const r = await sendBrevo({ to: [{ email: to }], subject: `[TESTE] ${fill(b.subject || "Teste do e-mail marketing")}`, htmlContent: textToEmailHtml(fill(b.body || "Teste")) });
    return { ok: true, messageId: r.messageId ?? "", message: `A Brevo aceitou o envio para ${to}. Confira a caixa de entrada e o spam em 1 a 2 minutos. Se não chegar, veja o histórico em Brevo → Transacional → Logs.` };
  }
  const c = await createEmailCampaign(currentOrgId(), b);
  if (c.status === "sending") await tickEmailCampaign(c.id).catch(() => {});
  return c;
}, { module: "marketing" });
