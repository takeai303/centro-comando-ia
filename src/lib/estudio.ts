// Estúdio de Vídeo: (1) vídeo animado criado do zero a partir do produto; (2) editor do vídeo que o cliente gravou.
// Os vídeos são montados no servidor, em segundo plano; o painel acompanha o andamento.
import { prisma } from "./db";
import { currentOrgId, withOrg } from "./context";
import { getConfig } from "./settings";

export type Job = { id: string; kind: "motion" | "editor"; title: string; status: "rodando" | "pronto" | "erro"; doing?: string; url?: string; mediaId?: string; error?: string; info?: string; at: string };
const KEY = "ESTUDIO_JOBS";

async function readJobs(): Promise<Job[]> {
  const s = await prisma.setting.findUnique({ where: { organizationId_key: { organizationId: currentOrgId(), key: KEY } } });
  try { return JSON.parse(s?.value || "[]"); } catch { return []; }
}
async function writeJobs(jobs: Job[]) {
  const org = currentOrgId(); const value = JSON.stringify(jobs.slice(0, 20));
  await prisma.setting.upsert({ where: { organizationId_key: { organizationId: org, key: KEY } }, create: { organizationId: org, key: KEY, value }, update: { value } });
}
async function patch(id: string, p: Partial<Job>) {
  const jobs = await readJobs(); const i = jobs.findIndex((j) => j.id === id);
  if (i >= 0) { jobs[i] = { ...jobs[i], ...p }; await writeJobs(jobs); }
}
export async function listJobs() {
  const jobs = await readJobs();
  // Servidor reiniciou no meio: marca como erro para o cliente tentar de novo
  const stale = jobs.filter((j) => j.status === "rodando" && Date.now() - new Date(j.at).getTime() > 25 * 60_000);
  if (stale.length) { for (const j of stale) { j.status = "erro"; j.error = "O servidor reiniciou no meio. Tente de novo."; } await writeJobs(jobs); }
  return jobs;
}

async function saveVideo(buf: Buffer, name: string) {
  const org = currentOrgId();
  const media = await prisma.productMedia.create({ data: { organizationId: org, productId: "estudio:out", kind: "video", mime: "video/mp4", name, size: buf.length, chunks: 0, ready: false } });
  const CH = 2 * 1024 * 1024; let idx = 0;
  for (let o = 0; o < buf.length; o += CH) await prisma.mediaChunk.create({ data: { organizationId: org, mediaId: media.id, idx: idx++, data: buf.subarray(o, o + CH).toString("base64") } });
  await prisma.productMedia.update({ where: { id: media.id }, data: { chunks: idx, ready: true } });
  return media.id;
}

async function start(kind: Job["kind"], title: string, work: (doing: (t: string) => Promise<void>) => Promise<{ buf: Buffer; info?: string }>) {
  const { assertCredits } = await import("./credits");
  await assertCredits("video");
  const running = (await readJobs()).filter((j) => j.status === "rodando").length;
  if (running >= 2) throw new Error("Já tem 2 vídeos sendo montados. Espere um terminar.");
  const id = Math.random().toString(36).slice(2, 10);
  const job: Job = { id, kind, title: title.slice(0, 80), status: "rodando", doing: "Começando...", at: new Date().toISOString() };
  await writeJobs([job, ...(await readJobs())]);
  const org = currentOrgId();
  // roda em segundo plano (o servidor do Railway fica ligado)
  void withOrg(org, async () => {
    try {
      const out = await work((t) => patch(id, { doing: t }));
      const mid = await saveVideo(out.buf, `${kind}-${id}.mp4`);
      const { chargeCredits } = await import("./credits");
      await chargeCredits("video", title).catch(() => {});
      await patch(id, { status: "pronto", doing: undefined, mediaId: mid, url: `/api/public/media/${mid}`, info: out.info });
    } catch (e) {
      console.error("[estudio]", (e as Error).message);
      const raw = (e as Error).message;
      const msg = raw === "fetch failed" ? "Não consegui falar com a IA agora (falha de conexão). Tente de novo em instantes."
        : /OpenAI.*(429|quota|credits)/i.test(raw) && !/Gemini|Google/i.test(raw) ? "A conta do ChatGPT (OpenAI) está sem saldo e não há outra IA com chave para usar no lugar. Coloque saldo na OpenAI ou cadastre a chave do Gemini em Configurações."
        : raw;
      await patch(id, { status: "erro", doing: undefined, error: msg.slice(0, 300) });
    }
  });
  return job;
}

