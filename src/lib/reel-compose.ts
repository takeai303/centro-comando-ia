// Monta o Reel de 40–60 s da Bia no servidor (ffmpeg), no estilo "quadro branco": em cada parte uma mão desenha a
// ilustração, aparecem o título e os itens com ✓, a narração fala e a legenda acompanha. Logo da empresa no topo.
import { spawn } from "node:child_process";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderBase, renderText, renderCaption, type Seg } from "./reel-overlay";
import { speechForReply } from "./tts";

const FF = process.env.FFMPEG_PATH || "ffmpeg";
const FP = process.env.FFPROBE_PATH || "ffprobe";
function run(bin: string, args: string[]) {
  return new Promise<string>((resolve, reject) => {
    const p = spawn(bin, args); let out = "", err = "";
    p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
    p.on("error", (e) => reject(new Error(`${bin} não está instalado no servidor (${e.message})`)));
    p.on("close", (c, sig) => (c === 0 ? resolve(out) : reject(new Error(`${bin} falhou (código ${c ?? "-"}${sig ? `, sinal ${sig}` : ""}): ${err.slice(-400)}`))));
  });
}
export async function hasFfmpeg() { return run(FF, ["-version"]).then(() => true).catch(() => false); }
const dur = async (f: string) => Number((await run(FP, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f])).trim()) || 0;

export type ReelScript = { segs: (Seg & { fala: string; img?: string })[] };
type Opts = { logo: Buffer | null; brand: string; hand: Buffer | null; color?: string; tts?: (t: string) => Promise<Buffer> };

// Divide a fala em trechos curtos de legenda
function chunks(text: string, n = 7) {
  const w = text.split(/\s+/).filter(Boolean); const out: string[] = [];
  for (let i = 0; i < w.length; i += n) out.push(w.slice(i, i + n).join(" "));
  return out.length ? out : [text];
}

export async function composeReel(script: ReelScript, images: (Buffer | null)[], o: Opts): Promise<Buffer> {
  const tts = o.tts ?? speechForReply;
  const dir = await mkdtemp(path.join(tmpdir(), "reel-"));
  try {
    const base = path.join(dir, "base.png");
    await writeFile(base, await renderBase(o.logo ? `data:image/png;base64,${o.logo.toString("base64")}` : null, o.brand));
    const hand = o.hand ? path.join(dir, "hand.png") : "";
    if (o.hand) await writeFile(hand, o.hand);
    const parts: string[] = [];
    for (let i = 0; i < script.segs.length; i++) {
      const s = script.segs[i];
      const mp3 = path.join(dir, `a${i}.mp3`), out = path.join(dir, `s${i}.mp4`);
      await writeFile(mp3, await tts(s.fala));
      const d = Math.max(3, (await dur(mp3)) + 0.5);
      const T = Math.min(2.6, d * 0.4); // tempo da mão desenhando
      const args: string[] = ["-y", "-v", "error", "-loop", "1", "-i", base];
      const f: string[] = ["[0:v]fps=30,format=rgba[bg]"];
      let cur = "bg", idx = 1;
      const img = images[i];
      if (img) {
        const ip = path.join(dir, `i${i}.png`); await writeFile(ip, img);
        args.push("-loop", "1", "-i", ip);
        // ilustração 920x920 + "cortina" branca que anda para a direita (revela como se fosse desenhada)
        f.push(`[${idx}:v]scale=920:920,format=rgba[ill${i}]`, `[${cur}][ill${i}]overlay=80:250[v${idx}]`);
        f.push(`color=c=white:s=940x940:r=30[cv${i}]`, `[v${idx}][cv${i}]overlay=x='70+920*min(1\\,t/${T.toFixed(2)})':y=240[w${idx}]`);
        cur = `w${idx}`; idx++;
        if (hand) {
          args.push("-loop", "1", "-i", hand);
          f.push(`[${idx}:v]scale=420:-1,format=rgba[h${i}]`, `[${cur}][h${i}]overlay=x='40+920*min(1\\,t/${T.toFixed(2)})':y='420+260*abs(sin(t*5.5))':enable='lt(t\\,${(T + 0.25).toFixed(2)})'[hv${idx}]`);
          cur = `hv${idx}`; idx++;
        }
      }
      // título e itens com ✓ entrando um a um depois do desenho, e a legenda acompanhando a fala.
      // Cada trilha vira UMA entrada (lista de imagens com duração), para o servidor montar leve e rápido.
      const blank = path.join(dir, "blank.png");
      if (i === 0) await writeFile(blank, await renderCaption(""));
      const nItens = Math.max(0, (s.itens ?? []).length);
      const stages = nItens + 1;
      const tStart = img ? T : 0.2;
      const span = Math.max(0.6, (d - tStart - 0.6) / stages);
      const tl: string[] = ["ffconcat version 1.0", `file '${blank}'`, `duration ${tStart.toFixed(2)}`];
      for (let k = 0; k < stages; k++) {
        const tp = path.join(dir, `t${i}_${k}.png`); await writeFile(tp, await renderText(s, k, o.color));
        tl.push(`file '${tp}'`, `duration ${(k === stages - 1 ? Math.max(0.5, d - tStart - k * span) + 1 : span).toFixed(2)}`);
      }
      tl.push(`file '${path.join(dir, `t${i}_${stages - 1}.png`)}'`);
      const tlf = path.join(dir, `tl${i}.txt`); await writeFile(tlf, tl.join("\n"));
      const cs = chunks(s.fala); const words = s.fala.split(/\s+/).filter(Boolean).length || 1;
      const cl: string[] = ["ffconcat version 1.0"];
      for (let c = 0; c < cs.length; c++) {
        const cp = path.join(dir, `c${i}_${c}.png`); await writeFile(cp, await renderCaption(cs[c]));
        const w = cs[c].split(/\s+/).length;
        cl.push(`file '${cp}'`, `duration ${(c === cs.length - 1 ? (w / words) * (d - 0.5) + 1.5 : (w / words) * (d - 0.5)).toFixed(2)}`);
      }
      cl.push(`file '${path.join(dir, `c${i}_${cs.length - 1}.png`)}'`);
      const clf = path.join(dir, `cl${i}.txt`); await writeFile(clf, cl.join("\n"));
      args.push("-f", "concat", "-safe", "0", "-i", tlf);
      f.push(`[${idx}:v]fps=30,format=rgba[tx${i}]`, `[${cur}][tx${i}]overlay=0:0:eof_action=repeat[o${i}]`); cur = `o${i}`; idx++;
      args.push("-f", "concat", "-safe", "0", "-i", clf);
      f.push(`[${idx}:v]fps=30,format=rgba[cc${i}]`, `[${cur}][cc${i}]overlay=0:0:eof_action=repeat[q${i}]`); cur = `q${i}`; idx++;
      args.push("-i", mp3);
      f.push(`[${cur}]format=yuv420p[v]`, `[${idx}:a]apad,atrim=0:${d.toFixed(2)},aformat=sample_rates=44100:channel_layouts=stereo[a]`);
      await run(FF, [...args, "-filter_complex", f.join(";"), "-map", "[v]", "-map", "[a]", "-t", d.toFixed(2), "-r", "30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-threads", "2", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", out]);
      parts.push(out);
    }
    const list = path.join(dir, "list.txt");
    await writeFile(list, parts.map((p) => `file '${p}'`).join("\n"));
    const final = path.join(dir, "reel.mp4");
    await run(FF, ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", final]);
    return await readFile(final);
  } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
