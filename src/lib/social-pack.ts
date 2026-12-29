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
  type Pack = { tema: string; legenda: string; cena: string; gancho: string; dicas: { titulo: string; texto: string; fala: string; imagem: string; itens: string[] }[]; cta: string; fala_gancho: string; fala_cta: string; img_gancho: string; img_cta: string };
  // Thiago (Estrategista) revisa o roteiro antes de virar vídeo: abaixo de 7, a Bia refaz
  const { supervise } = await import("./supervisor");
  const sup = await supervise({ specialist: "socialmedia", label: "Bia (Social Media)", ask: `Reel + Stories de hoje para o Instagram.\n${business}${cfg.BIA_BRIEF ? `\nComo o dono quer: ${cfg.BIA_BRIEF}` : ""}`,
    produce: async (feedback) => JSON.stringify(await genPack(feedback)) });
  const ai = JSON.parse(sup.output) as Pack;
  async function genPack(feedback: string) { return generateJSON<Pack>({
    system: `Você é a Bia, social media sênior. Crie o conteúdo de HOJE para o Instagram sobre vendas, marketing, negócios ou estratégia real e prática para empresários (nada genérico, nada de promessa de ganho garantido). Responda em JSON:
{"tema": título curto,
 "gancho": frase curta e forte para abrir os Stories (até 9 palavras),
 "dicas": [3 itens {"titulo": até 6 palavras, "texto": explicação prática em até 22 palavras, "fala": narração dessa dica para o Reel, falada, natural, 25 a 40 palavras, com exemplo prático, "itens": 2 ou 3 tópicos curtíssimos dessa dica (até 4 palavras cada, ex.: "Responder em 5 minutos"), "imagem": o que desenhar para ilustrar ESSA dica na prática, em português (desenho simples estilo quadro branco: pessoas, celular, loja, gráfico, dinheiro etc.)}],
 "img_gancho": o que desenhar na abertura, em português (desenho simples mostrando o problema, ex.: dono de loja preocupado com o celular sem vendas),
 "img_cta": o que desenhar no final, em português (desenho simples mostrando o resultado, ex.: empresário feliz com o celular cheio de vendas),
 "fala_gancho": narração de abertura do Reel (2 frases curtas que prendem, até 25 palavras),
 "fala_cta": narração final com chamada para ação (até 22 palavras, ex.: segue o perfil e toca no link da bio),
 "cta": chamada final dos Stories (até 10 palavras, ex.: responda esta mensagem / link na bio),
 "legenda": legenda do Reel com gancho na 1ª linha (curto), 3 a 5 linhas de valor, CTA e 5 a 8 hashtags,
 "cena": descrição EM INGLÊS de um vídeo vertical cinematográfico de 12 segundos que ilustra o tema (pessoas de negócios reais, escritório moderno, celular com notificações de venda, reunião, gráficos subindo em tela), câmera em movimento suave, luz bonita, SEM texto escrito, SEM logos, SEM marcas}.
Português do Brasil (menos "cena"), sem markdown.`,
    prompt: `${business}${cfg.BIA_BRIEF ? `\n\nCOMO O DONO QUER OS CONTEÚDOS (siga à risca: público, temas, tom e o que evitar):\n${cfg.BIA_BRIEF}` : ""}\n\nNão repita estes temas recentes: ${recent.map((r) => r.title).join("; ") || "nenhum"}.${feedback ? `\n\n${feedback}` : ""}`,
    temperature: 0.9,
  }); }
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
    { kind: "hook" as const, k: "Assista até o final", t: String(ai.gancho || ai.tema), b: "", brand, fala: String(ai.fala_gancho || ai.gancho), img: String(ai.img_gancho || "") },
    ...dicas.map((d, i) => ({ kind: "tip" as const, k: `Dica ${i + 1}`, t: String(d.titulo), b: String(d.texto), n: i + 1, brand, fala: String(d.fala || d.texto), img: String(d.imagem || ""), itens: (Array.isArray(d.itens) ? d.itens : []).slice(0, 3).map(String) })),
    { kind: "cta" as const, k: brand || "Fale com a gente", t: String(ai.cta || "Quer aplicar isso no seu negócio?"), b: "", brand, fala: String(ai.fala_cta || ai.cta), img: String(ai.img_cta || "") },
  ] };
  const reel = await prisma.igPost.create({ data: { organizationId: org, title: String(ai.tema).slice(0, 120), videoUrl: "", mediaType: "REELS", caption: String(ai.legenda), status: "rendering", by } });
  await prisma.setting.upsert({ where: { organizationId_key: { organizationId: org, key: `REEL_SCRIPT_${reel.id}` } }, create: { organizationId: org, key: `REEL_SCRIPT_${reel.id}`, value: JSON.stringify(script) }, update: { value: JSON.stringify(script) } });
  await prisma.igPost.update({ where: { id: reel.id }, data: { containerId: "sora:none" } }); // montado pelo cron (quadro branco)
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
    `\nResponda com uma palavra:\n🎬 *REELS* – publica só o Reel\n📲 *STORIES* – publica só os Stories\n✅ *TUDO* – publica o Reel e os Stories\n❌ *NÃO* – descarta`,
  ];
  await notifyOwner(cfg, lines.join("\n"));
}

