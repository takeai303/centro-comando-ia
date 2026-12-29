// Piloto automático dos especialistas: trabalham sozinhos e mandam para o dono APROVAR no WhatsApp.
// - Social Media (todo dia): 1 Reel em vídeo + Stories em carrossel (vendas, marketing, negócios) → aprovação (ou sozinha) → Instagram
// - Copywriter (todo dia): 3 textos de anúncio + 1 texto de disparo → aprovação → fica salvo
// - Gestor de tráfego (todo dia): relatório das campanhas da Meta (só leitura, nada é mexido sozinho)
// - Estrategista (todo dia): resumo com 3 ações para hoje
import { createHmac } from "node:crypto";
import { prisma, logActivity } from "./db";
import { currentOrgId } from "./context";
import { getConfig, saveSettings, appUrl, type Config } from "./settings";
import { generateJSON, generateText } from "./ai";
import { sendText, sendMedia } from "./whatsapp";

const on = (v?: string) => v === "on" || v === "true";
const secret = () => process.env.AUTH_SECRET || process.env.JWT_SECRET || "drb";
export const approvalToken = (id: string) => createHmac("sha256", secret()).update(`aprovar:${id}`).digest("hex").slice(0, 24);
export const approvalLink = (id: string) => `${appUrl().replace(/\/$/, "")}/aprovar/${id}?t=${approvalToken(id)}`;

function localNow(tz: string) {
  const d = new Date();
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false, weekday: "short" }).formatToParts(d).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24, weekday: String(p.weekday) };
}

async function approverPhones(cfg: Config) {
  const list = [cfg.AUTOPILOT_PHONE, cfg.HANDOFF_ALERT_NUMBERS].join(",").split(/[,;\s]+/).map((x) => x.replace(/\D/g, "")).filter((x) => x.length >= 10);
  if (list.length) return [...new Set(list)].slice(0, 3);
  const org = await prisma.organization.findUnique({ where: { id: currentOrgId() }, select: { phone: true } });
  const ph = (org?.phone ?? "").replace(/\D/g, "");
  return ph.length >= 10 ? [ph.startsWith("55") ? ph : `55${ph}`] : [];
}
async function notify(cfg: Config, text: string, image?: { base64: string; mime: string }) {
  const phones = await approverPhones(cfg);
  if (!phones.length) throw new Error("Informe o WhatsApp que recebe as aprovações.");
  let sent = 0;
  let err = "";
  // Tudo chega direto no WhatsApp: a imagem com a legenda (quando tem) ou o texto completo
  const one = (p: string) => image
    ? sendMedia(p, { mediatype: "image", mimetype: image.mime, base64: image.base64, fileName: "post.jpg", caption: text.slice(0, 1000) })
    : sendText(p, text);
  for (const p of phones) await one(p).then(() => sent++).catch((e) => { err = e?.message ?? String(e); console.error("[autopilot] whatsapp", err); });
  if (!sent) throw new Error(`Não consegui enviar no WhatsApp: ${err}`);
  return sent;
}
const business = (cfg: Config) => [cfg.BUSINESS_NAME && `Empresa: ${cfg.BUSINESS_NAME}.`, cfg.BUSINESS_DESCRIPTION && `Sobre a empresa: ${cfg.BUSINESS_DESCRIPTION}`].filter(Boolean).join("\n") || "Empresa sem descrição cadastrada.";

