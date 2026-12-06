// Atendimento com ChatGPT + Function Calling (WhatsApp, Instagram Direct e ManyChat):
// agenda reunião com Google Meet, gera link de pagamento Asaas, vitrine de produtos, ativação de sites, envia mídias, salva dados e transfere para humano.
import { prisma } from "./db";
import { currentOrgId } from "./context";
import type { Config } from "./settings";
import { scheduleMeeting } from "./meeting";
import { createPaymentLink } from "./asaas";
import { createSiteSubscription, siteUrl } from "./sites";
import { createSiteOrder, refundSiteGuarantee } from "./site-order";
import { ensureTags, mergeTags } from "./crm";
import { brl, dataCompleta } from "./format";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type AgentRun = { reply: string; mediaIds: string[]; productIds?: string[]; handoff: boolean; scheduled: boolean; meetLink?: string | null; paymentLink?: string | null; actions: string[] };

type Ctx = {
  cfg: Config;
  modules: string[];
  contact: { id: string; name: string; phone: string; email?: string; procedure: string; tags: unknown };
  channel: "whatsapp" | "instagram" | "facebook";
  canSchedule: boolean;
  media: { id: string; name: string; description: string; type: string }[];
  system: string;
  history: { role: "user" | "assistant"; content: string }[];
};

export const MEET_TOOL_RULE = `AGENDAMENTO COM GOOGLE MEET: assim que o cliente escolher o horário e informar o e-mail dele, chame IMEDIATAMENTE a função agendar_reuniao_meet sem pedir autorização adicional (você já está autorizado). Se faltar o e-mail, peça o e-mail. Após a função retornar sucesso, envie ao cliente a confirmação em português contendo a data completa (dia da semana, dia, mês e horário), o link do Google Meet (hangoutLink) e avise que o convite também foi enviado para o e-mail dele. Se a função retornar erro, explique de forma simples e ofereça outro horário.`;

export const PAYMENT_TOOL_RULE = `PAGAMENTO: quando o cliente quiser pagar/fechar, chame gerar_link_pagamento (Asaas) com a descrição e o valor combinados e envie o link retornado na resposta.`;

export const DATE_RULE = `DATAS: escreva sempre por extenso – dia da semana completo, dia, mês e horário (ex.: "sexta-feira, 5 de dezembro, às 15:00"). Nunca abrevie como "sex" ou "05/12".`;