// (1) Vídeo animado: roteiro → fotos → narração → cenas animadas com legenda
export async function startMotion(p: { produto: string; descricao: string; publico?: string; estilo?: string; cerebro?: string }) {
  if (!p.produto?.trim() || (p.descricao ?? "").trim().length < 10) throw new Error("Conte o nome do produto e o que ele entrega.");
  return start("motion", p.produto.trim(), async (doing) => {
    const { brainJSON, generateImage, claudeIllustration, fallbackBackground } = await import("./ai");
    const brain: import("./ai").Brain = "claude"; // sempre o Claude (se estiver sem chave/saldo, usa outra IA para não parar)
    const cfg = await getConfig();
    await doing("Bia e Lucas estão escrevendo o roteiro...");
    const { data: sc } = await brainJSON<{ cenas: { fala: string; titulo: string; destaque: string; imagem: string }[] }>(brain, {
      system: `Você é a Bia (diretora de arte) com o Lucas (copywriter). Escreva o roteiro de um anúncio em VÍDEO de 20 a 35 segundos para Reels/Stories. 5 ou 6 cenas: 1ª = gancho que para o scroll (dor ou curiosidade), problema, solução (o produto), benefício/prova e a última = chamada para ação. Cada cena: "fala" (o narrador fala, 8 a 18 palavras, natural), "titulo" (texto grande na tela, 2 a 6 palavras), "destaque" (1 ou 2 palavras do título para pintar de amarelo), "imagem" (descrição visual da cena para o ilustrador: quem aparece, fazendo o quê, onde, objetos e clima; sem texto). Não invente preço, números ou depoimentos que não foram informados. JSON {"cenas":[...]}. Português do Brasil, dentro das regras da Meta.`,
      prompt: `PRODUTO: ${p.produto}\nO QUE ENTREGA: ${p.descricao}\nPÚBLICO: ${p.publico || "-"}\nESTILO PEDIDO: ${p.estilo || "-"}`,
    });
    const cenas = (sc.cenas ?? []).filter((c) => c.fala && c.titulo).slice(0, 6);
    if (cenas.length < 3) throw new Error("A IA não conseguiu escrever o roteiro. Tente de novo com mais detalhes do produto.");
    const photos: Buffer[] = [];
    for (const [i, c] of cenas.slice(0, 3).entries()) {
      await doing(`O Claude está desenhando a cena ${i + 1} de 3...`);
      // 1º o Claude desenha; se não der, tenta foto de IA; se nada der, fundo de reserva (o vídeo sai mesmo assim)
      let img: Buffer | null = await claudeIllustration(String(c.imagem || c.titulo)).catch((e) => { console.warn("[estudio] desenho:", e.message); return null; });
      if (!img) img = await generateImage(`Fotografia publicitária realista vertical 9:16, sem texto. ${c.imagem}`).then((g) => Buffer.from(g.base64, "base64")).catch(() => null);
      photos.push(img ?? await fallbackBackground(i));
    }
    await doing("Gravando a narração e animando as cenas...");
    const { renderMotion } = await import("./motion");
    const { generateSpeech } = await import("./elevenlabs");
    const org = currentOrgId();
    const buf = await renderMotion(cenas.map((c, i) => ({ fala: String(c.fala), titulo: String(c.titulo), destaque: c.destaque, img: photos[i % photos.length] })), { tts: (t) => generateSpeech(t, org), marca: cfg.BUSINESS_NAME || undefined });
    return { buf, info: cenas.map((c, i) => `${i + 1}. ${c.fala}`).join("\n") };
  });
}

