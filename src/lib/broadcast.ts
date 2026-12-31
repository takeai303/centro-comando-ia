// Disparo em massa no WhatsApp (Evolution API) com fila no banco, intervalo aleatório e variação por ChatGPT (anti-banimento).
import { prisma, logActivity } from "./db";
import { currentOrgId, withOrg, withSystem } from "./context";
import { getConfig } from "./settings";
import { sendText, sendAudio } from "./whatsapp";
import { generateSpeech } from "./elevenlabs";
import { normalizePhone } from "./prospect";
import { sendComteleSms } from "./comtele";

export const ANTI_BAN_PROMPT =
  "Reescreva esta mensagem de WhatsApp de forma natural, cordial e persuasiva mantendo exatamente a mesma oferta e links, mas variando a saudação e a estrutura das palavras para que nenhuma mensagem seja idêntica à anterior. Retorne apenas o texto final.";

// "Bom dia" / "Boa tarde" / "Boa noite" no horário de Brasília (na hora do envio)
export function saudacao() {
  const h = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date()));
  return h >= 5 && h < 12 ? "Bom dia" : h >= 12 && h < 18 ? "Boa tarde" : "Boa noite";
}
const firstName = (n: string) => (n || "").trim().split(/\s+/)[0] ?? "";
// Variáveis: {nome} = primeiro nome do contato, {empresa} = nome da empresa (ou "sua empresa")
// Variáveis extras por contato (ex.: {cidade}, {nota}, {link_site} dos leads do Google sem site)
export const fillName = (t: string, name: string, company = "", vars: Record<string, unknown> = {}) => {
  const co = company.trim() || String(vars.empresa ?? "").trim();
  const quem = String(vars.quem ?? "").trim() || firstName(name) || "o responsável";
  let out = t.replace(/o\(a\)\s+/gi, "o ").replace(/\(a\)/g, "")
    .replace(/(?:\b[oa]\s+)?\{quem\}(\s+respons[aá]vel)?/gi, (_m, resp?: string) => (resp && quem !== "o responsável" ? `${quem}, responsável` : quem));
  // sem nome da empresa: some com "pela/da {empresa}" em vez de escrever "sua empresa"
  if (!co) out = out.replace(/WhatsApp\s+da\s+\{empresa\}/gi, "WhatsApp da empresa").replace(/,?\s+(?:pela|pelo|da|do|de|na|no)\s+\{empresa\}/gi, "");
  return out.replace(/\{nome\}/gi, firstName(name)).replace(/\{empresa\}/gi, co || "sua empresa")
    .replace(/\{(cidade|nota|link_site|telefone)\}/gi, (_m, k: string) => String(vars[k.toLowerCase()] ?? (k.toLowerCase() === "cidade" ? "sua cidade" : "")))
    .replace(/\{saudacao\}/gi, saudacao())
    .replace(/\{([a-z_]+)\}/gi, (m, k: string) => (k.toLowerCase() in vars ? String(vars[k.toLowerCase()] ?? "") : m))
    .replace(/\(parabéns pela nota de\s+estrelas!\)\s*/g, "")
    .replace(/\b(o|a)\s+(o|a)\s+/gi, "$2 ").replace(/respons[aá]vel\s+respons[aá]vel/gi, "responsável")
    .replace(/[ \t]{2,}/g, " ").replace(/\s+([,!.?])/g, "$1").replace(/,\s*!/g, "!").replace(/Olá\s*,/g, "Olá,");
};

