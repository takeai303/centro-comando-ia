// Monta o Reel de 40–60 s da Bia no servidor (ffmpeg): cena de IA no gancho, dicas animadas por cima do vídeo,
// narração com a voz do painel em cada parte e chamada final. Sai um MP4 vertical 1080x1920 pronto para o Instagram.
import { spawn } from "node:child_process";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderOverlay, type Seg } from "./reel-overlay";
import { speechForReply } from "./tts";

const FF = process.env.FFMPEG_PATH || "ffmpeg";
const FP = process.env.FFPROBE_PATH || "ffprobe";
function run(bin: string, args: string[]) {
  return new Promise<string>((resolve, reject) => {
    const p = spawn(bin, args); let out = "", err = "";
    p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
    p.on("error", (e) => reject(new Error(`${bin} não está instalado no servidor (${e.message})`)));
    p.on("close", (c) => (c === 0 ? resolve(out) : reject(new Error(`${bin} falhou: ${err.slice(-400)}`))));
  });
}
export async function hasFfmpeg() { return run(FF, ["-version"]).then(() => true).catch(() => false); }
const dur = async (f: string) => Number((await run(FP, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f])).trim()) || 0;

export type ReelScript = { segs: (Seg & { fala: string })[] };

// bg: MP4 da cena de IA (ou vazio → fundo animado de cor)
export async function composeReel(script: ReelScript, bg: Buffer | null, matriz: boolean, tts: (t: string) => Promise<Buffer> = speechForReply): Promise<Buffer> {
  const dir = await mkdtemp(path.join(tmpdir(), "reel-"));
  try {
    let bgFile = "";
    if (bg) { bgFile = path.join(dir, "bg.mp4"); await writeFile(bgFile, bg); }
    const bgLen = bgFile ? await dur(bgFile) : 0;
    const parts: string[] = [];
    let offset = 0;
    for (let i = 0; i < script.segs.length; i++) {
      const s = script.segs[i];
      const mp3 = path.join(dir, `a${i}.mp3`), png = path.join(dir, `o${i}.png`), out = path.join(dir, `s${i}.mp4`);
      await writeFile(mp3, await tts(s.fala));
      await writeFile(png, await renderOverlay(s, matriz));
      const d = Math.max(2.5, (await dur(mp3)) + 0.45);
      const look = s.kind === "hook" ? "eq=brightness=-0.04:saturation=1.08" : "eq=brightness=-0.10:saturation=0.85,gblur=sigma=6";
      const zoom = `zoompan=z='min(1.0+on*0.0009,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30`;
      const bgIn = bgFile
        ? ["-ss", String(bgLen ? (offset % Math.max(1, bgLen - 1)) : 0), "-stream_loop", "-1", "-i", bgFile]
        : ["-f", "lavfi", "-i", `gradients=s=1080x1920:c0=0x070b1f:c1=0x2a1a6e:c2=0x0b3a6e:speed=0.02:d=${d + 1}:r=30`];
      const vbg = bgFile ? `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30,${look},${zoom}[b]` : `[0:v]${zoom}[b]`;
      await run(FF, ["-y", "-v", "error", ...bgIn, "-loop", "1", "-i", png, "-i", mp3,
        "-filter_complex", `${vbg};[1:v]format=rgba,fade=in:st=0:d=0.4:alpha=1,fade=out:st=${(d - 0.3).toFixed(2)}:d=0.3:alpha=1[o];[b][o]overlay=0:0,format=yuv420p[v];[2:a]apad,atrim=0:${d.toFixed(2)},aformat=sample_rates=44100:channel_layouts=stereo[a]`,
        "-map", "[v]", "-map", "[a]", "-t", d.toFixed(2), "-r", "30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", out]);
      parts.push(out); offset += d;
    }
    const list = path.join(dir, "list.txt");
    await writeFile(list, parts.map((p) => `file '${p}'`).join("\n"));
    const final = path.join(dir, "reel.mp4");
    await run(FF, ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", final]);
    return await readFile(final);
  } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