// (2) Edu · Editor de Vídeo com IA: o vídeo que o cliente gravou → cortes, legenda palavra por palavra, zooms, cartões e moldura
export async function startEdit(p: { mediaId: string; cortar?: boolean; marca?: boolean; cerebro?: string; pedido?: string }) {
  const src = await prisma.productMedia.findFirst({ where: { id: p.mediaId, productId: "estudio:src" } });
  if (!src || !src.ready) throw new Error("Envie o vídeo primeiro.");
  const brain: import("./ai").Brain = "claude"; // sempre o Claude (se estiver sem chave/saldo, usa outra IA para não parar)
  return start("editor", src.name || "Meu vídeo", async (doing) => {
    const chunks = await prisma.mediaChunk.findMany({ where: { mediaId: src.id }, orderBy: { idx: "asc" }, select: { data: true } });
    const input = Buffer.concat(chunks.map((c) => Buffer.from(c.data, "base64")));
    // o vídeo original sai do banco logo depois de lido (dá certo ou não)
    await prisma.mediaChunk.deleteMany({ where: { mediaId: src.id } }).catch(() => {});
    await prisma.productMedia.delete({ where: { id: src.id } }).catch(() => {});
    const cfg = await getConfig();
    const { editVideoAI, EDU_SYSTEM } = await import("./video-ai");
    const { transcribeWords, brainJSON } = await import("./ai");
    let used = "";
    const r = await editVideoAI(input, {
      doing, cutSilence: p.cortar !== false, marca: p.marca === false ? undefined : cfg.BUSINESS_NAME || undefined,
      transcribe: (audio, dur) => transcribeWords(audio, dur),
      plan: async (transcript, dur) => {
        const out = await brainJSON<import("./video-ai").EditPlan>(brain, { system: EDU_SYSTEM, prompt: `DURAÇÃO DO VÍDEO: ${dur.toFixed(1)} segundos.${p.pedido?.trim() ? `\nPEDIDO DO CLIENTE PARA A EDIÇÃO: ${p.pedido.trim().slice(0, 500)}` : ""}\n\nTRANSCRIÇÃO:\n${transcript.slice(0, 20000)}` });
        used = out.used; return out.data;
      },
    });
    const cut = r.before - r.after;
    return { buf: r.video, info: `Edu editou${used ? ` com o ${used}` : ""}: ${cut > 0.5 ? `cortou ${cut.toFixed(0)}s de pausas (de ${r.before.toFixed(0)}s para ${r.after.toFixed(0)}s), ` : ""}${r.zooms} zooms e ${r.cards} cartões.${r.resumo ? ` ${r.resumo}` : ""}\n\nLegenda: ${r.text.slice(0, 600)}` };
  });
}

export async function deleteJob(id: string) {
  const jobs = await readJobs(); const j = jobs.find((x) => x.id === id);
  if (j?.mediaId) { await prisma.mediaChunk.deleteMany({ where: { mediaId: j.mediaId } }); await prisma.productMedia.deleteMany({ where: { id: j.mediaId } }); }
  await writeJobs(jobs.filter((x) => x.id !== id));
}

export async function sendJobWhatsapp(id: string) {
  const j = (await readJobs()).find((x) => x.id === id);
  if (!j?.mediaId) throw new Error("Vídeo não encontrado.");
  const cfg = await getConfig();
  const phones = String(cfg.AUTOPILOT_PHONE || "").split(/[,;\s]+/).map((x) => x.replace(/\D/g, "")).filter((x) => x.length >= 10);
  if (!phones.length) throw new Error("Cadastre o seu WhatsApp na Ficha do Negócio (Missão do Time).");
  const m = await prisma.productMedia.findFirst({ where: { id: j.mediaId } });
  if (!m || m.size > 15 * 1024 * 1024) throw new Error("Vídeo grande demais para o WhatsApp (até 15 MB). Baixe pelo painel.");
  const { mediaBase64 } = await import("./product-media");
  const { sendMedia } = await import("./whatsapp");
  const b64 = await mediaBase64(m.id);
  for (const p of phones) await sendMedia(p, { mediatype: "video", mimetype: "video/mp4", base64: b64, fileName: "video.mp4", caption: `🎬 ${j.title}` });
  return { ok: true };
}
