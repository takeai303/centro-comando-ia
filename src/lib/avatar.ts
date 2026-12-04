// Rosto realista da Secretária IA: gerado pela OpenAI (Responses API em segundo plano, para não estourar
// o tempo limite das funções) ou enviado pelo cliente. A boca é localizada por visão para animar a fala.
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { getConfig, saveSettings, requireKeys } from "./settings";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const AVATAR_PROMPT =
  "Ultra-realistic cinematic portrait photo of a fictional friendly Brazilian woman in her early 30s working as a futuristic AI executive assistant. " +
  "Front-facing, looking straight at the camera, face centered and filling most of the frame (head and top of shoulders), neutral warm expression, lips closed. " +
  "The right half of her face gradually blends into a glowing cyan holographic circuit-board pattern with thin light lines and small nodes. " +
  "Deep navy blue / black background with soft blue particle network and light streaks, cyan rim light, premium tech aesthetic, sharp focus, no text, no logos.";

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
      tools: [{ type: "image_generation", size: "1024x1024", quality: "medium" }],
      tool_choice: { type: "image_generation" },
    }),
  });
  await saveSettings({ SECRETARY_AVATAR_JOB: r.id });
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
  const img = await prisma.storedImage.create({ data: { organizationId: currentOrgId(), data: base64, mimeType: mime, prompt: "Rosto da Secretária IA" } });
  const mouth = await detectMouth(base64, mime).catch(() => ({ x: 0.5, y: 0.66, w: 0.12, chin: 0.8 }));
  await saveSettings({ SECRETARY_AVATAR_ID: img.id, SECRETARY_AVATAR_MOUTH: JSON.stringify(mouth), SECRETARY_AVATAR_JOB: "" });
  return { id: img.id, mouth };
}

export async function avatarStatus() {
  const cfg = await getConfig();
  if (cfg.SECRETARY_AVATAR_ID) {
    let mouth = { x: 0.5, y: 0.66, w: 0.12, chin: 0.8 };
    try { mouth = { ...mouth, ...JSON.parse(cfg.SECRETARY_AVATAR_MOUTH || "{}") }; } catch { /* padrão */ }
    return { status: "ready" as const, url: `/api/images/${cfg.SECRETARY_AVATAR_ID}`, mouth };
  }
  if (!cfg.SECRETARY_AVATAR_JOB) return { status: "none" as const, canGenerate: Boolean(cfg.OPENAI_API_KEY) };
  const r = await openai(`/responses/${cfg.SECRETARY_AVATAR_JOB}`);
  if (r.status === "completed") {
    const call = (r.output ?? []).find((o: any) => o.type === "image_generation_call" && o.result);
    if (!call) { await saveSettings({ SECRETARY_AVATAR_JOB: "" }); throw new Error("A OpenAI não retornou a imagem. Tente gerar de novo."); }
    const saved = await saveAvatar(call.result, "image/png");
    return { status: "ready" as const, url: `/api/images/${saved.id}`, mouth: saved.mouth };
  }
  if (r.status === "failed" || r.status === "cancelled" || r.status === "incomplete") {
    await saveSettings({ SECRETARY_AVATAR_JOB: "" });
    throw new Error(`Geração do rosto falhou: ${r.error?.message ?? r.status}`);
  }
  return { status: "pending" as const };
}
