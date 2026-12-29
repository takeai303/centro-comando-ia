// VSL nova (animada, 16:9): o vídeo sem som vem pronto do repositório (assets/vsl) e o servidor grava a narração
// com a voz do ElevenLabs da Matriz, encaixa cada fala no tempo da cena e junta tudo. Roda uma vez por versão.
import { mkdtemp, readFile, rm, writeFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { prisma } from "./db";
import { withOrg, withSystem } from "./context";

const VERSION = "v5";
const DIR = path.join(process.cwd(), "assets", "vsl");
const run = (cmd: string, args: string[]) => new Promise<string>((res, rej) => {
  const p = spawn(cmd, args); let out = "", err = "";
  p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
  p.on("close", (c) => (c === 0 ? res(out) : rej(new Error(`${cmd} saiu com ${c}: ${err.slice(-400)}`))));
});
let busy = false;

// Narrador: procura a voz pelo nome na conta do ElevenLabs (Bomfim primeiro) e, se não tiver, na biblioteca de vozes
const WANT = ["bomfim", "diego"];
async function narrator(cfg: Record<string, string>, want?: string) {
  const key = cfg.ELEVENLABS_API_KEY;
  if (!key) throw new Error("Configure a chave do ElevenLabs em Configurações → Voz.");
  if (cfg.VSL_VOICE_ID && !want) return { key, voice: cfg.VSL_VOICE_ID, name: "" };
  const names = want ? [want.toLowerCase()] : WANT;
  const r = await fetch("https://api.elevenlabs.io/v1/voices", { headers: { "xi-api-key": key } });
  const list = ((await r.json().catch(() => ({}))) as { voices?: { voice_id: string; name: string }[] }).voices ?? [];
  for (const n of names) {
    const v = list.find((x) => x.name.toLowerCase().includes(n));
    if (v) return { key, voice: v.voice_id, name: v.name };
    // biblioteca pública de vozes: adiciona na conta (se a chave permitir) e usa
    const sr = await fetch(`https://api.elevenlabs.io/v1/shared-voices?page_size=5&search=${encodeURIComponent(n)}`, { headers: { "xi-api-key": key } }).catch(() => null);
    const sh = ((await sr?.json().catch(() => ({}))) as { voices?: { voice_id: string; public_owner_id: string; name: string }[] })?.voices ?? [];
    const hit = sh.find((x) => x.name.toLowerCase().includes(n)) ?? sh[0];
    if (hit) {
      const add = await fetch(`https://api.elevenlabs.io/v1/voices/add/${hit.public_owner_id}/${hit.voice_id}`, { method: "POST", headers: { "xi-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify({ new_name: hit.name }) }).catch(() => null);
      const added = ((await add?.json().catch(() => ({}))) as { voice_id?: string })?.voice_id;
      return { key, voice: added || hit.voice_id, name: hit.name };
    }
  }
  if (!cfg.ELEVENLABS_VOICE_ID) throw new Error("Não achei a voz. Escolha em Configurações → Voz.");
  return { key, voice: cfg.ELEVENLABS_VOICE_ID, name: "" };
}
async function tts(key: string, voice: string, text: string, prev = "", next = "") {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
    method: "POST", headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: "eleven_multilingual_v2", previous_text: prev.slice(-600) || undefined, next_text: next.slice(0, 300) || undefined, voice_settings: { stability: 0.42, similarity_boost: 0.88, style: 0.38, use_speaker_boost: false } }),
  });
  if (!r.ok) throw new Error(`ElevenLabs (HTTP ${r.status}): ${(await r.text()).slice(0, 300)}`);
  return Buffer.from(await r.arrayBuffer());
}
const samples = new Map<string, { buf: Buffer; name: string }>();
// Amostra curta da voz para o Diego aprovar antes (uma por nome de voz)
export async function vslVoiceSample(want = "bomfim") {
  const k = want.toLowerCase().slice(0, 40);
  if (samples.has(k)) return samples.get(k)!;
  const org = await masterId();
  return withOrg(org, async () => {
    const { getConfig } = await import("./settings");
    const { key, voice, name } = await narrator(await getConfig(), k);
    const s = { buf: await tts(key, voice, "Olá, empreendedor. Eu sou o Diego, e hoje eu quero te ajudar a colocar o comercial da sua empresa no piloto automático."), name };
    samples.set(k, s);
    return s;
  });
}

async function masterId() {
  return (await withSystem(() => prisma.organization.findFirst({ where: { isMaster: true }, select: { id: true } })))?.id ?? "org_matriz";
}
async function setSetting(org: string, key: string, value: string) {
  await prisma.setting.upsert({ where: { organizationId_key: { organizationId: org, key } }, update: { value }, create: { organizationId: org, key, value, secret: false } });
}