// ---------- Copywriter ----------
async function copyWeek(cfg: Config) {
  const { supervise } = await import("./supervisor");
  const sys = "Você é o Copywriter da empresa. Crie para hoje: 3 textos de anúncio (Meta Ads) com ângulos diferentes (dor, desejo, prova) e 1 texto curto de disparo no WhatsApp para a base de clientes, com CTA. Responda em JSON: {\"anuncios\": [{\"titulo\": título curto, \"texto\": texto do anúncio}], \"disparo\": texto do disparo (use {nome} para o nome)}. Português do Brasil, sem markdown, sem inventar números ou depoimentos.";
  const sup = await supervise({ specialist: "copywriter", label: "Lucas (Copywriter)", ask: `Copys do dia para ${business(cfg)}`,
    produce: async (feedback) => JSON.stringify(await generateJSON({ system: sys, prompt: feedback ? `${business(cfg)}\n\n${feedback}` : business(cfg), temperature: 0.85 })) });
  const ai = JSON.parse(sup.output) as { anuncios: { titulo: string; texto: string }[]; disparo: string };
  const anuncios = (ai.anuncios ?? []).slice(0, 3).map((x) => ({ titulo: String(x.titulo), texto: String(x.texto) }));
  const summary = [...anuncios.map((x, i) => `ANÚNCIO ${i + 1} – ${x.titulo}\n${x.texto}`), `DISPARO NO WHATSAPP\n${String(ai.disparo ?? "")}`].join("\n\n");
  const a = await prisma.approval.create({ data: { organizationId: currentOrgId(), type: "COPY", title: "Copys do dia", summary: summary.slice(0, 6000), payload: { anuncios, disparo: String(ai.disparo ?? "") }, createdBy: "Copywriter (piloto automático)" } });
  await notify(cfg, `✍️ *Lucas · Copywriter* – copys de hoje${sup.review ? ` (nota ${sup.review.nota}/10 do Thiago)` : ""}\n\n${summary.slice(0, 3200)}\n\n✅ Responda *SIM* para aprovar ou *NÃO* para descartar.`);
  return a.id;
}

// ---------- Gestor de tráfego ----------
async function trafficReport(cfg: Config) {
  if (!cfg.META_ADS_TOKEN && !cfg.META_ACCESS_TOKEN) return null;
  const { metaAnalyze } = await import("./meta-ads-ai");
  const r = await metaAnalyze("Relatório diário curto para o dono: como foram as campanhas ontem e nos últimos 7 dias, o que está bom, o que está ruim e o que você recomenda fazer hoje (pausar, manter ou aumentar orçamento), com números.", "last_7d").catch(() => null);
  if (!r) return null;
  const an = r.analysis;
  const text = `📊 *Gestor de tráfego* – relatório do dia (nota ${an.nota}/10)\n\n${an.resumo}\n\n${an.alertas.length ? `⚠️ ${an.alertas.slice(0, 3).join("\n⚠️ ")}\n\n` : ""}✅ Recomendações:\n${an.proximos_passos.slice(0, 4).map((x) => `• ${x}`).join("\n")}\n\nNada foi alterado nas campanhas. Para aplicar, abra Tráfego Pago no painel:\n${appUrl().replace(/\/$/, "")}/trafego`;
  await notify(cfg, text.slice(0, 3500));
  return true;
}

// ---------- Estrategista ----------
async function weeklyStrategy(cfg: Config) {
  const org = currentOrgId();
  const since = new Date(Date.now() - 7 * 86400_000);
  const [leads, msgsIn, sales, sum, scheduled] = await Promise.all([
    prisma.contact.count({ where: { organizationId: org, createdAt: { gte: since } } }),
    prisma.chatMessage.count({ where: { organizationId: org, direction: "in", createdAt: { gte: since } } }),
    prisma.sale.count({ where: { organizationId: org, createdAt: { gte: since }, status: "approved" } }),
    prisma.sale.aggregate({ where: { organizationId: org, createdAt: { gte: since }, status: "approved" }, _sum: { value: true } }),
    prisma.contact.count({ where: { organizationId: org, stage: { systemKey: "scheduled" } } }).catch(() => 0),
  ]);
  const dados = `Últimos 7 dias: ${leads} leads novos, ${msgsIn} mensagens recebidas, ${sales} vendas aprovadas somando R$ ${(sum._sum.value ?? 0).toFixed(2)}, ${scheduled} contatos na etapa Agendado.`;
  const text = await generateText({
    system: "Você é o Estrategista de negócios da empresa. Escreva para o dono, no WhatsApp, um resumo diário em até 8 linhas: leitura dos números (sem inventar dados) e 3 ações práticas e específicas para hoje, numeradas. Português do Brasil, sem markdown.",
    prompt: `${business(cfg)}\n\n${dados}`, temperature: 0.6,
  });
  await notify(cfg, `🧭 *Estrategista* – resumo do dia\n\n${dados}\n\n${text}`.slice(0, 3500));
  return true;
}

