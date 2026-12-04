// Atendimento com ChatGPT + Function Calling (WhatsApp, Instagram Direct e ManyChat):
// agenda reunião com Google Meet, gera link de pagamento InfinitePay, envia mídias, salva dados e transfere para humano.
import { prisma } from "./db";
import { currentOrgId } from "./context";
import type { Config } from "./settings";
import { scheduleMeeting } from "./meeting";
import { createCheckoutLink } from "./infinitepay";
import { ensureTags, mergeTags } from "./crm";
import { brl, dataCompleta } from "./format";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type AgentRun = { reply: string; mediaIds: string[]; handoff: boolean; scheduled: boolean; meetLink?: string | null; paymentLink?: string | null; actions: string[] };

type Ctx = {
  cfg: Config;
  modules: string[];
  contact: { id: string; name: string; phone: string; email?: string; procedure: string; tags: unknown };
  channel: "whatsapp" | "instagram";
  canSchedule: boolean;
  media: { id: string; name: string; description: string; type: string }[];
  system: string;
  history: { role: "user" | "assistant"; content: string }[];
};

export const MEET_TOOL_RULE = `AGENDAMENTO COM GOOGLE MEET: assim que o cliente escolher o horário e informar o e-mail dele, chame IMEDIATAMENTE a função agendar_reuniao_meet sem pedir autorização adicional (você já está autorizado). Se faltar o e-mail, peça o e-mail. Após a função retornar sucesso, envie ao cliente a confirmação em português contendo a data completa (dia da semana, dia, mês e horário), o link do Google Meet (hangoutLink) e avise que o convite também foi enviado para o e-mail dele. Se a função retornar erro, explique de forma simples e ofereça outro horário.`;

export const PAYMENT_TOOL_RULE = `PAGAMENTO: quando o cliente quiser pagar/fechar, chame gerar_link_pagamento com a descrição e o valor combinados e envie o link retornado na resposta.`;

export const DATE_RULE = `DATAS: escreva sempre por extenso – dia da semana completo, dia, mês e horário (ex.: "sexta-feira, 5 de dezembro, às 15:00"). Nunca abrevie como "sex" ou "05/12".`;

export const INSTAGRAM_RULE = `CANAL INSTAGRAM DIRECT: responda de forma objetiva, persuasiva e natural para Direct, apenas texto claro (sem áudios), frases curtas e no máximo 1 emoji. Conduza o cliente para o fechamento: gere o link de pagamento InfinitePay quando ele quiser comprar, ou peça o e-mail para agendar a reunião no Google Meet.`;

