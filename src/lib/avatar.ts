// Rosto realista da Secretária IA: gerado pela OpenAI (Responses API em segundo plano, para não estourar
// o tempo limite das funções) ou enviado pelo cliente. A boca é localizada por visão para animar a fala.
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { getConfig, saveSettings, requireKeys } from "./settings";

/* eslint-disable @typescript-eslint/no-explicit-any */
// Alfred: mordomo ORIGINAL (não é nenhum personagem conhecido), foto realista com fundo transparente
export const AVATAR_PROMPT =
  "Ultra-realistic photograph, head and upper torso portrait of a fictional distinguished gentleman butler in his late 50s (an original person, not any known character). " +
  "Full head of neatly combed salt-and-pepper hair, short well-groomed grey beard, warm confident subtle smile with lips closed, natural skin texture. " +
  "Wearing a charcoal three-piece suit with a light grey waistcoat, crisp white shirt and a black bow tie. Front-facing, looking straight at the camera, centered. " +
  "Soft natural studio lighting, true-to-life colors, sharp focus. Isolated on a fully transparent background: no background, no floor, no shadow, no text, no logos.";

async function openai(path: string, init: RequestInit = {}) {
  const cfg = await getConfig();
  requireKeys(cfg, ["OPENAI_API_KEY"], "OpenAI");
  const res = await fetch(`https://api.openai.com/v1${path}`, { ...init, headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`OpenAI: ${data.error?.message ?? res.statusText}`);
  return data;
}

export async function startAvatarGeneration() {
  const r = await openai("/responses", {
    method: "POST",
    body: JSON.stringify({
      model: "gpt-4o",
      background: true,
      input: `Gere exatamente esta imagem (não escreva texto): ${AVATAR_PROMPT}`,
      tools: [{ type: "image_generation", size: "1024x1536", quality: "high", background: "transparent", output_format: "png" }],
      tool_choice: { type: "image_generation" },
    }),
  });
  await saveSettings({ ALFRED_AVATAR_JOB: r.id });
  return r.id as string;
}

// Localiza a boca e o queixo (coordenadas de 0 a 1) para animar a fala
export async function detectMouth(base64: string, mime: string) {
  const d = await openai("/chat/completions", {
    method: "POST",
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [{
        role: "user",
        content: [
          { type: "text", text: "Localize no retrato o centro da boca (entre os lábios), a largura da boca e a ponta do queixo. Responda só em JSON: {\"mouth_x\":0-1,\"mouth_y\":0-1,\"mouth_w\":0-1,\"chin_y\":0-1} relativo à largura/altura da imagem. Se não houver rosto, use {\"mouth_x\":0.5,\"mouth_y\":0.66,\"mouth_w\":0.12,\"chin_y\":0.8}." },
          { type: "image_url", image_url: { url: `data:${mime};base64,${base64}`, detail: "low" } },
        ],
      }],
    }),
  });
  const j = JSON.parse(d.choices?.[0]?.message?.content ?? "{}");
  const n = (v: unknown, def: number) => (typeof v === "number" && v > 0 && v < 1 ? v : def);
  return { x: n(j.mouth_x, 0.5), y: n(j.mouth_y, 0.66), w: n(j.mouth_w, 0.12), chin: n(j.chin_y, 0.8) };
}

export async function saveAvatar(base64: string, mime: string) {
  const img = await prisma.storedImage.create({ data: { organizationId: currentOrgId(), data: base64, mimeType: mime, prompt: "Alfred – foto realista" } });
  const mouth = await detectMouth(base64, mime).catch(() => ({ x: 0.5, y: 0.66, w: 0.12, chin: 0.8 }));
  await saveSettings({ ALFRED_AVATAR_ID: img.id, ALFRED_AVATAR_MOUTH: JSON.stringify(mouth), ALFRED_AVATAR_JOB: "" });
  return { id: img.id, mouth };
}

export async function avatarStatus() {
  const cfg = await getConfig();
  if (cfg.ALFRED_AVATAR_ID) {
    let mouth = { x: 0.5, y: 0.66, w: 0.12, chin: 0.8 };
    try { mouth = { ...mouth, ...JSON.parse(cfg.ALFRED_AVATAR_MOUTH || "{}") }; } catch { /* padrão */ }
    return { status: "ready" as const, url: `/api/images/${cfg.ALFRED_AVATAR_ID}`, mouth };
  }
  if (!cfg.ALFRED_AVATAR_JOB) return { status: "none" as const, canGenerate: Boolean(cfg.OPENAI_API_KEY) };
  const r = await openai(`/responses/${cfg.ALFRED_AVATAR_JOB}`);
  if (r.status === "completed") {
    const call = (r.output ?? []).find((o: any) => o.type === "image_generation_call" && o.result);
    if (!call) { await saveSettings({ ALFRED_AVATAR_JOB: "" }); throw new Error("A OpenAI não retornou a imagem. Tente gerar de novo."); }
    const saved = await saveAvatar(call.result, "image/png");
    return { status: "ready" as const, url: `/api/images/${saved.id}`, mouth: saved.mouth };
  }
  if (r.status === "failed" || r.status === "cancelled" || r.status === "incomplete") {
    await saveSettings({ ALFRED_AVATAR_JOB: "" });
    throw new Error(`Geração do rosto falhou: ${r.error?.message ?? r.status}`);
  }
  return { status: "pending" as const };
}
