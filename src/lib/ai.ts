// Motor central de IA: alterna entre OpenAI e Google Gemini conforme Configurações
import { getConfig, type Config } from "./settings";

export type Provider = "openai" | "gemini";

type TextOpts = { system?: string; prompt: string; json?: boolean; provider?: Provider; temperature?: number; pro?: boolean; noBusiness?: boolean; cheap?: boolean };

async function fetchJSON(url: string, init: RequestInit, label: string) {
  const res = await fetch(url, init);
  const text = await res.text();
  let data: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const msg = data?.error?.message || data?.error || data?.raw || res.statusText;
    throw new Error(`${label} (${res.status}): ${typeof msg === "string" ? msg : JSON.stringify(msg)}`);
  }
  return data;
}

function businessContext(cfg: Config) {
  const parts = [];
  if (cfg.BUSINESS_NAME) parts.push(`Empresa: ${cfg.BUSINESS_NAME}.`);
  if (cfg.BUSINESS_DESCRIPTION) parts.push(`Contexto do negócio: ${cfg.BUSINESS_DESCRIPTION}`);
  return parts.join("\n");
}

// Modelo de texto mais avançado que a chave da OpenAI enxerga (ex.: gpt-6.3…), para os Especialistas IA.
// Ignora versões mini/nano/áudio/realtime/imagem/pesquisa. Guarda por 1 hora.
const textModelCache = new Map<string, { at: number; id: string }>();
export async function openaiBestTextModel(key: string): Promise<string> {
  const k = key.slice(-12); const c = textModelCache.get(k);
  if (c && Date.now() - c.at < 3600_000) return c.id;
  let id = "";
  try {
    const r = await fetch(`${process.env.DRB_TEST_OPENAI_URL || "https://api.openai.com"}/v1/models`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(8000) });
    const d: any = await r.json().catch(() => ({})); // eslint-disable-line @typescript-eslint/no-explicit-any
    const ids: string[] = (d.data ?? []).map((m: { id: string }) => m.id)
      .filter((x: string) => /^gpt-\d/.test(x) && !/mini|nano|audio|realtime|image|search|transcribe|tts|codex|oss|instruct|pro\b|-pro|deep-research|embedding|moderation|\d{4}-\d{2}-\d{2}/.test(x));
    const ver = (x: string) => parseFloat(/^gpt-(\d+(?:\.\d+)?)/.exec(x)?.[1] ?? "0");
    ids.sort((a, b) => ver(b) - ver(a) || a.length - b.length);
    id = ids[0] ?? "";
  } catch { /* sem lista: usa o modelo padrão */ }
  textModelCache.set(k, { at: Date.now(), id });
  return id;
}

async function openaiText(cfg: Config, o: TextOpts) {
  if (!cfg.OPENAI_API_KEY) throw new Error("OpenAI: cadastre a OpenAI API Key em Configurações.");
  // Especialistas: modelo escolhido em Configurações ou o mais avançado da conta; se falhar, volta ao modelo padrão
  if (o.pro) {
    const best = cfg.SPECIALIST_MODEL?.trim() || (await openaiBestTextModel(cfg.OPENAI_API_KEY));
    if (best && best !== (cfg.OPENAI_TEXT_MODEL || "gpt-4o")) {
      try { return await openaiChat(cfg, o, best, false); } catch (e) { console.warn("[ai] modelo avançado falhou, usando o padrão:", (e as Error).message.slice(0, 200)); }
    }
  }
  // WhatsApp (follow-ups, resumos): modelo econômico; se falhar, volta ao padrão
  if (o.cheap) {
    try { return await openaiChat(cfg, o, cfg.WHATSAPP_MODEL?.trim() || "gpt-4o-mini", false); } catch (e) { console.warn("[ai] modelo econômico falhou, usando o padrão:", (e as Error).message.slice(0, 200)); }
  }
  return openaiChat(cfg, o, cfg.OPENAI_TEXT_MODEL || "gpt-4o", true);
}

async function openaiChat(cfg: Config, o: TextOpts, model: string, withTemp: boolean) {
  const messages = [] as { role: string; content: string }[];
  if (o.system) messages.push({ role: "system", content: o.system });
  messages.push({ role: "user", content: o.prompt });
  const data = await fetchJSON(
    `${process.env.DRB_TEST_OPENAI_URL || "https://api.openai.com"}/v1/chat/completions`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages,
        ...(withTemp ? { temperature: o.temperature ?? 0.7 } : {}),
        ...(o.json ? { response_format: { type: "json_object" } } : {}),
      }),
    },
    "OpenAI"
  );
  return String(data.choices?.[0]?.message?.content ?? "");
}

