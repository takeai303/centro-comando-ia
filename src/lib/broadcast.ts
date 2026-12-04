// Disparo em massa no WhatsApp (Evolution API) com fila no banco, intervalo aleatório e variação por ChatGPT (anti-banimento).
import { prisma, logActivity } from "./db";
import { currentOrgId, withOrg, withSystem } from "./context";
import { getConfig } from "./settings";
import { sendText, sendAudio } from "./whatsapp";
import { generateSpeech } from "./elevenlabs";
import { normalizePhone } from "./prospect";

export const ANTI_BAN_PROMPT =
  "Reescreva esta mensagem de WhatsApp de forma natural, cordial e persuasiva mantendo exatamente a mesma oferta e links, mas variando a saudação e a estrutura das palavras para que nenhuma mensagem seja idêntica à anterior. Retorne apenas o texto final.";

const firstName = (n: string) => (n || "").trim().split(/\s+/)[0] ?? "";
export const fillName = (t: string, name: string) => t.replace(/\{nome\}/gi, firstName(name)).replace(/\s+([,!.?])/g, "$1").replace(/Olá\s*,/g, "Olá,");

// ChatGPT (gpt-4o-mini) reescreve a mensagem para cada contato
export async function varyMessage(text: string, previous?: string) {
  const cfg = await getConfig();
  if (!cfg.OPENAI_API_KEY) throw new Error("Variação com ChatGPT: cadastre a OpenAI API Key em Configurações de IA.");
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 1,
      messages: [
        { role: "system", content: ANTI_BAN_PROMPT },
        { role: "user", content: previous ? `${text}\n\n(Mensagem anterior enviada, para NÃO repetir igual: ${previous})` : text },
      ],
    }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`ChatGPT: ${data.error?.message ?? res.statusText}`);
  const out = String(data.choices?.[0]?.message?.content ?? "").trim().replace(/^["“]|["”]$/g, "");
  return out || text;
}

export type CampaignInput = { name?: string; message: string; useAi?: boolean; audioText?: string; minDelay?: number; maxDelay?: number; recipients: { name?: string; phone: string }[] };

export async function createCampaign(b: CampaignInput) {
  const organizationId = currentOrgId();
  if (!b.message?.trim() && !b.audioText?.trim()) throw new Error("Escreva a mensagem base (ou o texto do áudio).");
  const seen = new Set<string>();
  const recipients = (b.recipients ?? []).map((r) => ({ name: String(r.name ?? "").slice(0, 120), phone: normalizePhone(r.phone) })).filter((r) => r.phone && !seen.has(r.phone) && seen.add(r.phone)) as { name: string; phone: string }[];
  if (!recipients.length) throw new Error("Selecione pelo menos um contato com telefone válido.");
  if (recipients.length > 5000) throw new Error("Máximo de 5.000 contatos por campanha.");
  const minDelay = Math.max(10, Math.round(Number(b.minDelay ?? 35)));
  const maxDelay = Math.max(minDelay, Math.round(Number(b.maxDelay ?? 90)));
  const c = await prisma.broadcastCampaign.create({
    data: { organizationId, name: b.name?.trim() || `Campanha ${new Date().toLocaleDateString("pt-BR")}`, message: b.message ?? "", useAi: b.useAi !== false, audioText: b.audioText ?? "", minDelay, maxDelay },
  });
  await prisma.broadcastItem.createMany({ data: recipients.map((r, i) => ({ organizationId, campaignId: c.id, position: i, name: r.name, phone: r.phone })) });
  return c;
}

const rand = (min: number, max: number) => Math.round((min + Math.random() * (max - min)) * 1000);

// Envia no máximo 1 mensagem da campanha, se já chegou a hora. Seguro contra chamadas simultâneas (cron + navegador).
export async function tickCampaign(campaignId: string) {
  const now = new Date();
  const c = await prisma.broadcastCampaign.findUnique({ where: { id: campaignId } });
  if (!c || c.status !== "running") return { sent: false, reason: c?.status ?? "missing" };
  const claim = await prisma.broadcastCampaign.updateMany({
    where: { id: c.id, status: "running", OR: [{ nextSendAt: null }, { nextSendAt: { lte: now } }] },
    data: { nextSendAt: new Date(now.getTime() + rand(c.minDelay, c.maxDelay)) },
  });
  if (claim.count !== 1) return { sent: false, reason: "waiting", nextSendAt: c.nextSendAt };
  const item = await prisma.broadcastItem.findFirst({ where: { campaignId: c.id, status: "PENDING" }, orderBy: { position: "asc" } });
  if (!item) {
    await prisma.broadcastCampaign.update({ where: { id: c.id }, data: { status: "done", nextSendAt: null } });
    await logActivity("prospeccao", `Disparo concluído: ${c.name}`);
    return { sent: false, reason: "done" };
  }
  try {
    let text = "";
    if (c.message.trim()) {
      const base = fillName(c.message, item.name);
      if (c.useAi) {
        const prev = await prisma.broadcastItem.findFirst({ where: { campaignId: c.id, status: "SENT" }, orderBy: { sentAt: "desc" }, select: { text: true } });
        text = await varyMessage(base, prev?.text).catch(() => base);
      } else text = base;
      await sendText(item.phone, text);
    }
    if (c.audioText.trim()) {
      const personal = /\{nome\}/i.test(c.audioText);
      let b64 = personal ? null : c.audioBase64;
      if (!b64) {
        b64 = (await generateSpeech(fillName(c.audioText, item.name), c.organizationId)).toString("base64");
        if (!personal) await prisma.broadcastCampaign.update({ where: { id: c.id }, data: { audioBase64: b64 } });
      }
      await sendAudio(item.phone, b64);
      if (!text) text = `🎤 Áudio: ${fillName(c.audioText, item.name)}`;
    }
    await prisma.broadcastItem.update({ where: { id: item.id }, data: { status: "SENT", text, sentAt: new Date(), error: null } });
    return { sent: true, itemId: item.id };
  } catch (e) {
    const msg = (e as Error).message.slice(0, 300);
    await prisma.broadcastItem.update({ where: { id: item.id }, data: { status: "ERROR", error: msg } });
    // WhatsApp desconectado/sem configuração, ou 3 erros seguidos: pausa para não queimar a lista inteira
    const last = await prisma.broadcastItem.findMany({ where: { campaignId: c.id, status: { in: ["SENT", "ERROR"] } }, orderBy: { position: "desc" }, take: 3, select: { status: true } });
    if (/conect|connection|instance|inst[âa]ncia|close|habilit|evolution|whatsapp/i.test(msg) || (last.length === 3 && last.every((x) => x.status === "ERROR"))) {
      await prisma.broadcastCampaign.update({ where: { id: c.id }, data: { status: "paused" } });
    }
    return { sent: false, reason: "error", error: msg };
  }
}

// Chamado pela função agendada (a cada minuto) para todas as organizações
export async function runBroadcasts() {
  const due = await withSystem(() => prisma.broadcastCampaign.findMany({ where: { status: "running", OR: [{ nextSendAt: null }, { nextSendAt: { lte: new Date() } }] }, select: { id: true, organizationId: true }, take: 50 }));
  const results = [];
  for (const c of due) results.push(await withOrg(c.organizationId, () => tickCampaign(c.id)).catch((e) => ({ sent: false, error: (e as Error).message })));
  return { campaigns: due.length, sent: results.filter((r) => r.sent).length };
}
