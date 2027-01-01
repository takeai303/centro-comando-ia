// Follow-up automático (recuperação de vendas/agendamentos) e postagens agendadas.
// Executado pela função agendada da Netlify (netlify/functions/cron.mts) a cada 5 minutos.
import { moveToStage } from "./crm";
import { prisma, logActivity } from "./db";
import { withOrg, currentOrgId } from "./context";
import { getConfig, type Config } from "./settings";
import { generateText, type Provider } from "./ai";
import { deliver, orgModules, sendLibraryMedia, DEFAULT_PROMPT } from "./attendant";
import { sendText } from "./whatsapp";

const on = (v?: string) => v === "on";

export const DEFAULT_FOLLOWUP_PROMPT = `Escreva UMA mensagem curta de follow-up (máx. 2 frases) para retomar a conversa com o paciente que parou de responder.
Objetivo: recuperar o agendamento ou a venda, de acordo com o que foi conversado. Seja gentil, nada insistente, e faça uma pergunta simples no final.
Na tentativa 1 retome o assunto; na 2 ofereça ajuda/benefício; na última, despeça-se deixando a porta aberta.`;

export const DEFAULT_FOLLOWUP_MESSAGES = `Oi {nome}! Passando para saber se ficou alguma dúvida 😊 Posso te ajudar a agendar?
---
{nome}, ainda temos horários disponíveis esta semana. Quer que eu reserve um para você?
---
Oi {nome}, vou encerrar por aqui para não te incomodar. Quando quiser, é só me chamar que eu te ajudo! 💚`;

function localNow(tz: string) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hour: "numeric", hour12: false }).formatToParts(new Date());
  const hour = Number(p.find((x) => x.type === "hour")?.value ?? 0) % 24;
  const wd = p.find((x) => x.type === "weekday")?.value ?? "Mon";
  return { hour, weekend: wd === "Sat" || wd === "Sun" };
}

async function runFollowupsForOrg(cfg: Config) {
  const organizationId = currentOrgId();
  const total = Math.min(5, Math.max(1, Number(cfg.FOLLOWUP_COUNT) || 3));
  const intervalH = Math.max(1, Number(cfg.FOLLOWUP_INTERVAL_HOURS) || 24);
  if (on(cfg.FOLLOWUP_BUSINESS_HOURS)) {
    const { hour, weekend } = localNow(cfg.TIMEZONE || "America/Sao_Paulo");
    if (weekend || hour < (Number(cfg.AGENT_WORK_START) || 8) || hour >= (Number(cfg.AGENT_WORK_END) || 18)) return 0;
  }
  const stages = await prisma.crmStage.findMany({ where: { organizationId, systemKey: { in: ["scheduled", "human", "done", "won"] } }, select: { id: true } });
  const candidates = await prisma.contact.findMany({
    where: {
      organizationId,
      channel: "whatsapp",
      aiPaused: false,
      appointmentAt: null,
      callbackAt: null, // tem retorno combinado (dia/hora que o cliente disse): espera essa data, sem follow-up antes
      followupCount: { lt: total },
      lastInboundAt: { not: null },
      lastMessageAt: { lte: new Date(Date.now() - intervalH * 3600_000) },
      ...(stages.length ? { OR: [{ stageId: null }, { stageId: { notIn: stages.map((s) => s.id) } }] } : {}),
    },
    take: 15,
    orderBy: { lastMessageAt: "asc" },
  });
  const fixed = (cfg.FOLLOWUP_MESSAGES?.trim() || DEFAULT_FOLLOWUP_MESSAGES).split(/\n-{3,}\n/).map((x) => x.trim()).filter(Boolean);
  let sent = 0;
  for (const c of candidates) {
    // só faz follow-up se a última mensagem foi nossa (o paciente parou de responder)
    if (Array.isArray(c.tags) && (c.tags as string[]).includes("Prospecção")) continue; // prospecção tem retomada própria
    const last = await prisma.chatMessage.findFirst({ where: { organizationId, contactId: c.id }, orderBy: { createdAt: "desc" } });
    if (!last || last.direction !== "out") continue;
    const n = c.followupCount + 1;
    const first = (c.name || "").split(" ")[0] || "";
    let text: string;
    if (cfg.FOLLOWUP_AI !== "off") {
      const hist = await prisma.chatMessage.findMany({ where: { contactId: c.id }, orderBy: { createdAt: "desc" }, take: 15 });
      text = await generateText({
    cheap: true,
        system: `${await agentPromptFor(cfg, c)}\n\n${cfg.FOLLOWUP_PROMPT?.trim() || DEFAULT_FOLLOWUP_PROMPT}\nEsta é a tentativa ${n} de ${total}. Escreva só a mensagem, sem aspas.`,
        prompt: `Paciente: ${c.name || "sem nome"} | procedimento: ${c.procedure || "—"}\nConversa:\n${hist.reverse().map((m) => `${m.author === "patient" ? "Paciente" : "Clínica"}: ${m.text}`).join("\n")}`,
        provider: (cfg.AGENT_MODEL as Provider) || undefined,
      }).catch(() => "");
    } else {
      text = fixed[Math.min(n - 1, fixed.length - 1)] ?? "";
    }
    text = text.replace(/\{nome\}/g, first).replace(/^"|"$/g, "").trim();
    if (!text) continue;
    try {
      await deliver("whatsapp", c.phone || c.externalId, c.id, text, { kind: "followup" });
      await prisma.contact.update({ where: { id: c.id }, data: { followupCount: n } });
      await moveToStage(c.id, "followup").catch(() => {});
      sent++;
    } catch (e) {
      await logActivity("followup", `Falha no follow-up de ${c.name || c.phone}: ${e instanceof Error ? e.message : e}`, "error");
    }
  }
  if (sent) await logActivity("followup", `${sent} follow-up(s) enviado(s)`);
  return sent;
}

