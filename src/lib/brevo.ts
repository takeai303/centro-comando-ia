// E-mail Marketing via Brevo (API transacional v3)
import { getConfig, requireKeys } from "./settings";
import { escapeHtml } from "./email";

export type BrevoMail = { to: { email: string; name?: string }[]; subject: string; htmlContent: string; replyTo?: { email: string; name?: string } };

export async function sendBrevo(mail: BrevoMail) {
  const cfg = await getConfig();
  requireKeys(cfg, ["BREVO_API_KEY", "BREVO_SENDER_EMAIL"], "Brevo");
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": cfg.BREVO_API_KEY, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: cfg.BREVO_SENDER_NAME || cfg.BUSINESS_NAME || cfg.BREVO_SENDER_EMAIL, email: cfg.BREVO_SENDER_EMAIL }, ...mail }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const raw = String(data.message ?? data.code ?? res.statusText); throw new Error(`Brevo (HTTP ${res.status}): ${raw}${brevoHint(raw, res.status)}`); }
  return { messageId: data.messageId as string | undefined };
}

// Explica em português o que fazer em cada erro comum da Brevo
export function brevoHint(raw: string, status = 0) {
  const m = raw.toLowerCase();
  if (/unrecogni[sz]ed ip|ip address|authorised ip|authorized ip/.test(m)) return " → A Brevo bloqueou o servidor do painel por IP. Na Brevo: seu nome → Segurança → IPs autorizados → desative o bloqueio de IPs desconhecidos (ou autorize todos).";
  if (/sender.*(not valid|invalid|not verified|not exist)|valid sender/.test(m)) return " → O e-mail do remetente não está validado na Brevo. Na Brevo: engrenagem → Remetentes, domínios e IPs → valide o remetente com o código enviado ao e-mail, e use exatamente esse e-mail em Configurações → E-mail Marketing.";
  if (/not yet activated|not activated|account.*(suspend|validation|under review)|smtp account/.test(m)) return " → Sua conta da Brevo ainda não está liberada para envios. Termine o cadastro da empresa na Brevo e, se pedir, fale com o suporte da Brevo para ativar o envio transacional.";
  if (/key not found|invalid api key|unauthori[sz]ed/.test(m) || status === 401) return " → A chave de API da Brevo está errada ou foi apagada. Gere uma nova em SMTP e API → Chaves de API e cole em Configurações → E-mail Marketing.";
  if (/credit|quota|limit/.test(m)) return " → Você atingiu o limite de envios do plano da Brevo (o grátis envia 300 por dia).";
  return "";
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
    htmlContent: textToEmailHtml("Olá!\n\nEste é um e-mail de teste enviado pelo seu painel Scala AI.\nSe você recebeu, a integração com a Brevo está funcionando. 🚀"),
  });
  return `E-mail de teste enviado para ${cfg.BREVO_SENDER_EMAIL}. Confira a caixa de entrada (e o spam).`;
}

// Rastreio: pergunta à Brevo o que aconteceu com os últimos e-mails para um endereço (entregue, bloqueado, spam…)
const EV: Record<string, string> = {
  requests: "📤 Saiu da Brevo", delivered: "✅ Entregue na caixa do destinatário", opened: "👀 Aberto", clicks: "🖱️ Clicado",
  deferred: "⏳ Adiado (o provedor pediu para tentar de novo)", softBounces: "↩️ Devolvido temporariamente", hardBounces: "⛔ Devolvido (endereço recusou)",
  blocked: "⛔ Bloqueado pela Brevo", spam: "🚫 Marcado como spam", invalid: "⛔ E-mail inválido", error: "❌ Erro no envio", unsubscribed: "Descadastrado",
};
export async function brevoTrace(email: string) {
  const cfg = await getConfig();
  requireKeys(cfg, ["BREVO_API_KEY"], "Brevo");
  const u = `https://api.brevo.com/v3/smtp/statistics/events?email=${encodeURIComponent(email)}&limit=15&sort=desc&days=3`;
  const res = await fetch(u, { headers: { "api-key": cfg.BREVO_API_KEY, accept: "application/json" } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const raw = String(data.message ?? res.statusText); throw new Error(`Brevo (HTTP ${res.status}): ${raw}${brevoHint(raw, res.status)}`); }
  const events = ((data.events ?? []) as { event: string; date: string; subject?: string; reason?: string; from?: string }[])
    .map((e) => ({ date: e.date, subject: e.subject ?? "", from: e.from ?? "", what: EV[e.event] ?? e.event, reason: e.reason ?? "", bad: /bounce|blocked|spam|invalid|error|deferred/i.test(e.event) }));
  const bad = events.find((e) => e.bad);
  const freemail = /@(gmail|outlook|hotmail|live|yahoo|icloud|bol|uol|terra)\./i.test(cfg.BREVO_SENDER_EMAIL || "");
  let advice = "";
  if (!events.length) advice = "A Brevo ainda não registrou nada para esse e-mail. Espere 1 minuto e clique de novo.";
  else if (bad && /blocked/i.test(bad.what + bad.reason) ) advice = "A própria Brevo bloqueou. Normalmente é porque o endereço já devolveu/descadastrou antes, ou porque a conta Brevo ainda está em análise. Na Brevo: Contatos → procure o e-mail e tire da lista de bloqueados; e confira se a conta está ativada.";
  else if (bad || freemail) advice = freemail ? `O remetente é ${cfg.BREVO_SENDER_EMAIL} (Gmail/Outlook/Hotmail). Gmail, Outlook e Yahoo recusam ou mandam para o spam e-mails com esse tipo de remetente vindos da Brevo. Solução: usar um remetente com domínio próprio (ex.: contato@suaempresa.com.br) autenticado na Brevo.` : "Veja o motivo acima — ele vem direto do provedor do destinatário.";
  else if (events.some((e) => /Entregue/.test(e.what))) advice = "Foi entregue. Se não está na caixa de entrada, procure em Spam, Promoções ou Lixo eletrônico.";
  return { events, advice, sender: cfg.BREVO_SENDER_EMAIL };
}