async function geminiText(cfg: Config, o: TextOpts) {
  if (!cfg.GEMINI_API_KEY) throw new Error("Gemini: cadastre a Google Gemini API Key em Configurações.");
  const model = cfg.GEMINI_TEXT_MODEL || "gemini-2.5-flash";
  const data = await fetchJSON(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "x-goog-api-key": cfg.GEMINI_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(o.system ? { systemInstruction: { parts: [{ text: o.system }] } } : {}),
        contents: [{ role: "user", parts: [{ text: o.prompt }] }],
        generationConfig: { temperature: o.temperature ?? 0.7, ...(o.json ? { responseMimeType: "application/json" } : {}) },
      }),
    },
    "Gemini"
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? "").join("");
}

// Usando a chave da Matriz? Então desconta créditos de IA do cliente (quem usa a própria chave não gasta)
const usesGlobal = (cfg: Config, key: string) => (cfg.__GLOBAL_USED || "").split(",").includes(key);

export async function generateText(o: TextOpts): Promise<string> {
  const cfg = await getConfig();
  const provider = (o.provider || cfg.AI_TEXT_PROVIDER || "openai") as Provider;
  const ctx = o.noBusiness ? "" : businessContext(cfg);
  const system = [o.system, ctx].filter(Boolean).join("\n\n");
  const global = usesGlobal(cfg, provider === "gemini" ? "GEMINI_API_KEY" : "OPENAI_API_KEY");
  const kind = o.pro ? "texto_pro" : "texto";
  if (global) await (await import("./credits")).assertCredits(kind);
  let out: string;
  try { out = await (provider === "gemini" ? geminiText(cfg, { ...o, system }) : openaiText(cfg, { ...o, system })); }
  catch (e) {
    // uma IA sem saldo ou com a chave recusada: usa a outra, se tiver chave (o painel não para)
    const other: Provider = provider === "gemini" ? "openai" : "gemini";
    if (!isOutOfCredit(e) || !(other === "gemini" ? cfg.GEMINI_API_KEY : cfg.OPENAI_API_KEY)) throw e;
    console.warn(`[ia] ${provider} sem saldo, usando ${other}`);
    out = await (other === "gemini" ? geminiText(cfg, { ...o, system }) : openaiText(cfg, { ...o, system }));
  }
  if (global) await (await import("./credits")).chargeCredits(kind).catch((e) => console.warn("[creditos]", e?.message));
  return out;
}
export const isOutOfCredit = (e: unknown) => /\b(429|401|402|403)\b|quota|credit|billing|insufficient|exceeded|RESOURCE_EXHAUSTED|invalid.*key/i.test(String((e as Error)?.message ?? e));

// Programação (sites, apps, páginas e produtos do Pedro): feita pelo Claude quando houver a chave da Anthropic.
// Sem a chave, cai no modelo de texto mais avançado. Usa streaming para aguentar arquivos grandes.
export async function generateCode(o: { system: string; prompt: string; maxTokens?: number }): Promise<string> {
  const cfg = await getConfig();
  const key = cfg.ANTHROPIC_API_KEY;
  if (!key) return generateText({ system: o.system, prompt: o.prompt, temperature: 0.5, pro: true, noBusiness: true });
  const global = usesGlobal(cfg, "ANTHROPIC_API_KEY");
  if (global) await (await import("./credits")).assertCredits("codigo");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: cfg.ANTHROPIC_MODEL || "claude-opus-5-5", max_tokens: o.maxTokens ?? 32000, system: o.system, messages: [{ role: "user", content: o.prompt }], stream: true }),
    signal: AbortSignal.timeout(15 * 60_000),
  });
  if (!res.ok || !res.body) {
    const t = await res.text().catch(() => "");
    let msg = t.slice(0, 300); try { msg = JSON.parse(t)?.error?.message ?? msg; } catch { /* texto */ }
    throw new Error(`Claude: ${res.status} ${msg}`);
  }
  const reader = res.body.getReader(); const dec = new TextDecoder();
  let buf = "", out = "", stop = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      try {
        const ev = JSON.parse(line.slice(5));
        if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") out += ev.delta.text;
        else if (ev.type === "message_delta" && ev.delta?.stop_reason) stop = ev.delta.stop_reason;
        else if (ev.type === "error") throw new Error(`Claude: ${ev.error?.message ?? "erro"}`);
      } catch (e) { if ((e as Error).message.startsWith("Claude:")) throw e; }
    }
  }
  if (!out.trim()) throw new Error("O Claude não devolveu o código. Tente de novo.");
  if (stop === "max_tokens") console.warn("[claude] resposta cortada no limite de tokens");
  if (global) await (await import("./credits")).chargeCredits("codigo").catch((e) => console.warn("[creditos]", e?.message));
  return out;
}

