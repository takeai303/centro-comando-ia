// VSL nova (animada, 16:9): o vídeo sem som vem pronto do repositório (assets/vsl) e o servidor grava a narração
// com a voz do ElevenLabs da Matriz, encaixa cada fala no tempo da cena e junta tudo. Roda uma vez por versão.
import { mkdtemp, readFile, rm, writeFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { prisma } from "./db";
import { withOrg, withSystem } from "./context";

const VERSION = "v8";
// troca quando só o vídeo muda (remonta sem gravar a voz de novo)
const CUT = "f";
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
    const sr = await fetch(`https://api.elevenlabs.io/v1/shared-voices?page_size=30&language=pt&search=${encodeURIComponent(n.split(" - ")[0])}`, { headers: { "xi-api-key": key } }).catch(() => null);
    const sh = ((await sr?.json().catch(() => ({}))) as { voices?: { voice_id: string; public_owner_id: string; name: string }[] })?.voices ?? [];
    const hit = sh.find((x) => x.name.toLowerCase() === n) ?? sh.find((x) => x.name.toLowerCase().includes(n)) ?? sh[0];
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
    body: JSON.stringify({ text, model_id: "eleven_multilingual_v2", previous_text: prev.slice(-600) || undefined, next_text: next.slice(0, 300) || undefined, voice_settings: { stability: 0.36, similarity_boost: 0.8, style: 0.3, use_speaker_boost: false, speed: 1.05 } }),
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

// Em duas etapas, para a fala sair contínua (sem pausas e sem acelerar/atrasar a voz):
// 1) com assets/vsl/script-V.json, grava a narração de cada cena e publica a duração de cada fala;
// 2) o vídeo é feito em cima dessas durações e, com assets/vsl/vsl-V.mp4, o servidor junta voz e vídeo.
type Narr = { voice: string; items: { media: string; dur: number; fix?: string }[] };
async function readMedia(id: string) {
  const ch = await prisma.mediaChunk.findMany({ where: { mediaId: id }, orderBy: { idx: "asc" }, select: { data: true } });
  return Buffer.concat(ch.map((c) => Buffer.from(c.data, "base64")));
}
async function storeMedia(org: string, productId: string, name: string, mime: string, buf: Buffer) {
  const media = await prisma.productMedia.create({ data: { organizationId: org, productId, kind: mime.startsWith("video") ? "video" : "audio", mime, name, size: buf.length, chunks: 0, ready: false } });
  const CH = 2 * 1024 * 1024; let idx = 0;
  for (let o = 0; o < buf.length; o += CH) await prisma.mediaChunk.create({ data: { organizationId: org, mediaId: media.id, idx: idx++, data: buf.subarray(o, o + CH).toString("base64") } });
  await prisma.productMedia.update({ where: { id: media.id }, data: { chunks: idx, ready: true } });
  return media.id;
}
export async function composeVsl() {
  if (busy) return { skipped: "rodando" };
  let script: { voice: string; scenes: { id: string; text: string; fix?: string; fitDur?: number }[] };
  try { script = JSON.parse(await readFile(path.join(DIR, `script-${VERSION}.json`), "utf8")); } catch { return { skipped: "sem roteiro" }; }
  const org = await masterId();
  return withOrg(org, async () => {
    const st = await prisma.setting.findUnique({ where: { organizationId_key: { organizationId: org, key: "VSL_NOVA_STATUS" } } });
    if (st?.value === `${VERSION}${CUT}:ok`) return { skipped: "pronta" };
    if (st?.value?.startsWith(`${VERSION}:erro`) && Date.now() - new Date(st.updatedAt).getTime() < 30 * 60_000) return { skipped: "erro recente" };
    const audKey = `VSL_AUDIO_${VERSION.toUpperCase()}`;
    const saved = await prisma.setting.findUnique({ where: { organizationId_key: { organizationId: org, key: audKey } } });
    let narr = saved?.value ? (JSON.parse(saved.value) as Narr) : null;
    let hasVideo = true; try { await access(path.join(DIR, `vsl-${VERSION}.mp4`)); } catch { hasVideo = false; }
    if (narr && !hasVideo) return { skipped: "esperando o vídeo" };
    busy = true;
    const tmp = await mkdtemp(path.join(tmpdir(), "vsl-"));
    try {
      // Correção de uma fala só (ex.: cena do Vitor sem o Google Maps): regrava apenas as cenas marcadas com "fix"
      // e ajusta a duração para "fitDur", para casar com a legenda que já está no vídeo
      if (narr) {
        const fixes = script.scenes.map((x, i) => ({ x, i })).filter(({ x, i }) => x.fix && (!narr!.items[i] || narr!.items[i].fix !== x.fix));
        if (fixes.length) {
          await setSetting(org, "VSL_NOVA_STATUS", `${VERSION}:corrigindo`);
          const { getConfig } = await import("./settings");
          const { key, voice } = await narrator(await getConfig(), script.voice);
          const sc = script.scenes;
          for (const { x, i } of fixes) {
            const mp3 = path.join(tmp, `f${i}.mp3`), clean = path.join(tmp, `f${i}c.mp3`), fit = path.join(tmp, `f${i}f.mp3`);
            // cena nova encaixada no meio (ex.: "c28b" depois da "c28"): o contexto da voz vem das cenas vizinhas no vídeo
            const base = /b$/.test(x.id) ? sc.findIndex((y) => y.id === x.id.replace(/b$/, "")) : -1;
            const prevTxt = base >= 0 ? sc.slice(Math.max(0, base - 1), base + 1).map((y) => y.text).join(" ") : sc.slice(Math.max(0, i - 2), i).map((y) => y.text).join(" ");
            const nextTxt = base >= 0 ? sc[base + 1]?.text ?? "" : sc[i + 1]?.text ?? "";
            await writeFile(mp3, await tts(key, voice, x.text, prevTxt, nextTxt));
            await run("ffmpeg", ["-y", "-loglevel", "error", "-i", mp3, "-af", "highpass=f=70,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse", "-b:a", "160k", clean]);
            let file = clean;
            let dur = Number((await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", clean])).trim()) || 1;
            if (x.fitDur) {
              const k = Math.min(1.18, Math.max(0.85, dur / x.fitDur));
              await run("ffmpeg", ["-y", "-loglevel", "error", "-i", clean, "-af", `atempo=${k.toFixed(4)}`, "-b:a", "160k", fit]);
              file = fit; dur = Number((await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", fit])).trim()) || dur;
            }
            narr.items[i] = { media: await storeMedia(org, `vsl-audio:${VERSION}`, `${i}-${x.fix}.mp3`, "audio/mpeg", await readFile(file)), dur: Math.round(dur * 1000) / 1000, fix: x.fix };
          }
          await setSetting(org, audKey, JSON.stringify(narr));
        }
      }
      if (!narr) {
        await setSetting(org, "VSL_NOVA_STATUS", `${VERSION}:gravando`);
        const { getConfig } = await import("./settings");
        const { key, voice, name } = await narrator(await getConfig(), script.voice);
        const items: Narr["items"] = [];
        const sc = script.scenes;
        for (const [i, x] of sc.entries()) {
          const mp3 = path.join(tmp, `${i}.mp3`), clean = path.join(tmp, `${i}c.mp3`);
          await writeFile(mp3, await tts(key, voice, x.text, sc.slice(Math.max(0, i - 2), i).map((y) => y.text).join(" "), sc[i + 1]?.text ?? ""));
          // tira o silêncio do começo e do fim de cada fala (as pausas longas)
          await run("ffmpeg", ["-y", "-loglevel", "error", "-i", mp3, "-af", "highpass=f=70,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse", "-b:a", "160k", clean]);
          const dur = Number((await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", clean])).trim()) || 1;
          items.push({ media: await storeMedia(org, `vsl-audio:${VERSION}`, `${i}.mp3`, "audio/mpeg", await readFile(clean)), dur: Math.round(dur * 1000) / 1000 });
        }
        narr = { voice: name || script.voice, items };
        await setSetting(org, audKey, JSON.stringify(narr));
        await setSetting(org, "VSL_NOVA_STATUS", `${VERSION}:narrado`);
        if (!hasVideo) return { ok: "narrado" };
      }
      await setSetting(org, "VSL_NOVA_STATUS", `${VERSION}:montando`);
      // o plano diz a ordem das cenas (src = qual fala) e onde tocar a caixa registradora (sfx, em segundos dentro da cena)
      const plan = JSON.parse(await readFile(path.join(DIR, `plan-${VERSION}.json`), "utf8")) as { dur: number; lead?: number; src?: number; sfx?: number[] }[];
      let cash = "";
      if (plan.some((p) => p.sfx?.length)) {
        cash = path.join(tmp, "caixa.mp3");
        const got = await prisma.setting.findUnique({ where: { organizationId_key: { organizationId: org, key: "VSL_SFX_CAIXA" } } });
        if (got?.value) await writeFile(cash, await readMedia(got.value));
        else {
          const { getConfig } = await import("./settings");
          const key = (await getConfig()).ELEVENLABS_API_KEY;
          const r = await fetch("https://api.elevenlabs.io/v1/sound-generation", { method: "POST", headers: { "xi-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify({ text: "cash register ka-ching, a single crisp bell ding with coins, sale notification sound", duration_seconds: 1.2, prompt_influence: 0.7 }) });
          if (r.ok) { const buf = Buffer.from(await r.arrayBuffer()); await writeFile(cash, buf); await setSetting(org, "VSL_SFX_CAIXA", await storeMedia(org, "vsl-sfx", "caixa.mp3", "audio/mpeg", buf)); }
          else { console.warn("[vsl] efeito sonoro:", r.status, (await r.text()).slice(0, 200)); cash = ""; }
        }
      }
      const parts: string[] = [];
      for (const [i, p] of plan.entries()) {
        const it = narr.items[p.src ?? i]; if (!it) continue;
        const mp3 = path.join(tmp, `n${i}.mp3`), wav = path.join(tmp, `n${i}.wav`);
        await writeFile(mp3, await readMedia(it.media));
        const slot = p.dur ?? it.dur + 0.4, lead = Math.round((p.lead ?? 0.15) * 1000);
        const voice = `adelay=${lead}|${lead},apad,atrim=0:${slot.toFixed(3)},aresample=44100`;
        if (cash && p.sfx?.length) {
          const n = p.sfx.length;
          const graph = `[0:a]${voice},aformat=channel_layouts=stereo[v];[1:a]aformat=channel_layouts=stereo,asplit=${n}${p.sfx.map((_, k) => `[c${k}]`).join("")};` +
            p.sfx.map((t, k) => `[c${k}]adelay=${Math.round(t * 1000)}|${Math.round(t * 1000)},volume=0.55[s${k}]`).join(";") +
            `;[v]${p.sfx.map((_, k) => `[s${k}]`).join("")}amix=inputs=${n + 1}:normalize=0:duration=first,atrim=0:${slot.toFixed(3)}[o]`;
          await run("ffmpeg", ["-y", "-loglevel", "error", "-i", mp3, "-i", cash, "-filter_complex", graph, "-map", "[o]", "-ar", "44100", "-ac", "2", wav]).catch(async (e) => {
            console.warn("[vsl] mixagem do efeito falhou, segue só com a voz:", (e as Error).message);
            await run("ffmpeg", ["-y", "-loglevel", "error", "-i", mp3, "-af", voice, "-ac", "2", wav]);
          });
        } else await run("ffmpeg", ["-y", "-loglevel", "error", "-i", mp3, "-af", voice, "-ac", "2", wav]);
        parts.push(wav);
      }
      const list = path.join(tmp, "list.txt");
      await writeFile(list, parts.map((p) => `file '${p}'`).join("\n"));
      const vozWav = path.join(tmp, "voz.wav"), out = path.join(tmp, "final.mp4");
      await run("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-af", "loudnorm=I=-15:TP=-1.5:LRA=9", "-ar", "44100", vozWav]);
      await run("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(DIR, `vsl-${VERSION}.mp4`), "-i", vozWav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out]);
      const id = await storeMedia(org, `vsl:${VERSION}`, `vsl-scala-ai-${VERSION}.mp4`, "video/mp4", await readFile(out));
      await setSetting(org, "VSL_NOVA_MEDIA", id);
      await setSetting(org, "VSL_VIDEO_URL", `/api/public/media/${id}`);
      await setSetting(org, "VSL_POSTER_URL", `/videos/vsl-poster-${VERSION}.jpg`);
      await setSetting(org, "VSL_NOVA_STATUS", `${VERSION}${CUT}:ok`);
      return { ok: id };
    } catch (e) {
      await setSetting(org, "VSL_NOVA_STATUS", `${VERSION}:erro ${(e as Error).message.slice(0, 300)}`).catch(() => {});
      console.error("[vsl]", (e as Error).message);
      return { error: (e as Error).message };
    } finally { busy = false; await rm(tmp, { recursive: true, force: true }).catch(() => {}); }
  });
}

// Durações de cada fala (para montar o vídeo em cima da voz)
export async function vslNarration() {
  const org = await masterId();
  return withOrg(org, async () => {
    const r = await prisma.setting.findUnique({ where: { organizationId_key: { organizationId: org, key: `VSL_AUDIO_${VERSION.toUpperCase()}` } } });
    const st = await prisma.setting.findUnique({ where: { organizationId_key: { organizationId: org, key: "VSL_NOVA_STATUS" } } });
    const n = r?.value ? (JSON.parse(r.value) as Narr) : null;
    const fx = await prisma.setting.findUnique({ where: { organizationId_key: { organizationId: org, key: "VSL_SFX_CAIXA" } } });
    return { version: VERSION, status: st?.value ?? "", voice: n?.voice ?? "", sfx: !!fx?.value, durs: n?.items.map((x) => x.dur) ?? [] };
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
