import { currentOrgId } from "./context";
// Agentes de IA: Marketing, E-mail, Financeiro, Agenda e Instagram
import { generateJSON, generateText, generateImage } from "./ai";
import { prisma, logActivity } from "./db";
import { createApproval, type ChargePayload, type EmailPayload } from "./approvals";
import { createPausedCampaign, type CampaignInput } from "./meta";
import type { EmailFull } from "./email";
import { findFreeSlots } from "./calendar";
import { getConfig } from "./settings";

// ---------------- Marketing ----------------
export type MarketingBrief = { product: string; goal: string; dailyBudget: number; link: string; audienceHint?: string; offer?: string };

export type MarketingPlan = {
  campaignName: string;
  objective: CampaignInput["objective"];
  audience: { description: string; country: string; ageMin: number; ageMax: number; genders: number[]; interests: string[] };
  copy: { headline: string; primaryText: string; description: string; cta: string };
  imagePrompt: string;
  rationale: string;
};

export async function planCampaign(brief: MarketingBrief): Promise<MarketingPlan> {
  const plan = await generateJSON<MarketingPlan>({
    system:
      "Você é um gestor de tráfego pago sênior especialista em Meta Ads no Brasil. Responda SEMPRE em JSON válido, em português do Brasil.",
    prompt: `Crie uma campanha de Meta Ads (Facebook/Instagram).
Produto/serviço: ${brief.product}
Objetivo do cliente: ${brief.goal}
Oferta: ${brief.offer || "-"}
Público sugerido: ${brief.audienceHint || "defina o melhor"}
Orçamento diário: R$ ${brief.dailyBudget}
Link de destino: ${brief.link}

Retorne JSON com exatamente estes campos:
{
 "campaignName": "nome curto",
 "objective": um de "OUTCOME_TRAFFIC" | "OUTCOME_ENGAGEMENT" | "OUTCOME_LEADS" | "OUTCOME_SALES" | "OUTCOME_AWARENESS" (prefira OUTCOME_TRAFFIC quando o destino for um site),
 "audience": { "description": "persona em 2 frases", "country": "BR", "ageMin": 18-65, "ageMax": 18-65, "genders": [] para todos, [1] homens, [2] mulheres, "interests": ["até 6 interesses do Meta em português"] },
 "copy": { "headline": "título até 40 caracteres", "primaryText": "texto principal persuasivo com gancho, benefício, prova e chamada, até 400 caracteres, pode ter emojis", "description": "descrição até 30 caracteres", "cta": um de "LEARN_MORE" | "SHOP_NOW" | "SIGN_UP" | "CONTACT_US" | "GET_QUOTE" | "SUBSCRIBE" | "BOOK_TRAVEL" | "DOWNLOAD" },
 "imagePrompt": "prompt detalhado em inglês para gerar a imagem do criativo quadrado 1:1, estilo foto publicitária profissional, SEM texto escrito na imagem",
 "rationale": "explique a estratégia em 3 frases"
}`,
  });
  plan.objective = (["OUTCOME_TRAFFIC", "OUTCOME_ENGAGEMENT", "OUTCOME_LEADS", "OUTCOME_SALES", "OUTCOME_AWARENESS"].includes(plan.objective) ? plan.objective : "OUTCOME_TRAFFIC") as MarketingPlan["objective"];
  return plan;
}

export async function generateCreativeImage(prompt: string) {
  const img = await generateImage(prompt);
  const saved = await prisma.storedImage.create({ data: { organizationId: currentOrgId(), data: img.base64, mimeType: img.mimeType, prompt } });
  return saved.id;
}

// Cria campanha + conjunto + anúncio PAUSADOS na Meta e coloca na fila "Para Aprovar"
export async function publishCampaignDraft(input: { plan: MarketingPlan; brief: MarketingBrief; imageId: string; campaignId?: string }) {
  const { plan, brief } = input;
  const image = await prisma.storedImage.findUnique({ where: { id: input.imageId } });
  if (!image) throw new Error("Imagem do criativo não encontrada.");
  const campaign = input.campaignId
    ? await prisma.campaign.update({ where: { id: input.campaignId }, data: { error: null } })
    : await prisma.campaign.create({
        data: {
          organizationId: currentOrgId(),
          name: plan.campaignName,
          objective: plan.objective,
          status: "DRAFT",
          dailyBudget: Math.round(brief.dailyBudget * 100),
          strategy: { ...plan.audience, rationale: plan.rationale, brief } as object,
          copy: plan.copy as object,
          imageId: image.id,
        },
      });
  try {
    const ids = await createPausedCampaign({
      name: plan.campaignName,
      objective: plan.objective,
      dailyBudgetCents: Math.round(brief.dailyBudget * 100),
      link: brief.link,
      country: plan.audience.country || "BR",
      ageMin: plan.audience.ageMin,
      ageMax: plan.audience.ageMax,
      genders: plan.audience.genders ?? [],
      interests: plan.audience.interests ?? [],
      headline: plan.copy.headline,
      primaryText: plan.copy.primaryText,
      description: plan.copy.description,
      cta: plan.copy.cta,
      imageBase64: image.data,
    });
    const approval = await createApproval(
      "CAMPAIGN",
      `Campanha: ${plan.campaignName}`,
      `R$ ${brief.dailyBudget}/dia • ${plan.copy.headline}`,
      { campaignId: campaign.id }
    );
    const updated = await prisma.campaign.update({
      where: { id: campaign.id },
      data: { status: "PAUSED", metaCampaignId: ids.campaignId, metaAdSetId: ids.adSetId, metaAdId: ids.adId, metaCreativeId: ids.creativeId, approvalId: approval.id },
    });
    await logActivity("marketing", `Campanha "${plan.campaignName}" criada PAUSADA na Meta e enviada para aprovação.`);
    return { campaign: updated, approval };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await prisma.campaign.update({ where: { id: campaign.id }, data: { status: "ERROR", error: msg } });
    throw new Error(msg);
  }
}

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

// ---------------- Instagram ----------------
export async function instagramReply(kind: "comment" | "dm", message: string, from?: string) {
  return generateText({
    system:
      "Você é o social media da empresa no Instagram. Responda em português do Brasil, tom simpático e humano, no máximo 2 frases (comentários) ou 4 frases (Direct). Não invente preços ou promessas; convide para o Direct/link quando fizer sentido.",
    prompt: `${kind === "comment" ? "Comentário" : "Mensagem no Direct"} de ${from || "um seguidor"}: "${message}"\nEscreva apenas a resposta.`,
  });
}
