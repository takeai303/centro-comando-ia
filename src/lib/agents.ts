// Agentes de IA: E-mail, Financeiro e Agenda
import { generateJSON } from "./ai";
import { createApproval, type ChargePayload, type EmailPayload } from "./approvals";
import type { EmailFull } from "./email";
import { findFreeSlots } from "./calendar";
import { getConfig } from "./settings";

// ---------------- E-mail ----------------
export async function suggestEmailReply(email: EmailFull) {
  const body = (email.text || "").slice(0, 6000);
  const r = await generateJSON<{ summary: string; intent: string; priority: "alta" | "media" | "baixa"; reply: string; subject: string }>({
    system: "Você é um assistente executivo que responde e-mails em português do Brasil de forma clara, cordial e objetiva. Responda em JSON.",
    prompt: `E-mail recebido de ${email.from} <${email.fromEmail}>
Assunto: ${email.subject}
Conteúdo:
${body}

Retorne JSON: {"summary":"resumo em 1 frase","intent":"o que a pessoa quer","priority":"alta|media|baixa","subject":"assunto da resposta (Re: ...)","reply":"texto completo da resposta, sem placeholders entre colchetes, assinando com o nome da empresa"}`,
  });
  const payload: EmailPayload = {
    to: email.fromEmail,
    subject: r.subject || `Re: ${email.subject}`,
    text: r.reply,
    account: email.account,
    inReplyTo: email.messageId,
    originalFrom: email.from,
    originalSubject: email.subject,
    originalSnippet: body.slice(0, 400),
  };
  return createApproval("EMAIL", `Responder: ${email.subject}`, `${r.priority?.toUpperCase?.() ?? ""} • ${r.summary}`, payload);
}

export async function draftEmail(instructions: string, to: string) {
  const r = await generateJSON<{ subject: string; body: string }>({
    system: "Você escreve e-mails comerciais em português do Brasil. Responda em JSON.",
    prompt: `Escreva um e-mail para ${to}. Instruções: ${instructions}\nRetorne {"subject":"...","body":"texto completo, sem placeholders"}`,
  });
  return createApproval("EMAIL", `E-mail para ${to}: ${r.subject}`, "Rascunho gerado pela IA", { to, subject: r.subject, text: r.body } satisfies EmailPayload);
}

// ---------------- Financeiro ----------------
export async function chargeFromText(text: string) {
  const today = new Date().toISOString().slice(0, 10);
  const r = await generateJSON<ChargePayload>({
    system: "Você extrai dados de cobrança a partir de pedidos em linguagem natural. Responda em JSON.",
    prompt: `Hoje é ${today}. Pedido: "${text}"
Retorne JSON: {"customer":{"name":"","cpfCnpj":"só números","email":"","mobilePhone":""},"billingType":"PIX|BOLETO|CREDIT_CARD|UNDEFINED","value":0.0,"dueDate":"YYYY-MM-DD (padrão: hoje + 3 dias)","description":"","sendEmail":true se houver e-mail}`,
    temperature: 0,
  });
  if (!r.customer?.name || !r.value) throw new Error("Não consegui identificar cliente e valor. Inclua nome, CPF/CNPJ e valor.");
  return createApproval("CHARGE", `Cobrança ${r.customer.name}`, `R$ ${Number(r.value).toFixed(2)} • ${r.billingType} • vence ${r.dueDate}`, r);
}

// ---------------- Agenda ----------------
export async function scheduleFromText(text: string) {
  const cfg = await getConfig();
  const now = new Date();
  const r = await generateJSON<{ title: string; durationMin: number; from: string; to: string; attendees: string[]; description: string; workStart: number; workEnd: number }>({
    system: "Você é um assistente de agenda. Converta pedidos em parâmetros de busca de horário. Responda em JSON.",
    prompt: `Agora: ${now.toISOString()} (fuso ${cfg.TIMEZONE || "America/Sao_Paulo"}). Pedido: "${text}"
Retorne JSON: {"title":"","durationMin":60,"from":"ISO 8601 com offset, início da janela de busca","to":"ISO 8601 com offset, fim da janela (padrão: próximos 7 dias)","attendees":["emails"],"description":"","workStart":9,"workEnd":18}`,
    temperature: 0,
  });
  const from = new Date(r.from);
  const to = new Date(r.to);
  const slots = await findFreeSlots({
    durationMin: r.durationMin || 60,
    from: isNaN(from.getTime()) ? now : from,
    to: isNaN(to.getTime()) ? new Date(now.getTime() + 7 * 86400_000) : to,
    workStart: r.workStart ?? 9,
    workEnd: r.workEnd ?? 18,
    max: 6,
  });
  return { ...r, slots };
}