export async function generateJSON<T>(o: Omit<TextOpts, "json">): Promise<T> {
  const text = await generateText({ ...o, json: true });
  const clean = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  try {
    return JSON.parse(clean) as T;
  } catch {
    const m = clean.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]) as T;
    throw new Error("A IA não retornou um JSON válido. Tente novamente.");
  }
}

export type GeneratedImage = { base64: string; mimeType: string };

// Modelos de imagem que a chave da OpenAI enxerga, do mais novo para o mais antigo
// (a OpenAI troca os nomes com frequência: gpt-image-1 → 1.5 → 2.x…). Guarda por 1 hora.
const imgModelCache = new Map<string, { at: number; list: string[] }>();
export async function openaiImageModels(key: string, pref?: string, economy = true) {
  const k = key.slice(-12);
  let list = imgModelCache.get(k)?.at && Date.now() - imgModelCache.get(k)!.at < 3600_000 ? imgModelCache.get(k)!.list : null;
  if (!list) {
    try {
      const r = await fetch(`${process.env.DRB_TEST_OPENAI_URL || "https://api.openai.com"}/v1/models`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(8000) });
      const d: any = await r.json().catch(() => ({})); // eslint-disable-line @typescript-eslint/no-explicit-any
      const ids: string[] = (d.data ?? []).map((m: { id: string }) => m.id).filter((id: string) => /^(gpt-image|chatgpt-image|dall-e-3)/.test(id));
      const ver = (id: string) => { const m = /(\d+(?:\.\d+)?)/.exec(id.replace(/^dall-e-3/, "dall-e-0")); return m ? parseFloat(m[1]) : 0; };
      ids.sort((a, b) => ver(b) - ver(a) || Number(a.includes("mini")) - Number(b.includes("mini")) || a.length - b.length);
      list = ids;
      if (ids.length) imgModelCache.set(k, { at: Date.now(), list: ids });
    } catch { list = []; }
  }
  // Econômico (padrão): as versões "mini" primeiro, que custam bem menos por imagem
  const all = [...(list ?? []), "gpt-image-1.5", "gpt-image-1", "gpt-image-1-mini", "dall-e-3"];
  const ordered = economy ? [...all.filter((x) => x.includes("mini")), ...all.filter((x) => !x.includes("mini"))] : all;
  return [...new Set([pref?.trim(), ...ordered].filter((x): x is string => !!x && !x.startsWith("dall-e-2")))].slice(0, 6);
}

async function openaiImage(cfg: Config, prompt: string): Promise<GeneratedImage> {
  if (!cfg.OPENAI_API_KEY) throw new Error("OpenAI: cadastre a OpenAI API Key em Configurações.");
  // Modelo escolhido em Configurações (se houver) e depois os que a chave enxerga, do mais novo ao mais antigo
  const pref = cfg.OPENAI_IMAGE_MODEL && cfg.OPENAI_IMAGE_MODEL !== "gpt-image-1" ? cfg.OPENAI_IMAGE_MODEL : "";
  const tries = await openaiImageModels(cfg.OPENAI_API_KEY, pref, cfg.OPENAI_IMAGE_ECONOMY !== "0");
  const errs: string[] = [];
  for (const m of tries) {
    try { return await openaiImageModel(cfg, prompt, m); } catch (e) {
      const msg = String((e as Error)?.message ?? e);
      errs.push(`${m}: ${msg.slice(0, 220)}`);
      if (!/does not exist|not found|verified|403|404|access|permission|invalid model|deprecated|not supported|unsupported|retired/i.test(msg)) break;
    }
  }
  throw new Error(errs.join(" · "));
}

