// Motion e Editor de vídeo do time (rodam no servidor, sem instalar nada no computador do cliente):
// - Motion: roteiro → cenas animadas (foto com zoom, título que entra animado, legenda que acompanha a fala) + narração com IA.
// - Editor: o cliente sobe o vídeo que gravou → corta as pausas, põe legenda automática e o selo da marca.
// O texto é desenhado com as fontes do projeto (assets/fonts), então sai igual em qualquer servidor.
import { spawn } from "node:child_process";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setupFonts } from "./ad-creative";
setupFonts(); // fontes do projeto (Poppins e Anton)

const FF = process.env.FFMPEG_PATH || "ffmpeg";
const FP = process.env.FFPROBE_PATH || "ffprobe";
function run(bin: string, args: string[]) {
  return new Promise<string>((resolve, reject) => {
    const p = spawn(bin, args); let out = "", err = "";
    p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
    p.on("error", (e) => reject(new Error(`${bin} não está instalado no servidor (${e.message})`)));
    p.on("close", (c) => (c === 0 ? resolve(out + err) : reject(new Error(`${bin} falhou: ${err.slice(-500)}`))));
  });
}
const probeDur = async (f: string) => Number((await run(FP, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f])).trim().split("\n")[0]) || 0;
export async function probeAudio(buf: Buffer) {
  const dir = await mkdtemp(path.join(tmpdir(), "probe-"));
  try { const f = path.join(dir, "a.mp3"); await writeFile(f, buf); return await probeDur(f); } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const W = 1080, H = 1920;

function wrap(text: string, size: number, maxW: number, factor: number) {
  const words = text.trim().split(/\s+/); const lines: string[] = []; let cur = "";
  for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (t.length * size * factor > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}

// Título grande (com palavras em destaque) em PNG transparente
async function titlePng(text: string, hl: string[], accent: string, width = W) {
  const sharp = (await import("sharp")).default;
  let fs = 110; let lines = wrap(text.toUpperCase(), fs, width - 140, 0.47);
  while (lines.length > 4 && fs > 64) { fs -= 8; lines = wrap(text.toUpperCase(), fs, width - 140, 0.47); }
  const h = Math.round(lines.length * fs * 1.05 + 60);
  const hs = hl.map((x) => x.toUpperCase());
  const svg = `<svg width="${width}" height="${h}" xmlns="http://www.w3.org/2000/svg"><defs><filter id="s"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000" flood-opacity="0.7"/></filter></defs>
<g filter="url(#s)" font-family="Anton, Poppins, DejaVu Sans, sans-serif" font-size="${fs}" text-anchor="middle">${lines.map((l, i) => `<text xml:space="preserve" x="${width / 2}" y="${Math.round(30 + fs + i * fs * 1.05)}">${l.split(" ").map((w) => `<tspan fill="${hs.includes(w.replace(/[^\p{L}\p{N}]/gu, "")) ? accent : "#fff"}">${esc(w)}</tspan>`).join(" ")}</text>`).join("")}</g></svg>`;
  return { buf: await sharp(Buffer.from(svg)).png().toBuffer(), h };
}

// Legenda (3 a 5 palavras) em caixa, no estilo dos Reels
async function captionPng(text: string, accent: string) {
  const sharp = (await import("sharp")).default;
  const fs = 64; const lines = wrap(text, fs, W - 200, 0.56).slice(0, 2);
  const h = lines.length * 84 + 40;
  const svg = `<svg width="${W}" height="${h}" xmlns="http://www.w3.org/2000/svg"><defs><filter id="s"><feDropShadow dx="0" dy="4" stdDeviation="5" flood-color="#000" flood-opacity="0.8"/></filter></defs>
<g filter="url(#s)" font-family="Poppins, DejaVu Sans, sans-serif" font-weight="700" font-size="${fs}" text-anchor="middle" stroke="#000" stroke-width="10" paint-order="stroke">${lines.map((l, i) => `<text xml:space="preserve" x="${W / 2}" y="${20 + 66 + i * 84}" fill="${i === 0 ? "#fff" : accent}">${esc(l)}</text>`).join("")}</g></svg>`;
  return { buf: await sharp(Buffer.from(svg)).png().toBuffer(), h };
}

function chunks(text: string, n = 4) {
  const w = text.split(/\s+/).filter(Boolean); const out: string[] = [];
  for (let i = 0; i < w.length; i += n) out.push(w.slice(i, i + n).join(" "));
  return out.length ? out : [text];
}

export type MotionScene = { fala: string; titulo: string; destaque?: string; img: Buffer };

// Monta o vídeo animado 9:16
export async function renderMotion(scenes: MotionScene[], o: { tts: (t: string) => Promise<Buffer>; accent?: string; marca?: string }) {
  const sharp = (await import("sharp")).default;
  const accent = /^#[0-9a-f]{6}$/i.test(o.accent ?? "") ? o.accent! : "#facc15";
  const dir = await mkdtemp(path.join(tmpdir(), "motion-"));
  try {
    const parts: string[] = [];
    for (const [i, s] of scenes.entries()) {
      const mp3 = path.join(dir, `n${i}.mp3`);
      await writeFile(mp3, await o.tts(s.fala));
      const d = Math.max(2.2, (await probeDur(mp3)) + 0.35);
      // fundo: foto em 9:16, um pouco maior para o zoom, com escurecido em cima e embaixo
      const bg = path.join(dir, `b${i}.jpg`);
      const shade = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.65"/><stop offset="0.4" stop-color="#000" stop-opacity="0.1"/><stop offset="0.7" stop-color="#000" stop-opacity="0.25"/><stop offset="1" stop-color="#000" stop-opacity="0.8"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/>${o.marca ? `<text x="${W - 60}" y="100" text-anchor="end" font-family="Poppins, DejaVu Sans, sans-serif" font-weight="700" font-size="34" fill="#fff" opacity="0.9">${esc(o.marca)}</text>` : ""}</svg>`);
      await sharp(s.img).resize(W, H, { fit: "cover", position: "attention" }).composite([{ input: shade }]).jpeg({ quality: 88 }).toFile(bg);
      const t = await titlePng(s.titulo, (s.destaque ?? "").split(/\s+/).filter(Boolean), accent);
      const tf = path.join(dir, `t${i}.png`); await writeFile(tf, t.buf);
      const caps = chunks(s.fala);
      const capFiles: string[] = [];
      for (const [k, c] of caps.entries()) { const cp = await captionPng(c, accent); const f = path.join(dir, `c${i}_${k}.png`); await writeFile(f, cp.buf); capFiles.push(f); }
      const per = (d - 0.2) / caps.length;
      const zoomIn = i % 2 === 0;
      const frames = Math.round(d * 30);
      const inputs = ["-loop", "1", "-t", d.toFixed(2), "-i", bg, "-loop", "1", "-t", d.toFixed(2), "-i", tf, ...capFiles.flatMap((f) => ["-loop", "1", "-t", d.toFixed(2), "-i", f]), "-i", mp3];
      const fc: string[] = [];
      // zoom suave (Ken Burns), alternando entrar e sair
      fc.push(`[0:v]scale=${W * 1.15}:${H * 1.15},zoompan=z='${zoomIn ? "1+0.0009*on" : "1.12-0.0009*on"}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=30,setsar=1[bg]`);
      // título entra de baixo, com fade
      fc.push(`[1:v]format=rgba,fade=in:st=0.1:d=0.35:alpha=1[ti]`);
      fc.push(`[bg][ti]overlay=x=0:y='260+max(0,90-t*400)'[v0]`);
      let last = "v0";
      capFiles.forEach((_, k) => {
        const a = (k * per + 0.1).toFixed(2), b = ((k + 1) * per + 0.1).toFixed(2);
        fc.push(`[${last}][${k + 2}:v]overlay=x=0:y=${H - 520}:enable='gte(t,${a})*lt(t,${b})'[v${k + 1}]`);
        last = `v${k + 1}`;
      });
      fc.push(`[${last}]format=yuv420p,fade=in:st=0:d=0.2[vo]`);
      const aIdx = capFiles.length + 2;
      const out = path.join(dir, `p${i}.mp4`);
      await run(FF, ["-y", "-v", "error", ...inputs, "-filter_complex", fc.join(";"), "-map", "[vo]", "-map", `${aIdx}:a`, "-af", "apad", "-t", d.toFixed(2), "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-r", "30", "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-ac", "2", out]);
      parts.push(out);
    }
    const list = path.join(dir, "list.txt");
    await writeFile(list, parts.map((p) => `file '${p}'`).join("\n"));
    const final = path.join(dir, "final.mp4");
    await run(FF, ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", final]);
    return await readFile(final);
  } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

// ---------- Editor de vídeo: corta as pausas, legenda e marca ----------
export async function editVideo(input: Buffer, o: { transcribe: (audio: Buffer) => Promise<{ start: number; end: number; text: string }[]>; accent?: string; marca?: string; cutSilence?: boolean }) {
  const accent = /^#[0-9a-f]{6}$/i.test(o.accent ?? "") ? o.accent! : "#facc15";
  const dir = await mkdtemp(path.join(tmpdir(), "editor-"));
  try {
    const src = path.join(dir, "in.mp4"); await writeFile(src, input);
    const total = await probeDur(src);
    if (!total) throw new Error("Não consegui ler esse vídeo. Envie em MP4 ou MOV.");
    if (total > 180) throw new Error("O vídeo pode ter no máximo 3 minutos.");
    // 1) acha as pausas (silêncio de 0,6 s ou mais) e corta
    let cut = src;
    if (o.cutSilence !== false) {
      const log = await run(FF, ["-hide_banner", "-i", src, "-af", "silencedetect=noise=-32dB:d=0.6", "-f", "null", "-"]);
      const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
      const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
      const keep: [number, number][] = []; let pos = 0;
      starts.forEach((s, i) => { const e = ends[i] ?? total; if (s - pos > 0.15) keep.push([Math.max(0, pos - 0.08), s + 0.12]); pos = e; });
      if (total - pos > 0.15) keep.push([Math.max(0, pos - 0.08), total]);
      if (keep.length > 1 && keep.length < 120) {
        const sel = keep.map(([a, b]) => `between(t,${a.toFixed(2)},${b.toFixed(2)})`).join("+");
        cut = path.join(dir, "cut.mp4");
        await run(FF, ["-y", "-v", "error", "-i", src, "-vf", `select='${sel}',setpts=N/FRAME_RATE/TB`, "-af", `aselect='${sel}',asetpts=N/SR/TB`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-c:a", "aac", "-b:a", "128k", cut]);
      }
    }
    // 2) legenda: transcreve o vídeo já cortado (os tempos batem)
    const wav = path.join(dir, "a.mp3");
    await run(FF, ["-y", "-v", "error", "-i", cut, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "64k", wav]);
    const segs = await o.transcribe(await readFile(wav));
    // tamanho do vídeo para desenhar a legenda na largura certa
    const info = await run(FP, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", cut]);
    const [vw, vh] = info.trim().split("\n")[0].split("x").map(Number);
    const sharp = (await import("sharp")).default;
    const caps: { f: string; a: number; b: number }[] = [];
    let k = 0;
    for (const s of segs) {
      const words = s.text.trim().split(/\s+/).filter(Boolean); if (!words.length) continue;
      const groups = chunks(words.join(" "), 4); const per = (s.end - s.start) / groups.length;
      for (const [gi, g] of groups.entries()) {
        const fs = Math.round(vw * 0.06); const lines = wrap(g, fs, vw * 0.86, 0.56).slice(0, 2); const h = lines.length * fs * 1.3 + 30;
        const svg = `<svg width="${vw}" height="${Math.round(h)}" xmlns="http://www.w3.org/2000/svg"><g font-family="Poppins, DejaVu Sans, sans-serif" font-weight="700" font-size="${fs}" text-anchor="middle" stroke="#000" stroke-width="${Math.round(fs / 6)}" paint-order="stroke">${lines.map((l, i) => `<text xml:space="preserve" x="${vw / 2}" y="${Math.round(15 + fs + i * fs * 1.3)}" fill="${i === 0 ? "#fff" : accent}">${esc(l)}</text>`).join("")}</g></svg>`;
        const f = path.join(dir, `cap${k++}.png`); await sharp(Buffer.from(svg)).png().toFile(f);
        caps.push({ f, a: s.start + gi * per, b: s.start + (gi + 1) * per });
      }
    }
    // 3) queima a legenda e o selo da marca (em lotes, para não estourar o ffmpeg)
    let cur = cut;
    const BATCH = 40;
    for (let i = 0; i < caps.length || (i === 0 && o.marca); i += BATCH) {
      const batch = caps.slice(i, i + BATCH);
      const inputs = ["-i", cur, ...batch.flatMap((c) => ["-i", c.f])];
      const fc: string[] = []; let last = "0:v";
      batch.forEach((c, j) => { fc.push(`[${last}][${j + 1}:v]overlay=x=0:y=H*0.72:enable='gte(t,${c.a.toFixed(2)})*lt(t,${c.b.toFixed(2)})'[o${j}]`); last = `o${j}`; });
      if (i === 0 && o.marca) {
        const fsz = Math.round(vw * 0.035);
        const tag = path.join(dir, "tag.png");
        await sharp(Buffer.from(`<svg width="${Math.round(vw * 0.6)}" height="${fsz * 2}" xmlns="http://www.w3.org/2000/svg"><text x="${Math.round(vw * 0.6) - 10}" y="${Math.round(fsz * 1.4)}" text-anchor="end" font-family="Poppins, DejaVu Sans, sans-serif" font-weight="700" font-size="${fsz}" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke">${esc(o.marca)}</text></svg>`)).png().toFile(tag);
        inputs.push("-i", tag); fc.push(`[${last}][${batch.length + 1}:v]overlay=x=W-w-20:y=30[mk]`); last = "mk";
      }
      if (!fc.length) break;
      const out = path.join(dir, `e${i}.mp4`);
      await run(FF, ["-y", "-v", "error", ...inputs, "-filter_complex", fc.join(";"), "-map", `[${last}]`, "-map", "0:a?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-c:a", "copy", "-movflags", "+faststart", out]);
      cur = out;
    }
    void vh;
    return { video: await readFile(cur), text: segs.map((s) => s.text).join(" ").trim(), before: total, after: await probeDur(cur) };
  } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