// Aprovado: Reel agora e Stories um atrás do outro (2 min entre cada, para manter a ordem)
// only: "REELS" = só o Reel, "STORY" = só os Stories (o que não foi escolhido é descartado)
export async function schedulePack(group: string, only?: "REELS" | "STORY") {
  const org = currentOrgId();
  if (only) await prisma.igPost.updateMany({ where: { organizationId: org, by: `bia:${group}`, status: "awaiting", mediaType: { not: only } }, data: { status: "canceled" } });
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
  // Montagem interrompida (ex.: o servidor reiniciou no meio): volta para a fila depois de 20 min
  await withSystem(() => prisma.igPost.updateMany({ where: { status: "composing", createdAt: { lt: new Date(Date.now() - 20 * 60_000) } }, data: { status: "rendering", containerId: "sora:none" } }));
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
        let clip: Buffer | null = null; // (cena de vídeo antiga, se houver)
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
        if (sc && (await hasFfmpeg())) {
          // Estilo quadro branco: desenho de cada parte feito pela IA de imagens, mão desenhando, logo da empresa no topo
          const script = JSON.parse(sc.value);
          const { generateImage } = await import("./ai");
          const sharp = (await import("sharp")).default;
          const wb = (what: string) => `Ilustração estilo whiteboard animation (vídeo de quadro branco desenhado à mão com marcador), traço preto firme com detalhes coloridos na cor ${cfg.BIA_COLOR || "#1565c0"} e um pouco de cinza, fundo 100% branco, desenho simples, limpo e centralizado, SEM nenhum texto, letra, número ou logotipo. Desenhe: ${what}`;
          const imgs: (Buffer | null)[] = [];
          for (const sg of script.segs) imgs.push(sg.img ? await generateImage(wb(sg.img)).then((g) => Buffer.from(g.base64, "base64")).catch(() => null) : null);
          const hand = await whiteboardHand(r.organizationId).catch(() => null);
          let logo: Buffer | null = null;
          if (r.organizationId === "org_matriz") logo = await (await import("node:fs/promises")).readFile(`${process.cwd()}/public/brand/scala-logo.png`).catch(() => null);
          else {
            const o = await prisma.organization.findUnique({ where: { id: r.organizationId }, select: { logo: true } });
            const m = o?.logo?.match(/^data:image\/[a-z+.-]+;base64,(.+)$/);
            if (m) logo = await sharp(Buffer.from(m[1], "base64")).png().toBuffer().catch(() => null);
          }
          buf = await composeReel(script, imgs, { logo, brand: cfg.BUSINESS_NAME || "", hand, color: /^#[0-9a-f]{6}$/i.test(cfg.BIA_COLOR || "") ? cfg.BIA_COLOR : undefined });
        }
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

// Mão segurando o marcador (para o efeito de desenho): gerada 1 vez pela IA de imagens e guardada no painel
async function whiteboardHand(org: string): Promise<Buffer | null> {
  const key = "asset:whiteboard-hand";
  const saved = await prisma.storedImage.findFirst({ where: { prompt: key }, select: { data: true } });
  if (saved) return Buffer.from(saved.data, "base64");
  const { generateImage } = await import("./ai");
  const g = await generateImage("Foto realista de uma mão humana segurando um marcador de quadro branco azul, ponta do marcador apontando para cima e para a esquerda, como se estivesse desenhando, mão vindo do canto inferior direito, isolada sobre fundo branco puro, sem sombra, sem texto.");
  const sharp = (await import("sharp")).default;
  const { data, info } = await sharp(Buffer.from(g.base64, "base64")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) { const m = Math.min(data[i], data[i + 1], data[i + 2]); if (m > 235) data[i + 3] = 0; else if (m > 215) data[i + 3] = Math.round(((235 - m) / 20) * 255); }
  const png = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).trim().png().toBuffer();
  await prisma.storedImage.create({ data: { organizationId: org, data: png.toString("base64"), mimeType: "image/png", prompt: key } });
  return png;
}