async function openaiImageModel(cfg: Config, prompt: string, model: string): Promise<GeneratedImage> {
  try { return await openaiImageModelRaw(cfg, prompt, model, true); }
  catch (e) { if (/param|unknown|unrecognized|invalid value|quality/i.test(String((e as Error).message))) return openaiImageModelRaw(cfg, prompt, model, false); throw e; }
}

async function openaiImageModelRaw(cfg: Config, prompt: string, model: string, extras: boolean): Promise<GeneratedImage> {
  const data = await fetchJSON(
    "https://api.openai.com/v1/images/generations",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        prompt,
        size: "1024x1024",
        n: 1,
        ...(model.startsWith("dall-e") || !extras ? {} : { quality: "medium" }),
      }),
    },
    "OpenAI Imagem"
  );
  let b64 = data.data?.[0]?.b64_json;
  // DALL-E devolve um link da imagem: baixamos e convertemos
  if (!b64 && data.data?.[0]?.url) b64 = Buffer.from(await (await fetch(data.data[0].url)).arrayBuffer()).toString("base64");
  if (!b64) throw new Error("OpenAI não retornou imagem.");
  return { base64: b64, mimeType: "image/png" };
}

// Google: tenta o modelo configurado e depois todos os modelos de imagem que a chave enxerga
// (a lista muda com o tempo e com o plano da conta; alguns têm cota no plano gratuito, outros não)
async function geminiImage(cfg: Config, prompt: string): Promise<GeneratedImage> {
  if (!cfg.GEMINI_API_KEY) throw new Error("Gemini: cadastre a Google Gemini API Key em Configurações.");
  const headers = { "x-goog-api-key": cfg.GEMINI_API_KEY, "Content-Type": "application/json" };
  let listed: string[] = [];
  try {
    const r = await fetchJSON(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200`, { headers }, "Gemini modelos");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    listed = (r.models ?? []).map((m: any) => String(m.name ?? "").replace(/^models\//, "")).filter((n: string) => /image|imagen/i.test(n) && !/edit|upscale|segment/i.test(n));
  } catch { /* sem lista: usa os conhecidos */ }
  const known = ["gemini-2.5-flash-image", "gemini-2.0-flash-preview-image-generation", "gemini-2.0-flash-exp-image-generation", "gemini-2.0-flash-exp", "imagen-4.0-fast-generate-001", "imagen-4.0-generate-001", "imagen-3.0-generate-002"];
  // Os "flash" (mais baratos, com cota gratuita quando existe) primeiro; Imagen por último
  const rank = (m: string) => (m.startsWith("imagen") ? 2 : /flash/.test(m) ? 0 : 1);
  const models = [cfg.GEMINI_IMAGE_MODEL, ...[...listed, ...known].sort((x, y) => rank(x) - rank(y))].filter((m, i, arr): m is string => !!m && arr.indexOf(m) === i).slice(0, 10);
  const errs: string[] = [];
  for (const model of models) {
    try {
      if (model.startsWith("imagen")) {
        const data = await fetchJSON(`https://generativelanguage.googleapis.com/v1beta/models/${model}:predict`, { method: "POST", headers, body: JSON.stringify({ instances: [{ prompt }], parameters: { sampleCount: 1, aspectRatio: "1:1" } }) }, "Imagen");
        const p = data.predictions?.[0];
        if (p?.bytesBase64Encoded) return { base64: p.bytesBase64Encoded, mimeType: p.mimeType || "image/png" };
        throw new Error("não retornou imagem");
      }
      const data = await fetchJSON(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ["IMAGE", "TEXT"] } }) }, "Gemini Imagem");
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const part = (data.candidates?.[0]?.content?.parts ?? []).find((x: any) => x.inlineData);
      if (part) return { base64: part.inlineData.data, mimeType: part.inlineData.mimeType || "image/png" };
      throw new Error("não retornou imagem");
    } catch (e) {
      const msg = String((e as Error)?.message ?? e);
      errs.push(`${model}: ${/429|quota/i.test(msg) ? "sem cota no plano gratuito" : /404|not found|not supported/i.test(msg) ? "não disponível" : msg.slice(0, 160)}`);
      if (/401|403|API key not valid|permission/i.test(msg) && !/quota/i.test(msg)) break;
    }
  }
  throw new Error(errs.join(" · "));
}