// ---------- Camila (Web Designer), Dr. Henrique (Jurídico), Marcos (Contábil), Juliana (Vendas) ----------
const DAILY: Record<string, { person: string; title: string; emoji: string; ask: string }> = {
  webdesigner: { person: "Camila", title: "Web Designer", emoji: "🎨", ask: "Me mande, em até 10 linhas, 1 melhoria prática para fazer HOJE no meu site ou página de vendas (título, oferta, prova, botão, velocidade ou celular), com o texto novo pronto para eu trocar e por que isso aumenta as vendas." },
  juridico: { person: "Dr. Henrique", title: "Consultor Jurídico", emoji: "⚖️", ask: "Me mande, em até 10 linhas, 1 orientação jurídica prática de HOJE para o meu negócio (contratos, termos de uso, LGPD, cobrança, direito do consumidor, garantia ou reembolso), com o que eu devo fazer e um modelo de cláusula ou texto curto se couber." },
  contabil: { person: "Marcos", title: "Consultor Contábil", emoji: "🧮", ask: "Com os números abaixo, me mande em até 10 linhas um resumo financeiro do dia (faturamento, ticket médio, reembolsos) e 1 dica prática de imposto, caixa ou precificação para HOJE. Não invente números que não estão nos dados." },
  vendas: { person: "Juliana", title: "Consultora de Vendas", emoji: "🤝", ask: "Com os dados e trechos de conversas abaixo, me mande em até 12 linhas: o que mais está travando as vendas (objeções que apareceram) e 1 script pronto de abordagem ou de quebra de objeção para a IA e o time usarem HOJE. Não invente dados." },
};
async function dailySpecialist(cfg: Config, id: "webdesigner" | "juridico" | "contabil" | "vendas") {
  const org = currentOrgId();
  const d = DAILY[id];
  let ctx = "";
  if (id === "contabil") {
    const since = new Date(Date.now() - 30 * 86400_000);
    const [n, sum, refunds, today] = await Promise.all([
      prisma.sale.count({ where: { organizationId: org, createdAt: { gte: since }, status: "approved" } }),
      prisma.sale.aggregate({ where: { organizationId: org, createdAt: { gte: since }, status: "approved" }, _sum: { value: true } }),
      prisma.sale.count({ where: { organizationId: org, createdAt: { gte: since }, status: { in: ["refunded", "chargeback"] } } }),
      prisma.sale.aggregate({ where: { organizationId: org, createdAt: { gte: new Date(Date.now() - 86400_000) }, status: "approved" }, _sum: { value: true } }),
    ]);
    const total = sum._sum.value ?? 0;
    ctx = `Últimos 30 dias: ${n} vendas aprovadas, total R$ ${total.toFixed(2)}, ticket médio R$ ${(n ? total / n : 0).toFixed(2)}, ${refunds} reembolsos/chargebacks. Últimas 24 h: R$ ${(today._sum.value ?? 0).toFixed(2)}.`;
  }
  if (id === "vendas") {
    const since = new Date(Date.now() - 2 * 86400_000);
    const [stages, msgs] = await Promise.all([
      prisma.contact.groupBy({ by: ["stageId"], where: { organizationId: org }, _count: true }).catch(() => [] as { stageId: string | null; _count: number }[]),
      prisma.chatMessage.findMany({ where: { organizationId: org, direction: "in", createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 40, select: { text: true } }),
    ]);
    const names = await prisma.crmStage.findMany({ where: { organizationId: org }, select: { id: true, name: true } });
    const etapas = stages.map((x) => `${names.find((n) => n.id === x.stageId)?.name ?? "Sem etapa"}: ${x._count}`).join(", ");
    ctx = `Leads por etapa do CRM: ${etapas || "nenhum"}.\nMensagens recebidas dos leads nas últimas 48 h (trechos):\n${msgs.map((m) => `- ${m.text.slice(0, 160)}`).join("\n") || "(nenhuma)"}`;
  }
  const { specialistReplyFull } = await import("./specialists");
  const { text, review } = await specialistReplyFull(id, [{ role: "user", text: d.ask }], ctx);
  await notify(cfg, `${d.emoji} *${d.person} · ${d.title}* – ${id === "contabil" ? "resumo financeiro" : id === "vendas" ? "vendas de hoje" : "dica do dia"}${review ? ` (nota ${review.nota}/10 do Thiago)` : ""}\n\n${text}`.slice(0, 3500));
  return true;
}

// ---------- Sofia (Recrutadora / RH) ----------
// Todo dia: candidatos que conversaram com a agente de RH (dados, perfil e se vale contratar) e quem se afiliou (virou vendedor).
async function rhReport(cfg: Config) {
  const org = currentOrgId();
  const since = new Date(Date.now() - 24 * 3600_000);
  const rh = await prisma.aiAgent.findMany({ where: { organizationId: org, type: "rh" }, select: { id: true, name: true } });
  const rhName = (rh[0]?.name || "Sofia").split(/\s[–-]\s/)[0];
  const conns = rh.length ? await prisma.waConnection.findMany({ where: { organizationId: org, agentId: { in: rh.map((a) => a.id) } }, select: { id: true } }).catch(() => []) : [];
  const connIds = conns.map((c) => c.id);
  const mainIsRh = rh.some((a) => a.id === cfg.WA_MAIN_AGENT_ID);
  const contacts = await prisma.contact.findMany({
    where: { organizationId: org, lastMessageAt: { gte: since }, OR: [...(connIds.length ? [{ waConnection: { in: connIds } }] : []), ...(mainIsRh ? [{ waConnection: "" }] : []), { tags: { array_contains: ["Candidato"] } }] },
    orderBy: { lastMessageAt: "desc" }, take: 12, select: { id: true, name: true, phone: true },
  });
  let candidatos = "Nenhum candidato conversou com a recrutadora nas últimas 24 h.";
  if (contacts.length) {
    const blocos: string[] = [];
    for (const c of contacts) {
      const msgs = await prisma.chatMessage.findMany({ where: { contactId: c.id }, orderBy: { createdAt: "desc" }, take: 40, select: { direction: true, text: true } });
      blocos.push(`CANDIDATO ${c.name || "(sem nome)"} · WhatsApp ${c.phone}\n${msgs.reverse().map((m) => `${m.direction === "in" ? "Candidato" : rhName}: ${m.text.slice(0, 300)}`).join("\n")}`);
    }
    candidatos = await generateText({
      system: "Você é a recrutadora (RH) da empresa e faz o relatório diário para o dono no WhatsApp. Para cada candidato das conversas, escreva em poucas linhas: nome, WhatsApp, cidade/estado, experiência em vendas, tempo disponível por dia, se tem rede de empresários, meta de ganho, e-mail e chave Pix se informou, perfil (forte, médio ou fraco) e a sua recomendação: CONTRATAR, AVALIAR ou NÃO CONTRATAR, com o motivo em 1 frase. Use só o que está nas conversas; o que não foi dito, escreva \"não informou\". Comece pelos recomendados para contratar. Português do Brasil, sem markdown (pode usar *negrito* do WhatsApp nos nomes).",
      prompt: blocos.join("\n\n---\n\n").slice(0, 24000), temperature: 0.3,
    }).catch(() => "Não consegui resumir as conversas agora.");
  }
  const afiliados = await prisma.seller.findMany({ where: { organizationId: org, createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, select: { name: true, whatsapp: true, email: true, commissionPct: true, pixKey: true } });
  const af = afiliados.length
    ? afiliados.map((x) => `• *${x.name}* · WhatsApp ${x.whatsapp || "—"} · ${x.email || "sem e-mail"} · comissão ${x.commissionPct}%${x.pixKey ? " · Pix cadastrado" : " · sem Pix"}`).join("\n")
    : "Ninguém se afiliou nas últimas 24 h.";
  await notify(cfg, `👩‍💼 *${rhName} · Recrutadora (RH)* – relatório do dia\n\n*Candidatos (${contacts.length})*\n${candidatos}\n\n*Novos afiliados (${afiliados.length})*\n${af}`.slice(0, 3900));
  return true;
}

// Roda pelo cron (várias vezes por hora): cada trabalho sai 1 vez no dia/semana, no horário escolhido
export async function runAutopilotForOrg(cfg?: Config) {
  const c = cfg ?? (await getConfig());
  // Só no plano com o Time de Especialistas (Grande Empresa & Agência) ou na Matriz
  const org = await prisma.organization.findUnique({ where: { id: currentOrgId() }, select: { isMaster: true, modules: true } });
  const full = Boolean(org?.isMaster || (Array.isArray(org?.modules) && (org!.modules as string[]).includes("especialistas")));
  // Só o relatório do RH continua sozinho. Marketing, vendas, financeiro e jurídico agora trabalham juntos na Missão do Time.
  const jobs = { social: false, trafego: false, copy: false, estrategista: false, web: false, juridico: false, contabil: false, vendas: false, rh: on(c.AUTOPILOT_RH) };
  if (!full) return 0; // Bia e especialistas: só no plano Grande Empresa & Agência (com as chaves do cliente)
  if (!Object.values(jobs).some(Boolean)) return 0;
  const { day, hour, weekday } = localNow(c.TIMEZONE || "America/Sao_Paulo");
  const at = Math.min(21, Math.max(7, Number(c.AUTOPILOT_HOUR) || 9));
  if (hour >= 21) return 0;
  let done = 0;
  const run = async (key: string, weekly: boolean, fn: () => Promise<unknown>) => {
    if (weekly && weekday !== "Mon") return;
    // Cada especialista tem o seu horário (se não tiver, usa o horário geral) e só manda se estiver ligado
    const own = Number(c[`AUTOPILOT_HOUR_${key.toUpperCase()}` as keyof Config]);
    const h = Math.min(20, Math.max(7, own || at));
    if (hour < h) return;
    if (!on(c[`AUTOPILOT_${key.toUpperCase()}` as keyof Config] as string)) return;
    const mark = `AUTOPILOT_LAST_${key.toUpperCase()}`;
    const prev = String(c[mark as keyof Config] ?? "");
    if (prev === day) return;
    // Falhou hoje? Tenta de novo até 3 vezes, com pelo menos 20 min entre as tentativas
    const [pDay, pTries, pAt] = prev.split("|");
    const tries = pDay === day ? Number(pTries) || 0 : 0;
    if (tries >= 3 || (pDay === day && Date.now() - Number(pAt || 0) < 20 * 60_000)) return;
    await saveSettings({ [mark]: `${day}|${tries + 1}|${Date.now()}` }); // marca antes para não rodar duas vezes ao mesmo tempo
    try { await fn(); await saveSettings({ [mark]: day }); done++; await logActivity("especialistas", `Piloto automático: ${key} executado`); }
    catch (e) { await logActivity("especialistas", `Piloto automático (${key}) falhou (tentativa ${tries + 1}/3): ${(e as Error).message}`, "warn"); }
  };
  if (jobs.social) await run("social", false, () => import("./social-pack").then((m) => m.startSocialPack(c, business(c))));
  if (jobs.trafego) await run("trafego", false, () => trafficReport(c));
  if (jobs.copy) await run("copy", false, () => copyWeek(c));
  if (jobs.estrategista) await run("estrategista", false, () => weeklyStrategy(c));
  if (jobs.web) await run("web", false, () => dailySpecialist(c, "webdesigner"));
  if (jobs.juridico) await run("juridico", false, () => dailySpecialist(c, "juridico"));
  if (jobs.contabil) await run("contabil", false, () => dailySpecialist(c, "contabil"));
  if (jobs.vendas) await run("vendas", false, () => dailySpecialist(c, "vendas"));
  if (jobs.rh) await run("rh", false, () => rhReport(c));
  return done;
}

// Teste: gera agora um trabalho (botão "Testar agora" nas configurações)
export async function runAutopilotNow(key: "social" | "copy" | "trafego" | "estrategista" | "web" | "juridico" | "contabil" | "vendas" | "rh") {
  const c = await getConfig();
  if (!(await approverPhones(c)).length) throw new Error("Informe o WhatsApp que recebe as aprovações.");
  if (key === "social") return import("./social-pack").then((m) => m.startSocialPack(c, business(c)));
  if (key === "copy") return copyWeek(c);
  if (key === "web") return dailySpecialist(c, "webdesigner");
  if (key === "rh") return rhReport(c);
  if (key === "juridico" || key === "contabil" || key === "vendas") return dailySpecialist(c, key);
  if (key === "trafego") { const r = await trafficReport(c); if (!r) throw new Error("Conecte a conta de anúncios da Meta em Tráfego Pago para receber o relatório."); return r; }
  return weeklyStrategy(c);
}

// Resposta do dono no WhatsApp ("SIM" / "NÃO") aprova ou descarta o último item pendente do piloto automático.
// Retorna a mensagem de confirmação, ou null se a mensagem não é uma resposta de aprovação.
export async function handleApprovalReply(fromPhone: string, text: string): Promise<string | null> {
  // Missão do Time: o dono escolhe, aprova, pede ajuste ou liga a campanha respondendo aqui
  {
    const c0 = await getConfig();
    const dg = fromPhone.replace(/\D/g, "");
    if (dg && (await approverPhones(c0)).some((p) => p.slice(-8) === dg.slice(-8))) {
      const r = await (await import("./mission")).handleMissionReply(text).catch((e) => `Não consegui: ${(e as Error).message}`);
      if (r) return r;
    }
  }
  if (text.trim().length > 40) return null;
  const t = text.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[!.\s]+$/g, "");
  const yes = /^(sim|s|aprovar|aprovado|aprovo|pode|pode postar|pode publicar|publica|publicar|posta|ok|okay|manda|tudo|todos|os dois|👍)$/.test(t);
  // Conteúdo da Bia: escolhe o que publicar (só o Reel ou só os Stories)
  const onlyReels = /^(reels?|so (o )?reels?|apenas (o )?reels?|video|so video)$/.test(t);
  const onlyStories = /^(stories|story|storys|so (os )?stories|apenas (os )?stories)$/.test(t);
  const no = /^(nao|n|nao aprovo|descarta|descartar|recusa|recusar|rejeita|rejeitar|apaga|cancela|👎)$/.test(t);
  if (!yes && !no && !onlyReels && !onlyStories) return null;
  const cfg = await getConfig();
  const digits = fromPhone.replace(/\D/g, "");
  const phones = await approverPhones(cfg);
  if (!digits || !phones.some((p) => p.slice(-8) === digits.slice(-8))) return null;
  const a = await prisma.approval.findFirst({ where: { organizationId: currentOrgId(), status: { in: ["PENDING", "FAILED"] }, createdBy: { contains: "piloto automático" }, createdAt: { gte: new Date(Date.now() - 3 * 86400_000) } }, orderBy: { createdAt: "desc" } });
  if (!a) return null;
  const { approve, reject } = await import("./approvals");
  const pack = (a.payload as { pack?: string } | null)?.pack;
  if ((onlyReels || onlyStories) && pack) {
    try {
      const r = await (await import("./social-pack")).schedulePack(pack, onlyReels ? "REELS" : "STORY");
      await prisma.approval.update({ where: { id: a.id }, data: { status: "APPROVED", decidedAt: new Date(), result: r as object, error: null } });
      return onlyReels ? `🎬 Aprovado! Publicando só o *Reel* de *${a.title}*.` : `📲 Aprovado! Publicando só os *Stories* de *${a.title}*.`;
    } catch (e) { return `⚠️ Não consegui concluir *${a.title}*: ${(e as Error).message}`; }
  }
  if (onlyReels || onlyStories) return null;
  try {
    if (no) { await reject(a.id); return `🗑️ Descartado: *${a.title}*.`; }
    const r = await approve(a.id);
    return a.type === "IG_POST" ? (r.status === "DONE" || r.status === "APPROVED" ? (pack ? `✅ Aprovado! Publicando o Reel e os Stories de *${a.title}*.` : `✅ Aprovado! *${a.title}* foi publicado no Instagram.`) : `✅ Aprovado: *${a.title}*. (${r.status})`) : `✅ Aprovado: *${a.title}*.`;
  } catch (e) {
    return `⚠️ Não consegui concluir *${a.title}*: ${(e as Error).message}`;
  }
}
