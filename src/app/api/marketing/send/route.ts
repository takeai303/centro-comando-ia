import { api, body } from "@/lib/api";
import { sendBrevo, textToEmailHtml } from "@/lib/brevo";
import { logActivity } from "@/lib/db";

export const maxDuration = 30;

// Envia 1 e-mail (o painel chama um por contato para mostrar o status de cada envio).
// Também usado pela Netlify Function /.netlify/functions/brevo-send-email.
export const POST = api(async (req) => {
  const b = await body<{ to: string | { email: string; name?: string }[]; name?: string; subject: string; html?: string; text?: string; htmlContent?: string }>(req);
  const list = typeof b.to === "string" ? [{ email: b.to.trim(), name: b.name }] : b.to ?? [];
  const to = list.filter((r) => /^\S+@\S+\.\S+$/.test(r.email ?? "")).slice(0, 50);
  if (!to.length) throw new Error("E-mail do destinatário inválido.");
  if (!b.subject?.trim()) throw new Error("Informe o assunto.");
  const first = (to[0].name ?? "").trim().split(/\s+/)[0] ?? "";
  const fill = (s: string) => s.replace(/\{nome\}/gi, first || "");
  const content = b.htmlContent ?? b.html ?? textToEmailHtml(b.text ?? "");
  const r = await sendBrevo({ to, subject: fill(b.subject), htmlContent: fill(content) });
  await logActivity("marketing", `E-mail enviado para ${to.map((t) => t.email).join(", ")}: ${fill(b.subject)}`);
  return { ok: true, ...r };
}, { module: "marketing" });