// Gera 3 mensagens diferentes com {nome} e {empresa} a partir do objetivo do disparo
export async function generateVariants(objetivo: string, tom = "amigável e profissional") {
  const cfg = await getConfig();
  if (!cfg.OPENAI_API_KEY) throw new Error("Cadastre a OpenAI API Key em Configurações de IA.");
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini", temperature: 0.9, response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Você cria mensagens curtas de prospecção para WhatsApp em português do Brasil. Use as variáveis {nome} (primeiro nome da pessoa) e {empresa} (nome da empresa dela) de forma natural. Cada mensagem deve ter abertura, estrutura e chamada para ação DIFERENTES, 2 a 4 frases, no máximo 1 emoji, sem parecer spam. Mantenha exatamente a mesma oferta e links informados. Responda em JSON no formato {'variacoes': ['mensagem 1', 'mensagem 2', 'mensagem 3']} usando aspas duplas." },
        { role: "user", content: `Objetivo/oferta do disparo: ${objetivo}
Tom: ${tom}` },
      ],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`ChatGPT: ${data.error?.message ?? res.statusText}`);
  const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}");
  const v: string[] = (parsed.variacoes ?? []).map((x: unknown) => String(x).trim()).filter(Boolean).slice(0, 3);
  if (v.length < 3) throw new Error("A IA não gerou as 3 variações. Tente de novo.");
  return v;
}

// ChatGPT (gpt-4o-mini) reescreve a mensagem para cada contato
export async function varyMessage(text: string, previous?: string) {
  const cfg = await getConfig();
  if (!cfg.OPENAI_API_KEY) throw new Error("Variação com ChatGPT: cadastre a OpenAI API Key em Configurações de IA.");
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 1,
      messages: [
        { role: "system", content: ANTI_BAN_PROMPT },
        { role: "user", content: previous ? `${text}\n\n(Mensagem anterior enviada, para NÃO repetir igual: ${previous})` : text },
      ],
    }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`ChatGPT: ${data.error?.message ?? res.statusText}`);
  const out = String(data.choices?.[0]?.message?.content ?? "").trim().replace(/^["“]|["”]$/g, "");
  return out || text;
}

export type CampaignInput = { channel?: "whatsapp" | "sms" | "wa_oficial"; templateName?: string; templateLang?: string; name?: string; message: string; variants?: string[]; useAi?: boolean; audioText?: string; minDelay?: number; maxDelay?: number; quantity?: number; recipients: { name?: string; phone: string; company?: string; vars?: Record<string, string> }[] };

export async function createCampaign(b: CampaignInput) {
  const organizationId = currentOrgId();
  const variants = (b.variants ?? []).map((v) => String(v ?? "").trim()).filter(Boolean).slice(0, 3);
  const oficial = b.channel === "wa_oficial";
  if (oficial && !b.templateName?.trim()) throw new Error("Escolha o modelo aprovado da API Oficial.");
  if (!oficial && !b.message?.trim() && !variants.length && !b.audioText?.trim()) throw new Error("Escreva a mensagem base, gere as variações com IA ou o texto do áudio.");
  const seen = new Set<string>();
  let recipients = (b.recipients ?? []).map((r) => ({ name: String(r.name ?? "").slice(0, 120), company: String(r.company ?? "").slice(0, 120), vars: r.vars ?? {}, phone: normalizePhone(r.phone) })).filter((r) => r.phone && !seen.has(r.phone) && seen.add(r.phone)) as { name: string; company: string; phone: string; vars: Record<string, string> }[];
  const qty = Math.round(Number(b.quantity ?? 0));
  if (qty > 0) recipients = recipients.slice(0, qty); // quantidade de disparos desejada
  if (!recipients.length) throw new Error("Selecione pelo menos um contato com telefone válido.");
  if (recipients.length > 5000) throw new Error("Máximo de 5.000 contatos por campanha.");
  const minDelay = oficial ? Math.max(2, Math.round(Number(b.minDelay ?? 3))) : Math.max(10, Math.round(Number(b.minDelay ?? 35))); // API Oficial não precisa de intervalo longo
  const maxDelay = Math.max(minDelay, Math.round(Number(b.maxDelay ?? 90)));
  const c = await prisma.broadcastCampaign.create({
    data: { organizationId, name: b.name?.trim() || `Campanha ${new Date().toLocaleDateString("pt-BR")}`, message: b.message ?? "", variants, channel: b.channel === "sms" ? "sms" : oficial ? "wa_oficial" : "whatsapp", templateName: oficial ? b.templateName!.trim() : "", templateLang: b.templateLang || "pt_BR", useAi: oficial ? false : b.useAi !== false, audioText: b.audioText ?? "", minDelay, maxDelay },
  });
  await prisma.broadcastItem.createMany({ data: recipients.map((r, i) => ({ organizationId, campaignId: c.id, position: i, name: r.name, company: r.company, vars: r.vars, phone: r.phone })) });
  return c;
}