export async function runToolAgent(c: Ctx): Promise<AgentRun> {
  const { cfg } = c;
  const tz = cfg.TIMEZONE || "America/Sao_Paulo";
  const out: AgentRun = { reply: "", mediaIds: [], handoff: false, scheduled: false, actions: [] };
  const S = (props: Record<string, any>, required: string[] = []) => ({ type: "object", properties: props, required, additionalProperties: false });
  const str = (description: string) => ({ type: "string", description });

  const tools: { def: any; run: (a: any) => Promise<unknown> }[] = [];
  if (c.canSchedule) {
    tools.push({
      def: { type: "function", function: { name: "agendar_reuniao_meet", description: "Agenda a reunião no Google Calendar com link do Google Meet e envia o convite por e-mail ao cliente.", parameters: S({ nome_cliente: str("Nome do cliente"), email_cliente: str("E-mail do cliente"), data_hora_inicio: str("Início no horário local, formato AAAA-MM-DDTHH:MM (use um dos horários livres)"), resumo: str("Resumo do atendimento em português (1-2 frases)") }, ["nome_cliente", "email_cliente", "data_hora_inicio"]) } },
      run: async (a) => {
        const r = await scheduleMeeting({ contactId: c.contact.id, name: a.nome_cliente || c.contact.name, email: a.email_cliente, start: a.data_hora_inicio, summary: a.resumo || c.contact.procedure, channel: c.channel === "whatsapp" ? "WhatsApp" : "Instagram", phone: c.contact.phone });
        if (a.nome_cliente && !c.contact.name) await prisma.contact.update({ where: { id: c.contact.id }, data: { name: String(a.nome_cliente).slice(0, 80) } }).catch(() => {});
        out.scheduled = true;
        out.meetLink = r.meetLink;
        return { sucesso: true, data_completa: r.quando, hangoutLink: r.meetLink, convite_enviado_para: r.email, email_confirmacao_brevo: r.brevo };
      },
    });
  }
  if (c.modules.includes("infinitepay") && cfg.INFINITEPAY_HANDLE) {
    tools.push({
      def: { type: "function", function: { name: "gerar_link_pagamento", description: "Gera um link de pagamento InfinitePay (Pix ou cartão em até 12x).", parameters: S({ descricao: str("O que está sendo pago"), valor: { type: "number", description: "Valor em reais" } }, ["descricao", "valor"]) } },
      run: async (a) => {
        const o = await createCheckoutLink({ description: a.descricao, value: Number(a.valor), customer: { name: c.contact.name || undefined, phone_number: c.channel === "whatsapp" ? c.contact.phone : undefined, email: c.contact.email || undefined } });
        out.paymentLink = o.linkUrl;
        return { sucesso: true, link: o.linkUrl, valor: brl(Number(a.valor)) };
      },
    });
  }
  if (c.media.length) {
    tools.push({
      def: { type: "function", function: { name: "enviar_midia", description: "Envia mídias da biblioteca (cardápio, fotos, PDFs, links).", parameters: S({ ids: { type: "array", items: { type: "string" }, description: "ids das mídias" } }, ["ids"]) } },
      run: async (a) => {
        const ok = (a.ids ?? []).filter((id: string) => c.media.some((m) => m.id === id)).slice(0, 3);
        out.mediaIds.push(...ok);
        return { sucesso: true, enviadas: ok.length };
      },
    });
  }
  tools.push({
    def: { type: "function", function: { name: "salvar_dados_cliente", description: "Salva no CRM dados que o cliente informou.", parameters: S({ nome: str("Nome completo"), email: str("E-mail"), interesse: str("Procedimento/produto de interesse"), etiquetas: { type: "array", items: { type: "string" } } }) } },
    run: async (a) => {
      const data: Record<string, unknown> = {};
      if (a.nome) data.name = String(a.nome).slice(0, 80);
      if (a.email && /^\S+@\S+\.\S+$/.test(a.email)) data.email = String(a.email).toLowerCase();
      if (a.interesse) data.procedure = String(a.interesse).slice(0, 80);
      if (a.etiquetas?.length) data.tags = mergeTags(c.contact.tags, await ensureTags(a.etiquetas));
      if (Object.keys(data).length) await prisma.contact.update({ where: { id: c.contact.id }, data });
      return { sucesso: true };
    },
  });
  tools.push({
    def: { type: "function", function: { name: "transferir_para_humano", description: "Transfere para um atendente humano. Use SOMENTE quando o cliente pedir explicitamente.", parameters: S({ motivo: str("Motivo") }) } },
    run: async () => { out.handoff = true; return { sucesso: true }; },
  });

  const system = `${c.system}

${DATE_RULE}
${c.canSchedule ? MEET_TOOL_RULE : "Agendamento automático indisponível no momento: colete nome, e-mail e o melhor horário e diga que a equipe confirmará."}
${tools.some((t) => t.def.function.name === "gerar_link_pagamento") ? PAYMENT_TOOL_RULE : ""}
${c.channel === "instagram" ? INSTAGRAM_RULE : ""}
Responda em português do Brasil, sem markdown (sem **, #, listas com -).`;

  const messages: any[] = [{ role: "system", content: system }, ...c.history];
  const model = cfg.OPENAI_TEXT_MODEL || "gpt-4o";
  for (let step = 0; step < 5; step++) {
    const res = await fetch(`${process.env.DRB_TEST_OPENAI_URL || "https://api.openai.com"}/v1/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, temperature: 0.5, messages, tools: tools.map((t) => t.def), tool_choice: "auto" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`OpenAI: ${data.error?.message ?? res.statusText}`);
    const msg = data.choices?.[0]?.message;
    if (!msg) throw new Error("OpenAI: resposta vazia.");
    if (!msg.tool_calls?.length) {
      out.reply = String(msg.content ?? "").replace(/\*\*/g, "").trim();
      break;
    }
    messages.push(msg);
    for (const call of msg.tool_calls) {
      const tool = tools.find((t) => t.def.function.name === call.function?.name);
      let result: unknown;
      try {
        result = tool ? await tool.run(JSON.parse(call.function.arguments || "{}")) : { erro: "função indisponível" };
        out.actions.push(call.function.name);
      } catch (e) {
        result = { sucesso: false, erro: (e as Error).message };
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }
  // Garantia: o link do Meet / pagamento sempre aparece na mensagem ao cliente
  if (out.meetLink && !out.reply.includes(out.meetLink)) out.reply += `\n\nLink do Google Meet: ${out.meetLink}`;
  if (out.paymentLink && !out.reply.includes(out.paymentLink)) out.reply += `\n\nLink para pagamento: ${out.paymentLink}`;
  return out;
}

export function slotLines(slots: { start: string }[], tz: string) {
  return slots.map((s) => {
    const local = new Date(s.start).toLocaleString("sv-SE", { timeZone: tz }).slice(0, 16).replace(" ", "T");
    return `- ${dataCompleta(s.start, tz)} → ${local}`;
  }).join("\n");
}

export async function contactEmail(contactId: string) {
  const c = await prisma.contact.findFirst({ where: { id: contactId, organizationId: currentOrgId() }, select: { email: true } });
  return c?.email ?? "";
}