export const INSTAGRAM_RULE = `CANAL INSTAGRAM DIRECT: responda de forma objetiva, persuasiva e natural para Direct, apenas texto claro (sem áudios), frases curtas e no máximo 1 emoji. Conduza o cliente para o fechamento: gere o link de pagamento quando ele quiser comprar, ou peça o e-mail para agendar a reunião no Google Meet.`;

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
  if (cfg.ASAAS_API_KEY) {
    tools.push({
      def: { type: "function", function: { name: "gerar_link_pagamento", description: "Gera um link de pagamento Asaas (Pix, cartão ou boleto).", parameters: S({ descricao: str("O que está sendo pago"), valor: { type: "number", description: "Valor em reais" } }, ["descricao", "valor"]) } },
      run: async (a) => {
        const l: any = await createPaymentLink({ name: String(a.descricao).slice(0, 80), description: a.descricao, value: Number(a.valor), billingType: "UNDEFINED", chargeType: "DETACHED" });
        out.paymentLink = l.url;
        return { sucesso: true, link: l.url, valor: brl(Number(a.valor)) };
      },
    });
  }
  // Vitrine: produtos com link de pagamento
  const products = c.modules.includes("vitrine") ? await prisma.product.findMany({ where: { organizationId: currentOrgId(), active: true }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], take: 40 }) : [];
  if (products.length) {
    tools.push({
      def: { type: "function", function: { name: "enviar_produto", description: "Envia ao cliente um produto da vitrine: as fotos/vídeos do produto com nome, preço e link de pagamento vão automaticamente logo após a sua resposta.", parameters: S({ produto_id: str("id do produto da vitrine") }, ["produto_id"]) } },
      run: async (a) => {
        const p = products.find((x) => x.id === a.produto_id);
        if (!p) return { sucesso: false, erro: "produto não encontrado" };
        if (p.paymentLink) out.paymentLink = p.paymentLink;
        out.productIds = [...new Set([...(out.productIds ?? []), p.id])].slice(0, 3);
        return { sucesso: true, nome: p.name, preco: brl(p.price), cobranca: p.billing === "monthly" ? "mensal" : "única", link: p.paymentLink || null, descricao: p.description, observacao: "As fotos/vídeos, o preço e o link do produto serão enviados automaticamente em seguida. Na sua resposta, apresente o produto em 1-2 frases e convide para comprar; não repita o link." };
      },
    });
  }
  // Clientes de Sites: ativação da assinatura mensal do site
  const site = c.modules.includes("sites") && c.channel === "whatsapp" ? await prisma.siteClient.findFirst({ where: { organizationId: currentOrgId(), OR: [{ whatsapp: c.contact.phone }, { content: { path: ["orderPhone"], equals: c.contact.phone } }] }, orderBy: { updatedAt: "desc" } }) : null;
  if (site && cfg.ASAAS_API_KEY) {
    tools.push({
      def: { type: "function", function: { name: "ativar_site", description: `Ativa o site ${siteUrl(site.slug)} do cliente: cria a assinatura mensal de R$ ${site.price.toFixed(2)} no Asaas e devolve o link de pagamento.`, parameters: S({ cpf_cnpj: str("CPF ou CNPJ do cliente"), email: str("E-mail do cliente") }, ["cpf_cnpj", "email"]) } },
      run: async (a) => {
        const r = await createSiteSubscription(site.id, { document: a.cpf_cnpj, email: a.email });
        if (r.invoiceUrl) out.paymentLink = r.invoiceUrl;
        return { sucesso: true, link_pagamento: r.invoiceUrl, valor: brl(site.price), site: siteUrl(site.slug) };
      },
    });
  }
  // Venda de site novo pelo WhatsApp: coleta os dados, cobra no Asaas e o site é criado sozinho após o pagamento
  const sellSite = !site && c.modules.includes("sites") && c.channel === "whatsapp" && Boolean(cfg.ASAAS_API_KEY);
  const sitePrice = Number(cfg.SITE_MONTHLY_PRICE || 39.9) || 39.9;
  if (sellSite) {
    tools.push({
      def: { type: "function", function: { name: "pedir_site_profissional", description: `Registra o pedido de um site profissional (R$ ${sitePrice.toFixed(2)}/mês) com os dados da empresa, gera a cobrança no Asaas e devolve o link de pagamento. Após o pagamento o site é criado e enviado automaticamente.`, parameters: S({
        nome_empresa: str("Nome da empresa"), ramo: str("Ramo/segmento (ex.: barbearia, clínica odontológica, pizzaria)"), cidade: str("Cidade"), endereco: str("Endereço completo, se tiver"),
        whatsapp_empresa: str("WhatsApp da empresa com DDD (pode ser o número desta conversa)"), email: str("E-mail do cliente"), cpf_cnpj: str("CPF ou CNPJ do responsável/empresa"),
        instagram: str("@ do Instagram, se tiver"), servicos_e_detalhes: str("Serviços, produtos, diferenciais, horários e tudo o que o cliente contou"), nome_responsavel: str("Nome do responsável"),
        formato: { type: "string", enum: ["site", "bio", "vendas"], description: "site = site completo; bio = link na bio do Instagram; vendas = página de vendas" },
        usar_imagem_enviada_como_logo: { type: "boolean", description: "true se o cliente enviou a logo como imagem nesta conversa" },
      }, ["nome_empresa", "ramo", "email", "cpf_cnpj"]) } },
      run: async (a) => {
        const r = await createSiteOrder({
          company: a.nome_empresa, segment: a.ramo, city: a.cidade, address: a.endereco, whatsapp: a.whatsapp_empresa, email: a.email, document: a.cpf_cnpj,
          instagram: a.instagram, details: a.servicos_e_detalhes, contactName: a.nome_responsavel, format: a.formato, useLastImage: a.usar_imagem_enviada_como_logo !== false,
        }, { id: c.contact.id, phone: c.contact.phone, name: c.contact.name });
        if (r.invoiceUrl) out.paymentLink = r.invoiceUrl;
        return { sucesso: true, link_pagamento: r.invoiceUrl, valor: `${brl(sitePrice)}/mês`, entrega: "o site é criado e o link enviado aqui automaticamente assim que o pagamento for confirmado" };
      },
    });
  }
  // Garantia de 7 dias do site pago
  if (site && (site.content as any)?.paidAt && !(site.content as any)?.refundStatus) {
    tools.push({
      def: { type: "function", function: { name: "solicitar_estorno_site", description: "Estorna o pagamento do site pela garantia de 7 dias e cancela a assinatura. Use SOMENTE se o cliente pedir claramente o cancelamento/estorno/dinheiro de volta e confirmar.", parameters: S({ motivo: str("Motivo informado") }) } },
      run: async () => refundSiteGuarantee(site.id),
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
${products.length ? `VITRINE DE PRODUTOS – você conhece estes produtos. Sempre que o cliente perguntar, demonstrar interesse, pedir foto/vídeo, preço, catálogo ou citar algo parecido com um produto (mesmo com outras palavras), chame enviar_produto com o id certo: as fotos e vídeos do produto, o preço e o link de pagamento são enviados automaticamente. Se pedir o catálogo, envie até 3 produtos mais relevantes.\n${products.map((p) => `- [${p.id}] ${p.name} – ${brl(p.price)}${p.billing === "monthly" ? "/mês" : ""}${p.description ? ` – ${p.description.slice(0, 160)}` : ""}${p.keywords ? ` (palavras-chave: ${p.keywords.slice(0, 160)})` : ""}`).join("\n")}` : ""}
${site ? `CLIENTE DE SITE: este contato é a empresa "${site.name}". Já criamos o site dela: ${siteUrl(site.slug)} (status: ${site.status}). Quando o cliente quiser ativar o site de R$ ${site.price.toFixed(2).replace(".", ",")}/mês, peça apenas o CPF ou CNPJ e o e-mail${site.document ? " (CPF/CNPJ já cadastrado: " + site.document + ")" : ""}${site.email ? " (e-mail já cadastrado: " + site.email + ")" : ""}, chame IMEDIATAMENTE ativar_site e envie o link de pagamento do Asaas na conversa.` : ""}
${sellSite ? `VENDA DE SITE: se o cliente quiser um site/página/link na bio para a empresa dele, conduza a compra de forma natural, uma ou duas perguntas por vez: nome da empresa, ramo, cidade e endereço, WhatsApp da empresa (pode ser este número), Instagram (se tiver), principais serviços/produtos e diferenciais, e peça para enviar a LOGO como imagem aqui no WhatsApp (opcional). Para a cobrança peça o e-mail e o CPF ou CNPJ. O valor é ${brl(sitePrice)}/mês com hospedagem. Com os dados em mãos chame IMEDIATAMENTE pedir_site_profissional e envie o link de pagamento. Explique que assim que o pagamento for confirmado o site é criado e o link chega aqui no WhatsApp já no ar, e que há garantia de 7 dias.` : ""}
${site?.status === "order" ? `PEDIDO DE SITE: este cliente já pediu o site "${site.name}" e o pagamento ainda não foi identificado. Se ele perguntar, explique que assim que o pagamento for confirmado o site é criado e o link é enviado aqui automaticamente; se pedir o link de pagamento de novo, chame ativar_site.` : ""}
${tools.some((t) => t.def.function.name === "solicitar_estorno_site") ? `GARANTIA DE 7 DIAS DO SITE: se o cliente pedir cancelamento com devolução do dinheiro dentro de 7 dias do pagamento, confirme e chame solicitar_estorno_site; depois explique o prazo de devolução retornado pela função (Pix: volta na conta de origem; cartão: crédito na fatura em até 10 dias úteis; boleto: o Asaas envia um link para informar os dados bancários, taxa de R$ 5,00).` : ""}
${c.channel !== "whatsapp" ? INSTAGRAM_RULE : ""}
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
