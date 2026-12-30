// Edu · Editor de Vídeo com IA: o cliente sobe o vídeo que gravou e o "cérebro" escolhido (Claude, ChatGPT ou Gemini)
// assiste à fala e decide a edição: legenda palavra por palavra com a palavra da vez colorida, zoom nas frases fortes,
// cartões com números e frases de impacto, o vídeo encolhendo numa moldura com o cartão em cima, e o "whoosh" dos efeitos.
// Tudo montado no servidor com ffmpeg + sharp, sem programa de edição.
import { spawn } from "node:child_process";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setupFonts } from "./ad-creative";
setupFonts();

const FF = process.env.FFMPEG_PATH || "ffmpeg";
const FP = process.env.FFPROBE_PATH || "ffprobe";
function run(bin: string, args: string[]) {
  return new Promise<string>((resolve, reject) => {
    const p = spawn(bin, args); let out = "", err = "";
    p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
    p.on("error", (e) => reject(new Error(`${bin} não está instalado no servidor (${e.message})`)));
    p.on("close", (c) => (c === 0 ? resolve(out + err) : reject(new Error(`${bin} falhou: ${err.slice(-600)}`))));
  });
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const clean = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export type Word = { w: string; start: number; end: number };
export type EditPlan = { destaques?: number[]; zooms?: { de: number; ate: number }[]; cartoes?: { de: number; ate: number; topo?: string; grande: string; moldura?: boolean }[]; resumo?: string };
type Opts = {
  transcribe: (audio: Buffer, dur: number) => Promise<Word[]>;
  plan: (transcript: string, dur: number) => Promise<EditPlan>;
  cutSilence?: boolean; marca?: string; accent?: string;
  doing?: (t: string) => Promise<void>;
};

async function pngBlank(W: number, H: number) {
  const sharp = (await import("sharp")).default;
  return sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
}

// Legenda de 1 a 3 palavras, a palavra falada no momento fica colorida
async function captionFrame(W: number, H: number, words: string[], active: number, hot: boolean[], accent: string, y: number) {
  const sharp = (await import("sharp")).default;
  let fs = Math.round(W * (W < H ? 0.078 : 0.05));
  const len = words.join(" ").length;
  while (len * fs * 0.55 > W * 0.9 && fs > 28) fs -= 4;
  const spans = words.map((w, i) => `<tspan fill="${i === active || hot[i] ? accent : "#ffffff"}"${i === active ? ` font-size="${Math.round(fs * 1.08)}"` : ""}>${esc(w)}</tspan>`).join(" ");
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs><filter id="s" x="-20%" y="-50%" width="140%" height="200%"><feDropShadow dx="0" dy="${Math.round(fs / 14)}" stdDeviation="${Math.round(fs / 10)}" flood-color="#000" flood-opacity="0.85"/></filter></defs>
<text xml:space="preserve" x="${W / 2}" y="${Math.round(y)}" text-anchor="middle" font-family="Poppins, DejaVu Sans, sans-serif" font-weight="800" font-size="${fs}" letter-spacing="-1" stroke="#000" stroke-width="${Math.max(4, Math.round(fs / 9))}" stroke-linejoin="round" paint-order="stroke" filter="url(#s)">${spans}</text></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

// Cartão de vidro escuro com borda colorida, em cima: texto pequeno + texto GRANDE (ex.: "custariam" / "+ R$ 10 MIL")
async function cardFrame(W: number, H: number, topo: string, grande: string, accent: string, scale: number) {
  const sharp = (await import("sharp")).default;
  const cw = Math.round(W * 0.84 * scale);
  let big = Math.round(W * (W < H ? 0.1 : 0.06) * scale);
  while (grande.length * big * 0.5 > cw * 0.86 && big > 24) big -= 3;
  const small = Math.round(big * 0.38);
  const ch = Math.round((topo ? small * 1.6 : 0) + big * 1.35 + 50 * scale);
  const x = Math.round((W - cw) / 2), y = Math.round(H * (W < H ? 0.1 : 0.06) + (1 - scale) * 40);
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a1a12" stop-opacity="0.92"/><stop offset="1" stop-color="#120d0b" stop-opacity="0.92"/></linearGradient>
<filter id="gl" x="-20%" y="-40%" width="140%" height="180%"><feDropShadow dx="0" dy="0" stdDeviation="${Math.round(14 * scale)}" flood-color="${accent}" flood-opacity="0.55"/></filter></defs>
<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="${Math.round(28 * scale)}" fill="url(#g)" stroke="${accent}" stroke-width="${Math.max(2, Math.round(3 * scale))}" filter="url(#gl)"/>
${topo ? `<circle cx="${x + 34 * scale}" cy="${y + 26 * scale + small * 0.6}" r="${Math.round(6 * scale)}" fill="${accent}"/><text xml:space="preserve" x="${x + 52 * scale}" y="${y + 26 * scale + small}" font-family="Poppins, DejaVu Sans, sans-serif" font-weight="600" font-size="${small}" fill="#e8dcd4">${esc(topo)}</text>` : ""}
<text xml:space="preserve" x="${W / 2}" y="${y + (topo ? small * 1.6 : 0) + 22 * scale + big}" text-anchor="middle" font-family="Anton, Poppins, DejaVu Sans, sans-serif" font-size="${big}" fill="#ffffff">${esc(grande.toUpperCase())}</text></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

// Divide a fala em grupos de até 3 palavras (quebra na pontuação e nas pausas)
function groupWords(words: Word[]) {
  const groups: number[][] = []; let cur: number[] = [];
  words.forEach((w, i) => {
    const prev = words[i - 1];
    if (cur.length && (cur.length >= 3 || (prev && w.start - prev.end > 0.4) || /[.,!?;:]$/.test(prev?.w ?? ""))) { groups.push(cur); cur = []; }
    cur.push(i);
  });
  if (cur.length) groups.push(cur);
  return groups;
}

export async function editVideoAI(input: Buffer, o: Opts) {
  const accent = /^#[0-9a-f]{6}$/i.test(o.accent ?? "") ? o.accent! : "#ff8a3d";
  const doing = o.doing ?? (async () => {});
  const dir = await mkdtemp(path.join(tmpdir(), "edu-"));
  try {
    const src = path.join(dir, "in.mp4"); await writeFile(src, input);
    const info = await run(FP, ["-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration", "-of", "json", src]);
    const j = JSON.parse(info) as { streams?: { codec_type: string; width?: number; height?: number }[]; format?: { duration?: string } };
    const total = Number(j.format?.duration) || 0;
    const vs = j.streams?.find((s) => s.codec_type === "video");
    const hasAudio = Boolean(j.streams?.find((s) => s.codec_type === "audio"));
    if (!vs || !total) throw new Error("Não consegui ler esse vídeo. Envie em MP4 ou MOV.");
    if (total > 180) throw new Error("O vídeo pode ter no máximo 3 minutos.");
    const vertical = (vs.height ?? 0) >= (vs.width ?? 0);
    const W = vertical ? 1080 : 1920, H = vertical ? 1920 : 1080;

    // 1) corta as pausas e deixa no tamanho certo (Reels 1080x1920 ou 1920x1080)
    await doing(o.cutSilence === false ? "Edu está preparando o vídeo..." : "Edu está cortando as pausas e os silêncios...");
    let sel = "";
    if (o.cutSilence !== false && hasAudio) {
      const log = await run(FF, ["-hide_banner", "-i", src, "-af", "silencedetect=noise=-32dB:d=0.6", "-f", "null", "-"]);
      const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
      const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
      const keep: [number, number][] = []; let pos = 0;
      starts.forEach((s, i) => { const e = ends[i] ?? total; if (s - pos > 0.15) keep.push([Math.max(0, pos - 0.08), s + 0.12]); pos = e; });
      if (total - pos > 0.15) keep.push([Math.max(0, pos - 0.08), total]);
      if (keep.length > 1 && keep.length < 150) sel = keep.map(([a, b]) => `between(t,${a.toFixed(2)},${b.toFixed(2)})`).join("+");
    }
    const base = path.join(dir, "base.mp4");
    const fit = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=30`;
    await run(FF, ["-y", "-v", "error", "-i", src,
      "-vf", sel ? `select='${sel}',setpts=N/FRAME_RATE/TB,${fit}` : fit,
      ...(hasAudio ? ["-af", sel ? `aselect='${sel}',asetpts=N/SR/TB` : "anull", "-c:a", "aac", "-b:a", "160k", "-ar", "44100"] : ["-an"]),
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", base]);
    const dur = Number((await run(FP, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", base])).trim().split("\n")[0]) || total;

    // 2) transcreve palavra por palavra
    await doing("Edu está ouvindo a sua fala (palavra por palavra)...");
    let words: Word[] = [];
    if (hasAudio) {
      const mp3 = path.join(dir, "a.mp3");
      await run(FF, ["-y", "-v", "error", "-i", base, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "64k", mp3]);
      words = (await o.transcribe(await readFile(mp3), dur)).filter((w) => w.end > w.start - 0.01 && w.start < dur);
    }

    // 3) o cérebro (Claude, ChatGPT ou Gemini) decide a edição
    await doing("Edu está decidindo a edição: zooms, cartões e destaques...");
    const transcript = words.map((w, i) => `[${i}|${w.start.toFixed(1)}s] ${w.w}`).join(" ");
    const plan: EditPlan = words.length ? await o.plan(transcript, dur).catch(() => ({})) : {};
    const inRange = (a: number, b: number) => Number.isFinite(a) && Number.isFinite(b) && b > a && a >= 0 && a < dur;
    const cards = (plan.cartoes ?? []).filter((c) => c.grande && inRange(+c.de, +c.ate)).map((c) => ({ ...c, de: +c.de, ate: Math.min(+c.ate, dur, +c.de + 5) }))
      .sort((a, b) => a.de - b.de).filter((c, i, arr) => i === 0 || c.de >= arr[i - 1].ate + 0.3).slice(0, 8);
    const pip = cards.filter((c) => c.moldura);
    const overlapsPip = (a: number, b: number) => pip.some((c) => a < c.ate && b > c.de);
    const zooms = (plan.zooms ?? []).filter((z) => inRange(+z.de, +z.ate) && !overlapsPip(+z.de, +z.ate)).map((z) => ({ de: +z.de, ate: Math.min(+z.ate, +z.de + 4) })).slice(0, 12);
    const hot = new Set((plan.destaques ?? []).map(Number).filter((n) => Number.isInteger(n)));

    // 4) desenha as legendas e os cartões (uma faixa de imagens transparentes com o tempo de cada uma)
    await doing("Edu está escrevendo a legenda e montando os cartões...");
    const blank = path.join(dir, "blank.png"); await writeFile(blank, await pngBlank(W, H));
    const capList: [string, number][] = []; let t = 0; let n = 0;
    const capY = (time: number) => (overlapsPip(time, time + 0.01) ? H * 0.9 : H * (vertical ? 0.7 : 0.86));
    const groups = groupWords(words);
    for (const [gi, g] of groups.entries()) {
      const gStart = words[g[0]].start;
      const nextStart = groups[gi + 1] ? words[groups[gi + 1][0]].start : dur;
      const gEnd = Math.min(words[g[g.length - 1]].end + 0.25, nextStart);
      if (gStart > t + 0.01) { capList.push([blank, gStart - t]); t = gStart; }
      const texts = g.map((k) => words[k].w);
      const hots = g.map((k) => hot.has(k));
      for (const [ai, k] of g.entries()) {
        const until = ai < g.length - 1 ? Math.max(words[g[ai + 1]].start, t + 0.04) : Math.max(gEnd, t + 0.04);
        const f = path.join(dir, `c${n++}.png`);
        await writeFile(f, await captionFrame(W, H, texts, ai, hots, accent, capY(words[k].start)));
        capList.push([f, until - t]); t = until;
      }
    }
    if (t < dur) capList.push([blank, dur - t + 0.5]);
    const cardList: [string, number][] = []; let tc = 0;
    for (const c of cards) {
      if (c.de > tc) { cardList.push([blank, c.de - tc]); tc = c.de; }
      const steps = [0.7, 0.9, 1.04, 1];
      for (const [si, sc] of steps.entries()) {
        const f = path.join(dir, `k${n++}.png`);
        await writeFile(f, await cardFrame(W, H, String(c.topo ?? "").slice(0, 40), String(c.grande).slice(0, 28), accent, sc));
        const d = si < steps.length - 1 ? 0.05 : Math.max(0.2, c.ate - tc);
        cardList.push([f, d]); tc += d;
      }
    }
    if (tc < dur) cardList.push([blank, dur - tc + 0.5]);
    const writeList = async (name: string, list: [string, number][]) => {
      const f = path.join(dir, name);
      await writeFile(f, "ffconcat version 1.0\n" + list.map(([p, d]) => `file '${p}'\nduration ${Math.max(0.034, d).toFixed(3)}`).join("\n") + `\nfile '${list[list.length - 1][0]}'\n`);
      return f;
    };
    const capsTxt = await writeList("caps.txt", capList);
    const cardsTxt = await writeList("cards.txt", cardList);

    // marca no canto
    let tag = "";
    if (o.marca) {
      const sharp = (await import("sharp")).default; const fsz = Math.round(W * 0.032);
      tag = path.join(dir, "tag.png");
      await sharp(Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><text x="${W - 40}" y="${Math.round(H * 0.045)}" text-anchor="end" font-family="Poppins, DejaVu Sans, sans-serif" font-weight="700" font-size="${fsz}" fill="#fff" fill-opacity="0.9" stroke="#000" stroke-width="3" paint-order="stroke">${esc(o.marca)}</text></svg>`)).png().toFile(tag);
    }
    // "whoosh" quando entra cada cartão (feito aqui mesmo, sem baixar nada)
    let whoosh = "";
    if (hasAudio && cards.length) {
      whoosh = path.join(dir, "whoosh.wav");
      await run(FF, ["-y", "-v", "error", "-f", "lavfi", "-i", "anoisesrc=d=0.45:c=pink:a=0.6", "-af", "bandpass=f=1800:width_type=h:w=2400,volume='0.15+1.6*sin(PI*t/0.45)':eval=frame,afade=in:d=0.12,afade=out:st=0.2:d=0.25", "-ar", "44100", "-ac", "2", whoosh]);
    }

    // 5) monta tudo numa passada só
    await doing("Edu está renderizando o vídeo final...");
    const inputs = ["-i", base, "-f", "concat", "-safe", "0", "-i", capsTxt, "-f", "concat", "-safe", "0", "-i", cardsTxt];
    let idx = 3; const tagIdx = tag ? idx++ : -1; if (tag) inputs.push("-loop", "1", "-t", (dur + 0.5).toFixed(2), "-i", tag);
    const whIdx = whoosh ? idx++ : -1; if (whoosh) inputs.push("-i", whoosh);
    const fc: string[] = [];
    const Z = zooms.length ? `(1+0.14*min(1,${zooms.map((z) => `between(t,${z.de.toFixed(2)},${z.ate.toFixed(2)})`).join("+")}))` : "1";
    fc.push(zooms.length ? `[0:v]scale=w='trunc(${W}*${Z}/2)*2':h='trunc(${H}*${Z}/2)*2':eval=frame,crop=${W}:${H}:(in_w-${W})/2:(in_h-${H})/2,setsar=1[vz]` : `[0:v]null[vz]`);
    let last = "vz";
    if (pip.length) {
      const en = pip.map((c) => `between(t,${c.de.toFixed(2)},${c.ate.toFixed(2)})`).join("+");
      const sw = Math.round(W * 0.74 / 2) * 2;
      fc.push(`[vz]split=2[va][vb]`, `[vb]scale=${sw}:-2,pad=iw+12:ih+12:6:6:color=${accent.replace("#", "0x")}[vs]`, `color=c=0x15100e:s=${W}x${H}:r=30[bg]`, `[bg][vs]overlay=x=(W-w)/2:y=H*${vertical ? 0.3 : 0.22}:shortest=1[vp]`, `[va][vp]overlay=0:0:enable='${en}'[vm]`);
      last = "vm";
    }
    fc.push(`[${last}][2:v]overlay=0:0:eof_action=pass[v2]`, `[v2][1:v]overlay=0:0:eof_action=pass[v3]`);
    last = "v3";
    if (tag) { fc.push(`[${last}][${tagIdx}:v]overlay=0:0:shortest=1[v4]`); last = "v4"; }
    fc.push(`[${last}]format=yuv420p[vo]`);
    let amap: string[] = [];
    if (hasAudio) {
      if (whoosh) {
        fc.push(`[${whIdx}:a]asplit=${cards.length}${cards.map((_, i) => `[w${i}]`).join("")}`);
        cards.forEach((c, i) => fc.push(`[w${i}]adelay=${Math.max(0, Math.round((c.de - 0.15) * 1000))}:all=1[d${i}]`));
        fc.push(`[0:a]${cards.map((_, i) => `[d${i}]`).join("")}amix=inputs=${cards.length + 1}:duration=first:dropout_transition=0:normalize=0[ao]`);
        amap = ["-map", "[ao]"];
      } else amap = ["-map", "0:a"];
    }
    const out = path.join(dir, "out.mp4");
    await run(FF, ["-y", "-v", "error", ...inputs, "-filter_complex", fc.join(";"), "-map", "[vo]", ...amap, "-t", dur.toFixed(2), "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-r", "30", ...(hasAudio ? ["-c:a", "aac", "-b:a", "160k"] : []), "-movflags", "+faststart", out]);
    return { video: await readFile(out), before: total, after: dur, text: words.map((w) => w.w).join(" "), cards: cards.length, zooms: zooms.length, resumo: plan.resumo ?? "" };
  } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

export const EDU_SYSTEM = `Você é o Edu, editor de vídeo de Reels e anúncios de alta retenção (estilo dos criadores que mais viralizam no Brasil).
Você recebe a transcrição de um vídeo com o índice e o segundo de cada palavra: [índice|segundo] palavra.
Decida a edição para prender a atenção do começo ao fim, sem exagero:
- "destaques": índices das palavras mais fortes (números, dinheiro, tempo, resultado, a palavra-chave da promessa). Uma a cada 6 a 12 palavras.
- "zooms": momentos de zoom rápido (punch-in) nas frases de impacto: {"de": segundo, "ate": segundo}, cada um de 0,8 a 3 segundos, 1 a cada 6 a 10 segundos de vídeo. O primeiro logo no gancho (primeiros 2 segundos).
- "cartoes": cartões na tela que reforçam o que a pessoa fala: {"de","ate","topo","grande","moldura"}. "topo" = texto pequeno (até 4 palavras, ex.: "custariam", "ficou pronto em"), "grande" = o que importa em poucas palavras (até 3 palavras ou um número, ex.: "+ R$ 10 MIL", "MINUTOS", "MAIS BARATO"). Use SÓ o que a pessoa fala, nunca invente números. "moldura": true quando for um momento de explicação (o vídeo encolhe numa moldura e o cartão fica em cima), no máximo 2 com moldura. De 2 a 6 cartões, durando de 1,5 a 4 segundos, sem sobrepor.
- "resumo": em 1 frase, o que você fez na edição.
JSON {"destaques":[...],"zooms":[...],"cartoes":[...],"resumo":"..."}.`;