const rand = (min: number, max: number) => Math.round((min + Math.random() * (max - min)) * 1000);

// Envia no máximo 1 mensagem da campanha, se já chegou a hora. Seguro contra chamadas simultâneas (cron + navegador).
export async function tickCampaign(campaignId: string) {
  const now = new Date();
  const c = await prisma.broadcastCampaign.findUnique({ where: { id: campaignId } });
  // Agendado: vira "enviando" quando chega o dia e a hora escolhidos
  if (c?.status === "scheduled" && c.nextSendAt && c.nextSendAt <= now) {
    await prisma.broadcastCampaign.updateMany({ where: { id: c.id, status: "scheduled" }, data: { status: "running" } });
    c.status = "running";
  }
  if (!c || c.status !== "running") return { sent: false, reason: c?.status ?? "missing" };
  const claim = await prisma.broadcastCampaign.updateMany({
    where: { id: c.id, status: "running", OR: [{ nextSendAt: null }, { nextSendAt: { lte: now } }] },
    data: { nextSendAt: new Date(now.getTime() + rand(c.minDelay, c.maxDelay)) },
  });
  if (claim.count !== 1) return { sent: false, reason: "waiting", nextSendAt: c.nextSendAt };
  const item = await prisma.broadcastItem.findFirst({ where: { campaignId: c.id, status: "PENDING" }, orderBy: { position: "asc" } });
  if (!item) {
    await prisma.broadcastCampaign.update({ where: { id: c.id }, data: { status: "done", nextSendAt: null } });
    await logActivity("prospeccao", `Disparo concluído: ${c.name}`);
    return { sent: false, reason: "done" };
  }
  try {
    // API Oficial: envia o modelo aprovado com o primeiro nome no {{1}}
    if (c.channel === "wa_oficial") {
      const { cloudSendTemplate } = await import("./wa-cloud");
      const first = (item.name || "").trim().split(/\s+/)[0] || "tudo bem";
      // o corpo do modelo fica salvo em "message": se tiver {{1}}, vai o primeiro nome
      const id = await cloudSendTemplate(item.phone, c.templateName, c.templateLang || "pt_BR", c.message.includes("{{1}}") ? [first] : []);
      await prisma.broadcastItem.update({ where: { id: item.id }, data: { status: "SENT", text: (c.message || `Modelo ${c.templateName}`).replace("{{1}}", first), sentAt: new Date(), error: null, externalId: id ?? null } });
      return { sent: true, itemId: item.id };
    }
    let text = "";
    const variants = Array.isArray(c.variants) ? (c.variants as string[]).filter(Boolean) : [];
    const template = variants.length ? variants[item.position % variants.length] : c.message; // rodízio das 3 variações
    if (template.trim()) {
      const base = fillName(template, item.name, item.company, (item.vars ?? {}) as Record<string, unknown>);
      if (c.useAi) {
        const prev = await prisma.broadcastItem.findFirst({ where: { campaignId: c.id, status: "SENT" }, orderBy: { sentAt: "desc" }, select: { text: true } });
        text = await varyMessage(base, prev?.text).catch(() => base);
      } else text = base;
      if (c.channel === "sms") await sendComteleSms(item.phone, text);
      else if (c.channel === "call") throw new Error("Ligação por voz foi removida do painel. Crie a campanha pelo WhatsApp ou SMS.");
      else { const mid = await sendText(item.phone, text); if (mid) await prisma.broadcastItem.update({ where: { id: item.id }, data: { externalId: mid } }).catch(() => {}); }
    }
    if (c.audioText.trim() && c.channel === "whatsapp") {
      const personal = /\{nome\}|\{empresa\}/i.test(c.audioText);
      let b64 = personal ? null : c.audioBase64;
      if (!b64) {
        b64 = (await generateSpeech(fillName(c.audioText, item.name, item.company), c.organizationId)).toString("base64");
        if (!personal) await prisma.broadcastCampaign.update({ where: { id: c.id }, data: { audioBase64: b64 } });
      }
      await sendAudio(item.phone, b64);
      if (!text) text = `🎤 Áudio: ${fillName(c.audioText, item.name, item.company)}`;
    }
    await prisma.broadcastItem.update({ where: { id: item.id }, data: { status: "SENT", text, sentAt: new Date(), error: null } });
    return { sent: true, itemId: item.id };
  } catch (e) {
    const msg = (e as Error).message.slice(0, 300);
    // WhatsApp caiu (sessão fechada no servidor): o contato NÃO vira erro nem a campanha pausa.
    // Ele continua na fila e a campanha tenta de novo sozinha (2, 4, 6... até 10 min) até o WhatsApp voltar,
    // e continua exatamente de onde parou. Só pausa se ficar mais de ~12 h sem conseguir.
    if (c.channel === "whatsapp" && isConnError(msg)) {
      const n = Number(/tentativa (\d+)/.exec(item.error ?? "")?.[1] ?? 0) + 1;
      await prisma.broadcastItem.update({ where: { id: item.id }, data: { error: `Aguardando o WhatsApp reconectar (tentativa ${n}). A campanha continua sozinha de onde parou.` } });
      if (n >= 80) {
        await prisma.broadcastCampaign.update({ where: { id: c.id }, data: { status: "paused" } });
        await logActivity("prospeccao", `Disparo pausado: o WhatsApp ficou desconectado por muitas horas (${c.name}). Reconecte e clique em Iniciar.`);
      } else {
        await prisma.broadcastCampaign.update({ where: { id: c.id }, data: { nextSendAt: new Date(Date.now() + Math.min(10, 2 * n) * 60_000) } });
        if (n === 1 || n % 6 === 0) await logActivity("prospeccao", `Disparo aguardando o WhatsApp reconectar: ${c.name}`);
      }
      return { sent: false, reason: "waiting_connection", error: msg };
    }
    await prisma.broadcastItem.update({ where: { id: item.id }, data: { status: "ERROR", error: msg } });
    // Sem configuração, ou 5 erros seguidos (número a número): pausa para não queimar a lista inteira
    const last = await prisma.broadcastItem.findMany({ where: { campaignId: c.id, status: { in: ["SENT", "ERROR"] } }, orderBy: { position: "desc" }, take: 5, select: { status: true } });
    if (/habilit|comtele|removida|configure|n[ãa]o foi habilitado/i.test(msg) || (last.length === 5 && last.every((x) => x.status === "ERROR"))) {
      await prisma.broadcastCampaign.update({ where: { id: c.id }, data: { status: "paused" } });
    }
    return { sent: false, reason: "error", error: msg };
  }
}

// Erro de conexão do WhatsApp (sessão caiu, desconectado, servidor reiniciando): espera e tenta de novo
export function isConnError(msg: string) {
  return /connection closed|caiu no servidor|desconectad|n[ãa]o conectado|not connected|connection (lost|failure)|ECONNRESET|ETIMEDOUT|fetch failed|HTTP 50[234]|timed? ?out/i.test(msg);
}

// Chamado pela função agendada (a cada minuto) para todas as organizações
export async function runBroadcasts() {
  await withSystem(() => prisma.broadcastCampaign.updateMany({ where: { status: "scheduled", nextSendAt: { lte: new Date() } }, data: { status: "running" } }));
  const due = await withSystem(() => prisma.broadcastCampaign.findMany({ where: { status: "running", OR: [{ nextSendAt: null }, { nextSendAt: { lte: new Date() } }] }, select: { id: true, organizationId: true }, take: 50 }));
  const results = [];
  for (const c of due) results.push(await withOrg(c.organizationId, () => tickCampaign(c.id)).catch((e) => ({ sent: false, error: (e as Error).message })));
  return { campaigns: due.length, sent: results.filter((r) => r.sent).length };
}