// ---------------- Prospecção: retorno combinado e follow-up de quem sumiu ----------------
// Roda sempre (não depende do Follow-Up geral): a IA nunca deixa um lead de prospecção morrer,
// só para quando ele diz que não tem interesse (etiqueta "Sem interesse").
const SDR_MAX = 4;
// Prompt do agente que cuida deste contato (o agente do número em que ele fala; senão o agente principal)
async function agentPromptFor(cfg: Config, c: { waConnection?: string }) {
  const { loadAgent } = await import("./ai-agents");
  const conn = c.waConnection ? await prisma.waConnection.findUnique({ where: { id: c.waConnection }, select: { agentId: true } }).catch(() => null) : null;
  const agent = (await loadAgent(conn?.agentId).catch(() => null)) ?? (await loadAgent(cfg.WA_MAIN_AGENT_ID).catch(() => null));
  return agent?.prompt?.trim() || cfg.AGENT_PROMPT || DEFAULT_PROMPT;
}

async function sdrMessage(cfg: Config, c: { id: string; name: string; callbackNote: string; waConnection?: string }, kind: "retorno" | "followup" | "pendente", n: number) {
  const hist = await prisma.chatMessage.findMany({ where: { contactId: c.id }, orderBy: { createdAt: "desc" }, take: 20 });
  const first = (c.name || "").split(" ")[0] || "";
  const goal = kind === "retorno"
    ? `Agora é o horário que vocês combinaram para voltar a conversar${c.callbackNote ? ` (${c.callbackNote})` : ""}. Escreva a mensagem para retomar: cumprimente pelo nome, lembre em meia frase que combinaram de falar agora e já siga para o próximo passo da conversa (continue exatamente de onde parou), terminando com uma pergunta.`
    : kind === "pendente"
    ? `O lead mandou a ÚLTIMA mensagem da conversa e ela ficou SEM RESPOSTA (houve uma falha técnica do nosso lado). Responda agora a última mensagem dele de forma natural, como se estivesse respondendo normalmente (sem pedir desculpas pela demora de forma exagerada, no máximo um "desculpa a demora"), e continue a conversa seguindo o seu roteiro, terminando com uma pergunta.`
    : `O lead parou de responder. Esta é a retomada ${n} de ${SDR_MAX}. Escreva UMA mensagem curta (1 ou 2 frases) que retome de onde a conversa parou, com um ângulo novo (benefício, curiosidade ou pergunta simples), terminando com uma pergunta fácil de responder. ${n === SDR_MAX ? "É a última tentativa: deixe a porta aberta com leveza, sem pressão." : "Nunca diga que vai encerrar."}`;
  const text = await generateText({
    cheap: true,
    system: `${await agentPromptFor(cfg, c)}\n\nVocê está em uma conversa pelo WhatsApp. ${goal} Mensagem curta, humana, no máximo 1 emoji, sem aspas. Não repita mensagens anteriores. Nunca diga que é mensagem automática.`,
    prompt: `Lead: ${c.name || "sem nome"}\nConversa (mais antiga primeiro):\n${hist.reverse().map((m) => `${m.direction === "in" ? "Lead" : "Nós"}: ${m.text}`).join("\n")}`,
    provider: (cfg.AGENT_MODEL as Provider) || undefined,
  }).catch(() => "");
  return text.replace(/\{nome\}/g, first).replace(/^"|"$/g, "").trim();
}
async function runSdrForOrg(cfg: Config) {
  const organizationId = currentOrgId();
  const { hour } = localNow(cfg.TIMEZONE || "America/Sao_Paulo");
  let sent = 0;
  // 1) Retornos combinados que chegaram no horário (qualquer hora entre 7h e 21h)
  if (hour >= 7 && hour < 21) {
    const due = await prisma.contact.findMany({ where: { organizationId, channel: "whatsapp", aiPaused: false, callbackAt: { lte: new Date() } }, take: 15, orderBy: { callbackAt: "asc" } });
    for (const c of due) {
      const claim = await prisma.contact.updateMany({ where: { id: c.id, callbackAt: c.callbackAt }, data: { callbackAt: null } });
      if (claim.count !== 1) continue;
      const text = await sdrMessage(cfg, c, "retorno", 0);
      if (!text) { await prisma.contact.update({ where: { id: c.id }, data: { callbackAt: new Date(Date.now() + 30 * 60_000) } }); continue; } // IA indisponível: tenta de novo em 30 min
      try { await deliver("whatsapp", c.phone || c.externalId, c.id, text, { kind: "followup" }); sent++; await logActivity("followup", `📅 Retorno combinado enviado para ${c.name || c.phone}`); }
      catch (e) { await prisma.contact.update({ where: { id: c.id }, data: { callbackAt: new Date(Date.now() + 30 * 60_000) } }); await logActivity("followup", `Falha no retorno para ${c.name || c.phone}: ${(e as Error).message}`, "error"); }
    }
  }
  // 2) Nenhum lead fica sem resposta: se o cliente mandou a última mensagem e a IA não respondeu
  //    (falha da IA, crédito acabou, instabilidade), responde agora e continua o roteiro
  if (hour >= 7 && hour < 21) {
    const stuck = await prisma.crmStage.findMany({ where: { organizationId, systemKey: { in: ["human", "done", "won"] } }, select: { id: true } });
    const pend = await prisma.contact.findMany({
      where: { organizationId, channel: "whatsapp", aiPaused: false, OR: [{ aiPausedUntil: null }, { aiPausedUntil: { lte: new Date() } }],
        lastInboundAt: { lte: new Date(Date.now() - 15 * 60_000), gte: new Date(Date.now() - 5 * 86400_000) },
        ...(stuck.length ? { AND: [{ OR: [{ stageId: null }, { stageId: { notIn: stuck.map((s) => s.id) } }] }] } : {}) },
      take: 10, orderBy: { lastInboundAt: "asc" },
    });
    for (const c of pend) {
      const tags = Array.isArray(c.tags) ? (c.tags as string[]) : [];
      if (tags.includes("Sem interesse")) continue;
      const last = await prisma.chatMessage.findFirst({ where: { organizationId, contactId: c.id }, orderBy: { createdAt: "desc" } });
      if (!last || last.direction !== "in" || last.createdAt > new Date(Date.now() - 15 * 60_000)) continue;
      const text = await sdrMessage(cfg, c, "pendente", 0);
      if (!text) continue; // IA indisponível: tenta de novo no próximo ciclo
      try { await deliver("whatsapp", c.phone || c.externalId, c.id, text, { kind: "followup" }); sent++; await logActivity("followup", `💬 Respondida a mensagem que tinha ficado sem resposta: ${c.name || c.phone}`); }
      catch (e) { await logActivity("followup", `Falha ao responder ${c.name || c.phone}: ${(e as Error).message}`, "error"); }
    }
  }
  // 3) Follow-up de quem sumiu na prospecção (horário comercial, 1 por dia, até 4 vezes)
  if (hour >= 9 && hour < 19) {
    const leads = await prisma.contact.findMany({
      where: { organizationId, channel: "whatsapp", aiPaused: false, callbackAt: null, appointmentAt: null, followupCount: { lt: SDR_MAX }, tags: { array_contains: ["Prospecção"] }, lastMessageAt: { lte: new Date(Date.now() - 22 * 3600_000) } },
      take: 15, orderBy: { lastMessageAt: "asc" },
    });
    for (const c of leads) {
      const tags = Array.isArray(c.tags) ? (c.tags as string[]) : [];
      if (tags.includes("Sem interesse")) continue;
      const last = await prisma.chatMessage.findFirst({ where: { organizationId, contactId: c.id }, orderBy: { createdAt: "desc" } });
      if (!last || last.direction !== "out") continue; // ele respondeu por último: a IA já está cuidando
      const n = c.followupCount + 1;
      const text = await sdrMessage(cfg, c, "followup", n);
      if (!text) continue;
      try { await deliver("whatsapp", c.phone || c.externalId, c.id, text, { kind: "followup" }); await prisma.contact.update({ where: { id: c.id }, data: { followupCount: n } }); await moveToStage(c.id, "followup").catch(() => {}); sent++; }
      catch (e) { await logActivity("followup", `Falha no follow-up de prospecção de ${c.name || c.phone}: ${(e as Error).message}`, "error"); }
    }
  }
  if (sent) await logActivity("followup", `${sent} retomada(s) de prospecção enviada(s)`);
  return sent;
}

