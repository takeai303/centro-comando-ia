// E-mail Marketing via Brevo (API transacional v3)
import { getConfig, requireKeys } from "./settings";
import { escapeHtml } from "./email";

export type BrevoMail = { to: { email: string; name?: string }[]; subject: string; htmlContent: string };

export async function sendBrevo(mail: BrevoMail) {
  const cfg = await getConfig();
  requireKeys(cfg, ["BREVO_API_KEY", "BREVO_SENDER_EMAIL"], "Brevo");
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": cfg.BREVO_API_KEY, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: cfg.BREVO_SENDER_NAME || cfg.BUSINESS_NAME || cfg.BREVO_SENDER_EMAIL, email: cfg.BREVO_SENDER_EMAIL }, ...mail }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Brevo (HTTP ${res.status}): ${data.message ?? data.code ?? res.statusText}`);
  return { messageId: data.messageId as string | undefined };
}

// Texto simples (com quebras de linha) → HTML de e-mail bonito e responsivo
export function textToEmailHtml(text: string) {
  const body = /<\w+[^>]*>/.test(text) ? text : escapeHtml(text).replace(/\n/g, "<br>");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f0c3d;max-width:600px;margin:0 auto;padding:24px">${body}</div>`;
}

export async function testBrevo() {
  const cfg = await getConfig();
  requireKeys(cfg, ["BREVO_API_KEY", "BREVO_SENDER_EMAIL"], "Brevo");
  await sendBrevo({
    to: [{ email: cfg.BREVO_SENDER_EMAIL, name: cfg.BREVO_SENDER_NAME }],
    subject: "✅ Teste de E-mail Marketing – Brevo conectada",
    htmlContent: textToEmailHtml("Olá!\n\nEste é um e-mail de teste enviado pelo seu painel DRB Global Tech.\nSe você recebeu, a integração com a Brevo está funcionando. 🚀"),
  });
  return `E-mail de teste enviado para ${cfg.BREVO_SENDER_EMAIL}. Confira a caixa de entrada (e o spam).`;
}