export async function generateImage(prompt: string, provider?: Provider): Promise<GeneratedImage> {
  const cfg = await getConfig();
  const p = (provider || cfg.AI_IMAGE_PROVIDER || "openai") as Provider;
  const order: Provider[] = p === "gemini" ? ["gemini", "openai"] : ["openai", "gemini"];
  const errs: string[] = [];
  for (const prov of provider ? [p] : order) {
    if (prov === "openai" && !cfg.OPENAI_API_KEY && !provider) { errs.push("ChatGPT: sem chave cadastrada"); continue; }
    if (prov === "gemini" && !cfg.GEMINI_API_KEY && !provider) { errs.push("Google: sem chave cadastrada"); continue; }
    const global = usesGlobal(cfg, prov === "gemini" ? "GEMINI_API_KEY" : "OPENAI_API_KEY");
    if (global) await (await import("./credits")).assertCredits("imagem");
    try {
      const img = prov === "gemini" ? await geminiImage(cfg, prompt) : await openaiImage(cfg, prompt);
      if (global) await (await import("./credits")).chargeCredits("imagem").catch((e) => console.warn("[creditos]", e?.message));
      return img;
    }
    catch (e) { errs.push(`${prov === "gemini" ? "Google" : "ChatGPT"}: ${e instanceof Error ? e.message : e}`); }
  }
  throw new Error(errs.join(" | "));
}

export async function testProvider(provider: Provider) {
  const out = await generateText({ provider, prompt: "Responda apenas com a palavra OK.", temperature: 0 });
  return out.trim().slice(0, 60);
}

// Transcrição de áudio (mensagens de voz dos pacientes / comandos de voz)
// Transcrição com o tempo de CADA PALAVRA (legenda palavra por palavra). Precisa da chave da OpenAI (Whisper).
export async function transcribeWords(audio: Buffer, durationSec: number): Promise<{ w: string; start: number; end: number }[]> {
  const cfg = await getConfig();
  if (cfg.OPENAI_API_KEY) {
    if (usesGlobal(cfg, "OPENAI_API_KEY")) { const c = await import("./credits"); await c.assertCredits("audio"); await c.chargeCredits("audio").catch(() => {}); }
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(audio)], { type: "audio/mpeg" }), "audio.mp3");
    form.append("model", "whisper-1");
    form.append("language", "pt");
    form.append("response_format", "verbose_json");
    form.append("timestamp_granularities[]", "word");
    form.append("timestamp_granularities[]", "segment");
    try {
      const data = await fetchJSON("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}` }, body: form }, "Transcrição");
      const words = (data.words ?? []) as { word: string; start: number; end: number }[];
      if (words.length) return words.map((x) => ({ w: String(x.word).trim(), start: Number(x.start), end: Number(x.end) })).filter((x) => x.w);
    } catch (e) { if (!cfg.GEMINI_API_KEY || !isOutOfCredit(e)) throw e; return spread(await transcribeAudio(audio.toString("base64"), "audio/mpeg"), durationSec); }
  }
  // sem tempo por palavra: espalha as palavras de cada frase pelo tempo da frase
  const segs = await transcribeSegments(audio, durationSec);
  return segs.flatMap((sg) => { const ws = sg.text.split(/\s+/).filter(Boolean); const per = (sg.end - sg.start) / Math.max(1, ws.length); return ws.map((w, i) => ({ w, start: sg.start + i * per, end: sg.start + (i + 1) * per })); });
}