// ---------------- Postagens agendadas ----------------
function tzOffsetMin(tz: string, at: Date) {
  const s = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value || "GMT";
  const m = s.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)) : 0;
}

// Próxima execução (UTC) para postagens diárias/semanais no fuso da clínica
export function computeNextRun(mode: string, time: string, weekdays: number[], tz: string, after = new Date(), onceAt?: Date | null): Date | null {
  if (mode === "once") return onceAt && onceAt > after ? onceAt : null;
  const [hh, mm] = time.split(":").map(Number);
  for (let i = 0; i < 8; i++) {
    const off = tzOffsetMin(tz, after);
    const local = new Date(after.getTime() + off * 60_000);
    const cand = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + i, hh || 0, mm || 0) - off * 60_000;
    const d = new Date(cand);
    const wd = new Date(cand + off * 60_000).getUTCDay();
    if (d > after && (mode === "daily" || weekdays.includes(wd))) return d;
  }
  return null;
}

async function runPostsForOrg(cfg: Config) {
  const organizationId = currentOrgId();
  const due = await prisma.scheduledPost.findMany({ where: { organizationId, active: true, nextRunAt: { lte: new Date() } }, take: 20 });
  for (const p of due) {
    try {
      if (p.text.trim()) await sendText(p.targetJid, p.text);
      if (p.mediaId) await sendLibraryMedia("whatsapp", p.targetJid, null, p.mediaId, p.text ? "" : undefined);
      const next = computeNextRun(p.mode, p.time, (p.weekdays as number[]) ?? [], cfg.TIMEZONE || "America/Sao_Paulo", new Date(Date.now() + 60_000));
      await prisma.scheduledPost.update({ where: { id: p.id }, data: { lastRunAt: new Date(), lastError: null, nextRunAt: next, active: next ? p.active : false } });
      await logActivity("postagens", `Postagem enviada para ${p.targetName || p.targetJid}`);
    } catch (e) {
      await prisma.scheduledPost.update({ where: { id: p.id }, data: { lastError: e instanceof Error ? e.message : String(e), nextRunAt: new Date(Date.now() + 30 * 60_000) } });
    }
  }
  return due.length;
}

