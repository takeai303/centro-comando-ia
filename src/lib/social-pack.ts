// Bia (Social Media) no piloto automático: todo dia monta 1 Reel de 40–60 s (cena da IA de vídeo + dicas animadas + narração)
// + 1 sequência de Stories em carrossel (gancho → 3 dicas → chamada), sobre vendas, marketing, negócios e estratégia.
// Só publica depois do SIM no WhatsApp, a não ser que o dono ligue "Bia publica sozinha".
import { randomBytes } from "node:crypto";
import { prisma, logActivity } from "./db";
import { currentOrgId } from "./context";
import { getConfig, appUrl, type Config } from "./settings";
import { generateJSON } from "./ai";
import { sendText } from "./whatsapp";

/* eslint-disable @typescript-eslint/no-explicit-any */
const on = (v?: string) => v === "on" || v === "true";
const abs = (u: string) => (u.startsWith("http") ? u : `${appUrl()}${u}`);
type Slide = { k: string; t: string; b: string; n: number; total: number; brand: string; cta?: boolean };

async function sora(path: string, init: RequestInit & { raw?: boolean } = {}) {
  const cfg = await getConfig();
  if (!cfg.OPENAI_API_KEY) throw new Error("sem chave da OpenAI");
  const res = await fetch(`https://api.openai.com/v1${path}`, { ...init, headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(60000) });
  if (init.raw) { if (!res.ok) throw new Error(`vídeo ${res.status}`); return res; }
  const d: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(String(d.error?.message ?? res.statusText));
  return d;
}

// Gera o pacote do dia (chamado pelo piloto automático no horário da Bia)
export async function startSocialPack(cfg: Config, business: string) {
  const org = currentOrgId();
  const brand = org === "org_matriz" ? "Scala AI" : (cfg.BUSINESS_NAME || "");
  const recent = await prisma.igPost.findMany({ where: { organizationId: org, by: { startsWith: "bia:" }, mediaType: "REELS" }, orderBy: { createdAt: "desc" }, take: 10, select: { title: true } });
  const ai = await generateJSON<{ tema: string; legenda: string; cena: string; gancho: string; dicas: { titulo: string; texto: string; fala: string }[]; cta: string; fala_gancho: string; fala_cta: string }>({
    system: `Você é a Bia, social media sênior. Crie o conteúdo de HOJE para o Instagram sobre vendas, marketing, negócios ou estratégia real e prática para empresários (nada genérico, nada de promessa de ganho garantido). Responda em JSON:
{"tema": título curto,
 "gancho": frase curta e forte para abrir os Stories (até 9 palavras),
 "dicas": [3 itens {"titulo": até 6 palavras, "texto": explicação prática em até 22 palavras, "fala": narração dessa dica para o Reel, falada, natural, 25 a 40 palavras, com exemplo prático}],
 "fala_gancho": narração de abertura do Reel (2 frases curtas que prendem, até 25 palavras),
 "fala_cta": narração final com chamada para ação (até 22 palavras, ex.: segue o perfil e toca no link da bio),
 "cta": chamada final dos Stories (até 10 palavras, ex.: responda esta mensagem / link na bio),
 "legenda": legenda do Reel com gancho na 1ª linha (curto), 3 a 5 linhas de valor, CTA e 5 a 8 hashtags,
 "cena": descrição EM INGLÊS de um vídeo vertical cinematográfico de 12 segundos que ilustra o tema (pessoas de negócios reais, escritório moderno, celular com notificações de venda, reunião, gráficos subindo em tela), câmera em movimento suave, luz bonita, SEM texto escrito, SEM logos, SEM marcas}.
Português do Brasil (menos "cena"), sem markdown.`,
    prompt: `${business}\n\nNão repita estes temas recentes: ${recent.map((r) => r.title).join("; ") || "nenhum"}.`,
    temperature: 0.9,
  });
  const group = randomBytes(6).toString("hex");
  const by = `bia:${group}`;
  const dicas = (ai.dicas ?? []).slice(0, 3);
  const slides: Omit<Slide, "n" | "total" | "brand">[] = [
    { k: "Salve este story", t: String(ai.gancho || ai.tema), b: "Toque para ver as 3 dicas" },
    ...dicas.map((d, i) => ({ k: `Dica ${i + 1} de ${dicas.length}`, t: String(d.titulo), b: String(d.texto) })),
    { k: brand || "Fale com a gente", t: String(ai.cta || "Quer aplicar isso no seu negócio?"), b: "Responda esta mensagem ou toque no link da bio.", cta: true },
  ];
  for (let i = 0; i < slides.length; i++) {
    const sl: Slide = { ...slides[i], n: i + 1, total: slides.length, brand };
    const p = await prisma.igPost.create({ data: { organizationId: org, title: `Story ${i + 1}/${slides.length} · ${String(ai.tema).slice(0, 80)}`, videoUrl: "-", mediaType: "STORY", caption: JSON.stringify(sl), status: "awaiting", by } });
    await prisma.igPost.update({ where: { id: p.id }, data: { videoUrl: `/api/public/story-slide/${p.id}` } });
  }
  // Reel de 40–60 s: roteiro narrado (gancho → 3 dicas → chamada) montado por cima da cena feita pela IA de vídeo.
  const script = { segs: [
    { kind: "hook" as const, k: "Assista até o final", t: String(ai.gancho || ai.tema), b: "", brand, fala: String(ai.fala_gancho || ai.gancho) },
    ...dicas.map((d, i) => ({ kind: "tip" as const, k: `Dica ${i + 1}`, t: String(d.titulo), b: String(d.texto), n: i + 1, brand, fala: String(d.fala || d.texto) })),
    { kind: "cta" as const, k: brand || "Fale com a gente", t: String(ai.cta || "Quer aplicar isso no seu negócio?"), b: "", brand, fala: String(ai.fala_cta || ai.cta) },
  ] };
  const reel = await prisma.igPost.create({ data: { organizationId: org, title: String(ai.tema).slice(0, 120), videoUrl: "", mediaType: "REELS", caption: String(ai.legenda), status: "rendering", by } });
  await prisma.setting.upsert({ where: { organizationId_key: { organizationId: org, key: `REEL_SCRIPT_${reel.id}` } }, create: { organizationId: org, key: `REEL_SCRIPT_${reel.id}`, value: JSON.stringify(script) }, update: { value: JSON.stringify(script) } });
  try {
    const form = new FormData();
    form.set("model", "sora-2");
    form.set("prompt", `${String(ai.cena)}. Vertical 9:16 social media reel, photorealistic, no text, no logos.`);
    form.set("seconds", "12");
    form.set("size", "720x1280");
    const job = await sora("/videos", { method: "POST", body: form });
    await prisma.igPost.update({ where: { id: reel.id }, data: { containerId: `sora:${job.id}` } });
  } catch (e) {
    // Sem acesso à IA de vídeo: o Reel sai com fundo animado (o cron monta na próxima rodada)
    await prisma.igPost.update({ where: { id: reel.id }, data: { containerId: "sora:none", error: `IA de vídeo: ${(e as Error).message.slice(0, 200)}` } });
  }
  await logActivity("especialistas", `Bia começou o Reel do dia: ${ai.tema}`);
  return { group, reel: "rendering" };
}