export async function composeVsl() {
  if (busy) return { skipped: "rodando" };
  try { await access(path.join(DIR, `vsl-${VERSION}.mp4`)); } catch { return { skipped: "sem vídeo" }; }
  const org = await masterId();
  return withOrg(org, async () => {
    const st = await prisma.setting.findUnique({ where: { organizationId_key: { organizationId: org, key: "VSL_NOVA_STATUS" } } });
    if (st?.value === `${VERSION}:ok`) return { skipped: "pronta" };
    if (st?.value?.startsWith(`${VERSION}:erro`) && Date.now() - new Date(st.updatedAt).getTime() < 30 * 60_000) return { skipped: "erro recente" };
    busy = true;
    const tmp = await mkdtemp(path.join(tmpdir(), "vsl-"));
    try {
      await setSetting(org, "VSL_NOVA_STATUS", `${VERSION}:montando`);
      const plan = JSON.parse(await readFile(path.join(DIR, `plan-${VERSION}.json`), "utf8")) as { id: string; text: string; dur: number }[];
      // Voz de narrador de VSL: mais emoção (estabilidade baixa + estilo) e continuidade entre as falas
      const { getConfig } = await import("./settings");
      const cfg = await getConfig();
      const { key, voice } = await narrator(cfg);
      const speak = (text: string, prev: string, next: string) => tts(key, voice, text, prev, next);
      const parts: string[] = [];
      for (const [i, s] of plan.entries()) {
        const mp3 = path.join(tmp, `${i}.mp3`), wav = path.join(tmp, `${i}.wav`);
        await writeFile(mp3, await speak(s.text, plan[i - 1]?.text ?? "", plan[i + 1]?.text ?? ""));
        const aud = Number((await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp3])).trim()) || s.dur;
        const target = Math.max(1, s.dur - 0.45); // fala começa 0,2 s depois da cena e termina antes da troca
        const r = Math.min(1.15, Math.max(0.88, aud / target));
        await run("ffmpeg", ["-y", "-loglevel", "error", "-i", mp3, "-af", `highpass=f=80,lowpass=f=11000,afftdn=nr=18:nf=-38:tn=1,agate=threshold=0.012:ratio=3:attack=8:release=180,atempo=${r.toFixed(3)},adelay=200|200,apad,atrim=0:${s.dur.toFixed(3)},aresample=44100`, "-ac", "2", wav]);
        parts.push(wav);
      }
      const list = path.join(tmp, "list.txt");
      await writeFile(list, parts.map((p) => `file '${p}'`).join("\n"));
      const vozWav = path.join(tmp, "voz.wav"), out = path.join(tmp, "final.mp4");
      await run("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "44100", vozWav]);
      await run("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(DIR, `vsl-${VERSION}.mp4`), "-i", vozWav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out]);
      const buf = await readFile(out);
      const media = await prisma.productMedia.create({ data: { organizationId: org, productId: `vsl:${VERSION}`, kind: "video", mime: "video/mp4", name: `vsl-scala-ai-${VERSION}.mp4`, size: buf.length, chunks: 0, ready: false } });
      const CH = 2 * 1024 * 1024; let idx = 0;
      for (let o = 0; o < buf.length; o += CH) await prisma.mediaChunk.create({ data: { organizationId: org, mediaId: media.id, idx: idx++, data: buf.subarray(o, o + CH).toString("base64") } });
      await prisma.productMedia.update({ where: { id: media.id }, data: { chunks: idx, ready: true } });
      await setSetting(org, "VSL_NOVA_MEDIA", media.id);
      // aprovada pelo Diego: já entra no lugar da VSL da página de vendas
      await setSetting(org, "VSL_VIDEO_URL", `/api/public/media/${media.id}`);
      await setSetting(org, "VSL_POSTER_URL", `/videos/vsl-poster-${VERSION}.jpg`);
      await setSetting(org, "VSL_NOVA_STATUS", `${VERSION}:ok`);
      return { ok: media.id };
    } catch (e) {
      await setSetting(org, "VSL_NOVA_STATUS", `${VERSION}:erro ${(e as Error).message.slice(0, 300)}`).catch(() => {});
      console.error("[vsl]", (e as Error).message);
      return { error: (e as Error).message };
    } finally { busy = false; await rm(tmp, { recursive: true, force: true }).catch(() => {}); }
  });
}

export async function vslNovaStatus() {
  const org = await masterId();
  return withOrg(org, async () => {
    const rows = await prisma.setting.findMany({ where: { organizationId: org, key: { in: ["VSL_NOVA_STATUS", "VSL_NOVA_MEDIA"] } } });
    const get = (k: string) => rows.find((r) => r.key === k)?.value ?? "";
    return { status: get("VSL_NOVA_STATUS"), media: get("VSL_NOVA_MEDIA") };
  });
}