export async function runCron() {
  await import("./stock-faces").then((m) => m.ensureStockFaces()).catch((e) => console.error("[stock-faces]", e?.message));
  const orgs = await prisma.organization.findMany({ where: { status: "ACTIVE" }, select: { id: true } });
  const report: Record<string, { followups: number; posts: number }> = {};
  for (const o of orgs) {
    await withOrg(o.id, async () => {
      await import("./instagram-login").then((m) => m.igSubscribeComments()).catch(() => {});
      const modules = await orgModules();
      if (!modules.includes("whatsapp")) return;
      const cfg = await getConfig();
      if (!cfg.WA_INSTANCE) return;
      const followups = on(cfg.FOLLOWUP_ENABLED) && cfg.AGENT_ENABLED !== "off" ? await runFollowupsForOrg(cfg).catch(() => 0) : 0;
      const posts = await runPostsForOrg(cfg).catch(() => 0);
      if (cfg.AGENT_ENABLED !== "off") await runSdrForOrg(cfg).catch((e) => console.error("[sdr-followup]", e?.message));
      await import("./scheduled-jobs").then((m) => m.runScheduledJobs(cfg)).catch((e) => console.error("[scheduled-jobs]", e?.message));
      await import("./autopilot").then((m) => m.runAutopilotForOrg(cfg)).catch((e) => console.error("[autopilot]", e?.message));
      report[o.id] = { followups, posts };
    });
  }
  return report;
}