// Pacote pronto: publica sozinho (se ligado) ou manda no WhatsApp para o SIM
export async function finishPack(cfg: Config, group: string, note = "") {
  const org = currentOrgId();
  const posts = await prisma.igPost.findMany({ where: { organizationId: org, by: `bia:${group}`, status: "awaiting" }, orderBy: { createdAt: "asc" } });
  if (!posts.length) return;
  const reel = posts.find((p) => p.mediaType === "REELS");
  const stories = posts.filter((p) => p.mediaType === "STORY");
  const title = reel?.title || stories[0]?.title.replace(/^Story \d+\/\d+ · /, "") || "Conteúdo do dia";
  if (on(cfg.AUTOPILOT_SOCIAL_AUTO)) {
    await schedulePack(group);
    await notifyOwner(cfg, `📸 *Bia · Social Media* publicou o conteúdo de hoje: *${title}*\n${reel ? "🎬 1 Reel\n" : ""}📲 ${stories.length} Stories em sequência\n${note}`);
    return;
  }
  await prisma.approval.create({ data: { organizationId: org, type: "IG_POST", title: title.slice(0, 120), summary: (reel?.caption || "").slice(0, 2000), payload: { pack: group }, createdBy: "Social Media (piloto automático)" } });
  const lines = [
    `📸 *Bia · Social Media* – conteúdo de hoje: *${title}*`,
    reel ? `\n🎬 *Reel (vídeo):* ${abs(reel.videoUrl)}\n\n${reel.caption.slice(0, 700)}` : "",
    `\n📲 *Stories em carrossel (${stories.length} telas):*\n${stories.map((s, i) => `${i + 1}. ${abs(s.videoUrl)}`).join("\n")}`,
    note ? `\n${note}` : "",
    `\n✅ Responda *SIM* para publicar tudo no Instagram ou *NÃO* para descartar.`,
  ];
  await notifyOwner(cfg, lines.join("\n"));
}