// "Cérebro" escolhido pelo cliente para decidir algo e devolver JSON: Claude, ChatGPT ou Gemini (auto = o melhor que tiver chave)
export type Brain = "auto" | "claude" | "gpt" | "gemini";
export async function brainJSON<T>(brain: Brain, o: { system: string; prompt: string }): Promise<{ data: T; used: string }> {
  const cfg = await getConfig();
  // a escolhida primeiro; se estiver sem saldo/chave, as outras que tiverem chave
  const has = { claude: Boolean(cfg.ANTHROPIC_API_KEY), gpt: Boolean(cfg.OPENAI_API_KEY), gemini: Boolean(cfg.GEMINI_API_KEY) };
  const order = (brain === "auto" ? ["claude", "gpt", "gemini"] : [brain, ...["claude", "gpt", "gemini"].filter((b) => b !== brain)]) as ("claude" | "gpt" | "gemini")[];
  const list = order.filter((b, i) => (i === 0 && brain !== "auto") || has[b]);
  const errs: string[] = [];
  for (const b of list) {
    try { return await brainOnce<T>(b, cfg, o); }
    catch (e) { errs.push((e as Error).message); if (!isOutOfCredit(e) && !/não devolveu|cadastre/i.test((e as Error).message)) throw e; }
  }
  throw new Error(errs.join(" | ") || "Nenhuma IA com chave cadastrada.");
}
// Ilustração desenhada pelo Claude (SVG → PNG). Não precisa de gerador de imagem: o Claude "desenha" em código.
export async function claudeIllustration(desc: string, w = 1080, h = 1920, accent = "#ff8a3d"): Promise<Buffer> {
  const cfg = await getConfig();
  if (!cfg.ANTHROPIC_API_KEY) throw new Error("Para o Claude desenhar as cenas, cadastre a chave da Anthropic em Configurações.");
  if (usesGlobal(cfg, "ANTHROPIC_API_KEY")) { const c = await import("./credits"); await c.assertCredits("texto_pro"); await c.chargeCredits("texto_pro").catch(() => {}); }
  const data = await fetchJSON("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": cfg.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: cfg.ANTHROPIC_MODEL || "claude-opus-5-5", max_tokens: 12000,
      system: `Você é um ilustrador de anúncios para Reels. Desenhe UMA cena em SVG puro, viewBox="0 0 ${w} ${h}", width="${w}" height="${h}". Estilo: ilustração flat moderna e premium, com profundidade (gradientes, sombras suaves, luz), cores vivas combinando com ${accent}, fundo preenchendo a tela inteira. Pessoas e objetos simples e bonitos, bem desenhados. PROIBIDO: qualquer texto ou letra, <text>, fontes, <image>, links externos, scripts. Deixe o terço de cima e a faixa de baixo mais calmos (vão receber texto). Responda SOMENTE com o código <svg>...</svg>.`,
      messages: [{ role: "user", content: `Cena: ${desc}` }] }),
    signal: AbortSignal.timeout(5 * 60_000),
  }, "Claude");
  const txt = ((data.content ?? []) as { text?: string }[]).map((c) => c.text ?? "").join("");
  const m = txt.match(/<svg[\s\S]*<\/svg>/i);
  if (!m) throw new Error("O Claude não devolveu o desenho.");
  const svg = m[0].replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<(image|text|foreignObject)\b[\s\S]*?(\/>|<\/\1>)/gi, "").replace(/(href|xlink:href)="(?!#)[^"]*"/gi, "");
  const sharp = (await import("sharp")).default;
  return sharp(Buffer.from(svg)).resize(w, h, { fit: "cover" }).jpeg({ quality: 90 }).toBuffer();
}
// Fundo de reserva (sem nenhuma IA): gradiente com formas, para o vídeo sair mesmo assim
export async function fallbackBackground(i: number, w = 1080, h = 1920, accent = "#ff8a3d"): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const pal = [["#1e1b4b", "#7c3aed"], ["#0f172a", "#0ea5e9"], ["#1c1917", accent], ["#022c22", "#10b981"]][i % 4];
  const svg = `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${pal[0]}"/><stop offset="1" stop-color="${pal[1]}"/></linearGradient><radialGradient id="r"><stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="${w * 0.8}" cy="${h * 0.25}" r="${w * 0.55}" fill="url(#r)"/><circle cx="${w * 0.15}" cy="${h * 0.75}" r="${w * 0.4}" fill="url(#r)"/></svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer();
}
async function brainOnce<T>(pick: "claude" | "gpt" | "gemini", cfg: Config, o: { system: string; prompt: string }): Promise<{ data: T; used: string }> {
  if (pick === "claude") {
    if (!cfg.ANTHROPIC_API_KEY) throw new Error("Para usar o Claude, cadastre a chave da Anthropic em Configurações (ou escolha ChatGPT ou Gemini).");
    if (usesGlobal(cfg, "ANTHROPIC_API_KEY")) { const c = await import("./credits"); await c.assertCredits("texto_pro"); await c.chargeCredits("texto_pro").catch(() => {}); }
    const data = await fetchJSON("https://api.anthropic.com/v1/messages", {
      method: "POST", headers: { "x-api-key": cfg.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: cfg.ANTHROPIC_MODEL || "claude-opus-5-5", max_tokens: 8000, system: o.system + "\nResponda SOMENTE com o JSON, sem texto antes ou depois.", messages: [{ role: "user", content: o.prompt }] }),
    }, "Claude");
    const txt = ((data.content ?? []) as { type: string; text?: string }[]).map((c) => c.text ?? "").join("");
    const m = txt.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("O Claude não devolveu o plano da edição. Tente de novo.");
    return { data: JSON.parse(m[0]) as T, used: "Claude" };
  }
  const data = await generateJSON<T>({ system: o.system, prompt: o.prompt, provider: pick === "gpt" ? "openai" : "gemini", pro: true, noBusiness: true, temperature: 0.6 });
  return { data, used: pick === "gpt" ? "ChatGPT" : "Gemini" };
}
// Transcrição com o tempo de cada frase (para legenda de vídeo). Sem OpenAI: divide o texto pelo tempo do áudio.
export async function transcribeSegments(audio: Buffer, durationSec: number): Promise<{ start: number; end: number; text: string }[]> {
  const cfg = await getConfig();
  if (cfg.OPENAI_API_KEY) {
    if (usesGlobal(cfg, "OPENAI_API_KEY")) { const c = await import("./credits"); await c.assertCredits("audio"); await c.chargeCredits("audio").catch(() => {}); }
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(audio)], { type: "audio/mpeg" }), "audio.mp3");
    form.append("model", "whisper-1");
    form.append("language", "pt");
    form.append("response_format", "verbose_json");
    form.append("timestamp_granularities[]", "segment");
    try {
      const data = await fetchJSON("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}` }, body: form }, "Transcrição");
      const segs = (data.segments ?? []) as { start: number; end: number; text: string }[];
      if (segs.length) return segs.map((x) => ({ start: Number(x.start), end: Number(x.end), text: String(x.text ?? "").trim() }));
      return data.text ? [{ start: 0, end: durationSec, text: String(data.text) }] : [];
    } catch (e) { if (!cfg.GEMINI_API_KEY || !isOutOfCredit(e)) throw e; }
  }
  const text = await transcribeAudio(audio.toString("base64"), "audio/mpeg");
  const words = text.split(/\s+/).filter(Boolean); if (!words.length) return [];
  const n = Math.max(1, Math.ceil(words.length / 8)); const per = durationSec / n;
  return Array.from({ length: n }, (_, i) => ({ start: i * per, end: (i + 1) * per, text: words.slice(i * 8, (i + 1) * 8).join(" ") }));
}
// Sem tempo por palavra: espalha as palavras pelo tempo do áudio, pulando os silêncios entre frases
function spread(text: string, dur: number) {
  const ws = text.split(/\s+/).filter(Boolean); const per = dur / Math.max(1, ws.length);
  return ws.map((w, i) => ({ w, start: i * per, end: (i + 1) * per }));
}
export async function transcribeAudio(base64: string, mimeType = "audio/ogg"): Promise<string> {
  const cfg = await getConfig();
  if (usesGlobal(cfg, cfg.OPENAI_API_KEY ? "OPENAI_API_KEY" : "GEMINI_API_KEY")) { const c = await import("./credits"); await c.assertCredits("audio"); await c.chargeCredits("audio").catch(() => {}); }
  const bytes = Buffer.from(base64, "base64");
  if (cfg.OPENAI_API_KEY) {
    const form = new FormData();
    const ext = mimeType.includes("webm") ? "webm" : mimeType.includes("mp4") || mimeType.includes("m4a") ? "m4a" : mimeType.includes("mpeg") || mimeType.includes("mp3") ? "mp3" : "ogg";
    form.append("file", new Blob([new Uint8Array(bytes)], { type: mimeType }), `audio.${ext}`);
    form.append("model", "gpt-4o-mini-transcribe");
    form.append("language", "pt");
    try {
      const data = await fetchJSON("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}` }, body: form }, "Transcrição");
      return String(data.text ?? "").trim();
    } catch (e) { if (!cfg.GEMINI_API_KEY || !isOutOfCredit(e)) throw e; }
  }
  if (cfg.GEMINI_API_KEY) {
    const model = cfg.GEMINI_TEXT_MODEL || "gemini-2.5-flash";
    const data = await fetchJSON(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "x-goog-api-key": cfg.GEMINI_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: "Transcreva exatamente este áudio em português. Responda só com a transcrição." }, { inlineData: { mimeType: mimeType.split(";")[0], data: base64 } }] }] }),
      },
      "Transcrição Gemini"
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (data.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? "").join("").trim();
  }
  throw new Error("Transcrição de áudio: configure uma chave OpenAI ou Gemini.");
}
