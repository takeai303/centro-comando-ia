// Secretário Executivo: responde por texto/voz, pesquisa na web em tempo real
// e consulta os dados internos do painel (agenda, CRM, aprovações, financeiro).
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { getConfig } from "./settings";
import { listEvents } from "./calendar";
import { financeSummary } from "./asaas";
import type { AppContext } from "./auth";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function internalContext(app: AppContext) {
  const organizationId = currentOrgId();
  const cfg = await getConfig();
  const tz = cfg.TIMEZONE || "America/Sao_Paulo";
  const ctx: Record<string, unknown> = { empresa: app.orgName, agora: new Date().toLocaleString("pt-BR", { timeZone: tz }), fuso: tz };
  const tasks: Promise<void>[] = [];

  if (app.modules.includes("crm")) {
    tasks.push((async () => {
      const stages = await prisma.crmStage.findMany({ where: { organizationId }, orderBy: { position: "asc" }, include: { _count: { select: { contacts: true } } } });
      const recent = await prisma.contact.findMany({ where: { organizationId }, orderBy: { createdAt: "desc" }, take: 10 });
      const today = new Date(); today.setHours(0, 0, 0, 0);
      ctx.crm = {
        colunas: stages.map((s) => ({ coluna: s.name, leads: s._count.contacts })),
        novos_leads_hoje: await prisma.contact.count({ where: { organizationId, createdAt: { gte: today } } }),
        ultimos_leads: recent.map((c) => ({ nome: c.name, telefone: c.phone, canal: c.channel, procedimento: c.procedure, agendamento: c.appointmentAt?.toISOString() ?? null, ia_pausada: c.aiPaused })),
      };
    })());
  }
  if (app.modules.includes("agenda") && cfg.GOOGLE_REFRESH_TOKEN) {
    tasks.push((async () => {
      const evs = await listEvents(new Date(Date.now() - 3600_000), new Date(Date.now() + 7 * 86400_000));
      ctx.agenda_proximos_7_dias = evs.slice(0, 30).map((e) => ({ titulo: e.title, inicio: e.start, fim: e.end }));
    })().catch(() => { ctx.agenda = "indisponível no momento"; }));
  }
  if (app.modules.includes("financeiro") && cfg.ASAAS_API_KEY) {
    tasks.push((async () => {
      const f = await financeSummary();
      ctx.financeiro = { saldo: f.balance, recebido_mes: f.receivedMonth, pendentes: f.pendingTotal, vencidas: f.overdueTotal };
    })().catch(() => {}));
  }
  tasks.push((async () => {
    ctx.aprovacoes_pendentes = await prisma.approval.count({ where: { organizationId, status: "PENDING" } });
  })());
  await Promise.all(tasks);
  return ctx;
}

function instructions(ctx: unknown, assistantName: string) {
  return `Você é ${assistantName}, o Secretário Executivo por voz deste painel. Fale em português do Brasil, de forma natural e direta, como numa conversa por voz.
- Respostas curtas (até 4 frases), sem markdown, sem listas longas, sem links crus (diga o nome da fonte).
- Para clima, notícias, cotações e qualquer fato atual, PESQUISE NA WEB antes de responder.
- Para perguntas sobre agenda, leads, CRM, aprovações e finanças, use os DADOS INTERNOS abaixo. Se não houver o dado, diga isso.
DADOS INTERNOS (JSON): ${JSON.stringify(ctx)}`;
}

export async function askSecretary(app: AppContext, question: string, history: { role: "user" | "assistant"; text: string }[]) {
  const cfg = await getConfig();
  const ctx = await internalContext(app);
  const sys = instructions(ctx, cfg.AGENT_NAME && cfg.AGENT_NAME !== "Assistente" ? cfg.AGENT_NAME : "Secretário");
  const turns = [...history.slice(-8), { role: "user" as const, text: question }];
  const prefer = cfg.AI_TEXT_PROVIDER === "gemini" ? ["gemini", "openai"] : ["openai", "gemini"];

  for (const p of prefer) {
    if (p === "openai" && cfg.OPENAI_API_KEY) {
      const res = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: cfg.OPENAI_TEXT_MODEL || "gpt-4o",
          instructions: sys,
          input: turns.map((t) => ({ role: t.role, content: t.text })),
          tools: [{ type: "web_search", user_location: { type: "approximate", country: "BR", timezone: cfg.TIMEZONE || "America/Sao_Paulo" } }],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(`OpenAI: ${data.error?.message ?? res.statusText}`);
      const text = (data.output ?? []).filter((o: any) => o.type === "message").flatMap((o: any) => o.content ?? []).map((c: any) => c.text ?? "").join("").trim();
      return { answer: text || "Não consegui uma resposta agora.", provider: "openai", web: (data.output ?? []).some((o: any) => o.type === "web_search_call") };
    }
    if (p === "gemini" && cfg.GEMINI_API_KEY) {
      const model = cfg.GEMINI_TEXT_MODEL || "gemini-2.5-flash";
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": cfg.GEMINI_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sys }] },
          contents: turns.map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [{ text: t.text }] })),
          tools: [{ google_search: {} }],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(`Gemini: ${data.error?.message ?? res.statusText}`);
      const cand = data.candidates?.[0];
      const text = (cand?.content?.parts ?? []).map((x: any) => x.text ?? "").join("").trim();
      return { answer: text || "Não consegui uma resposta agora.", provider: "gemini", web: Boolean(cand?.groundingMetadata?.webSearchQueries?.length) };
    }
  }
  throw new Error("Secretário: configure uma chave OpenAI ou Gemini em Configurações de IA.");
}