// Aprovado: Reel agora e Stories um atrás do outro (2 min entre cada, para manter a ordem)
export async function schedulePack(group: string) {
  const org = currentOrgId();
  const posts = await prisma.igPost.findMany({ where: { organizationId: org, by: `bia:${group}`, status: "awaiting" }, orderBy: { createdAt: "asc" } });
  const now = Date.now();
  let i = 0;
  for (const p of posts) {
    const at = p.mediaType === "REELS" ? new Date(now) : new Date(now + (i++ * 2 + 1) * 60_000);
    await prisma.igPost.update({ where: { id: p.id }, data: { status: "pending", scheduledAt: at } });
  }
  return { scheduled: posts.length };
}

async function notifyOwner(cfg: Config, text: string) {
  const phones = [cfg.AUTOPILOT_PHONE, cfg.HANDOFF_ALERT_NUMBERS].join(",").split(/[,;\s]+/).map((x) => x.replace(/\D/g, "")).filter((x) => x.length >= 10);
  let sent = 0, err = "";
  for (const p of phones) await sendText(p.startsWith("55") ? p : `55${p}`, text.slice(0, 3900)).then(() => sent++).catch((e) => { err = e?.message ?? String(e); });
  if (!sent) throw new Error(`Não consegui enviar no WhatsApp: ${err || "informe o WhatsApp que recebe as aprovações"}`);
}

// Cron: baixa os Reels que a IA de vídeo terminou e fecha o pacote do dia
export async function runSocialVideos() {
  const { withSystem, withOrg } = await import("./context");
  const rows = await withSystem(() => prisma.igPost.findMany({ where: { status: "rendering", containerId: { startsWith: "sora:" } }, take: 3, select: { id: true, organizationId: true } }));
  let done = 0;
  for (const r of rows) {
    await withOrg(r.organizationId, async () => {
      const p = await prisma.igPost.findUnique({ where: { id: r.id } });
      if (!p) return;
      const group = p.by.replace(/^bia:/, "");
      const cfg = await getConfig();
      try {
        const jobId = p.containerId!.slice(5);
        let clip: Buffer | null = null;
        if (jobId !== "none") {
          const j = await sora(`/videos/${jobId}`).catch((e) => ({ status: "failed", error: { message: (e as Error).message } }));
          if (j.status !== "completed" && !(j.status === "failed" || j.error)) return; // ainda gerando
          if (j.status === "completed") clip = Buffer.from(await ((await sora(`/videos/${jobId}/content`, { raw: true })) as Response).arrayBuffer());
        }
        // Marca antes de montar (a montagem leva alguns minutos e o cron roda de novo)
        const lock = await prisma.igPost.updateMany({ where: { id: p.id, status: "rendering" }, data: { status: "composing" } });
        if (!lock.count) return;
        const sc = await prisma.setting.findUnique({ where: { organizationId_key: { organizationId: r.organizationId, key: `REEL_SCRIPT_${p.id}` } } });
        let buf: Buffer;
        const { composeReel, hasFfmpeg } = await import("./reel-compose");
        if (sc && (await hasFfmpeg())) buf = await composeReel(JSON.parse(sc.value), clip, r.organizationId === "org_matriz");
        else if (clip) buf = clip; // servidor sem a ferramenta de vídeo: manda a cena pura
        else throw new Error("o servidor ainda não tem a ferramenta de montar vídeo");
        const media = await prisma.productMedia.create({ data: { organizationId: r.organizationId, productId: `reel:${p.id}`, kind: "video", mime: "video/mp4", name: `reel-${p.id}.mp4`, size: buf.length, chunks: 0, ready: false } });
        const CH = 2 * 1024 * 1024; let idx = 0;
        for (let o = 0; o < buf.length; o += CH) await prisma.mediaChunk.create({ data: { organizationId: r.organizationId, mediaId: media.id, idx: idx++, data: buf.subarray(o, o + CH).toString("base64") } });
        await prisma.productMedia.update({ where: { id: media.id }, data: { chunks: idx, ready: true } });
        await prisma.igPost.update({ where: { id: p.id }, data: { videoUrl: `/api/public/media/${media.id}`, status: "awaiting", containerId: null } });
        await prisma.setting.delete({ where: { organizationId_key: { organizationId: r.organizationId, key: `REEL_SCRIPT_${p.id}` } } }).catch(() => {});
        await finishPack(cfg, group);
        done++;
      } catch (e) {
        await prisma.igPost.update({ where: { id: p.id }, data: { status: "error", containerId: null, error: (e as Error).message.slice(0, 400) } });
        await finishPack(cfg, group, `(O Reel em vídeo não saiu hoje: ${(e as Error).message.slice(0, 160)}. Seguem só os Stories.)`).catch(() => {});
      }
    }).catch((e) => console.error("[social-videos]", e?.message));
  }
  return { rendering: rows.length, done };
}
