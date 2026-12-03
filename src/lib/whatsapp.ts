// WhatsApp via Evolution API centralizada (servidor e Global API Key do Super Admin).
// Cada clínica recebe uma instância exclusiva criada automaticamente.
import crypto from "node:crypto";
import { getConfig, getMasterConfig, saveSettings, appUrl } from "./settings";
import { currentOrgId } from "./context";
import { logActivity } from "./db";

/* eslint-disable @typescript-eslint/no-explicit-any */

const EVENTS = ["MESSAGES_UPSERT", "CONNECTION_UPDATE", "QRCODE_UPDATED"];

async function evoServer() {
  const m = await getMasterConfig();
  if (!m.EVOLUTION_API_URL || !m.EVOLUTION_API_KEY) {
    throw new Error("WhatsApp ainda não foi habilitado pelo administrador da plataforma.");
  }
  return { url: m.EVOLUTION_API_URL.replace(/\/+$/, ""), key: m.EVOLUTION_API_KEY };
}

async function evo(path: string, init: { method?: string; body?: unknown } = {}, allow404 = false) {
  const s = await evoServer();
  const res = await fetch(`${s.url}${path}`, {
    method: init.method ?? "GET",
    headers: { apikey: s.key, "Content-Type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!res.ok && !(allow404 && res.status === 404)) {
    const msg = data?.response?.message ?? data?.message ?? data?.error ?? data?.raw ?? res.statusText;
    const e = new Error(`Evolution API (HTTP ${res.status}): ${Array.isArray(msg) ? msg.flat().join("; ") : typeof msg === "string" ? msg : JSON.stringify(msg)}`);
    (e as any).status = res.status;
    throw e;
  }
  return { status: res.status, data };
}

export async function testEvolution() {
  const { data } = await evo("/instance/fetchInstances");
  const n = Array.isArray(data) ? data.length : 0;
  return `Evolution API conectada — ${n} instância(s) no servidor.`;
}

export function instanceNameFor(orgId: string) {
  return `drb_${orgId}`;
}

async function webhookUrl(req?: Request) {
  const cfg = await getConfig();
  let secret = cfg.WA_WEBHOOK_SECRET;
  if (!secret) {
    secret = crypto.randomBytes(18).toString("hex");
    await saveSettings({ WA_WEBHOOK_SECRET: secret });
  }
  return `${appUrl(req)}/api/webhooks/whatsapp?org=${currentOrgId()}&secret=${secret}`;
}

async function setWebhook(instance: string, url: string) {
  try {
    await evo(`/webhook/set/${instance}`, { method: "POST", body: { webhook: { enabled: true, url, byEvents: false, base64: true, events: EVENTS } } });
  } catch {
    // formato da Evolution v1
    await evo(`/webhook/set/${instance}`, { method: "POST", body: { enabled: true, url, webhook_by_events: false, webhook_base64: true, events: EVENTS } });
  }
}

// Cria (se preciso) a instância exclusiva da clínica e configura o webhook
export async function ensureInstance(req?: Request) {
  const instance = instanceNameFor(currentOrgId());
  const url = await webhookUrl(req);
  try {
    await evo("/instance/create", {
      method: "POST",
      body: { instanceName: instance, integration: "WHATSAPP-BAILEYS", qrcode: true, webhook: { url, byEvents: false, base64: true, events: EVENTS } },
    });
    await logActivity("whatsapp", "Instância de WhatsApp criada");
  } catch (e) {
    const status = (e as any).status;
    if (status !== 403 && status !== 409) throw e; // 403/409 = já existe
  }
  await setWebhook(instance, url);
  await saveSettings({ WA_INSTANCE: instance });
  return instance;
}

export type WaStatus = { state: "open" | "connecting" | "close" | "none"; qr?: string; pairingCode?: string; number?: string };

export async function getStatus(withQr: boolean): Promise<WaStatus> {
  const cfg = await getConfig();
  const instance = cfg.WA_INSTANCE;
  if (!instance) return { state: "none" };
  const { status, data } = await evo(`/instance/connectionState/${instance}`, {}, true);
  if (status === 404) return { state: "none" };
  const state = (data?.instance?.state ?? data?.state ?? "close") as WaStatus["state"];
  if (state === "open" || !withQr) return { state };
  const c = await evo(`/instance/connect/${instance}`);
  const qr: string | undefined = c.data?.base64 ?? c.data?.qrcode?.base64;
  return { state: state === "close" ? "connecting" : state, qr, pairingCode: c.data?.pairingCode ?? undefined };
}

export async function disconnect() {
  const cfg = await getConfig();
  if (!cfg.WA_INSTANCE) return;
  await evo(`/instance/logout/${cfg.WA_INSTANCE}`, { method: "DELETE" }, true).catch(() => {});
  await logActivity("whatsapp", "WhatsApp desconectado");
}

async function instanceOrThrow() {
  const cfg = await getConfig();
  if (!cfg.WA_INSTANCE) throw new Error("WhatsApp não conectado. Abra 'Conexão WhatsApp' e gere o QR Code.");
  return cfg.WA_INSTANCE;
}

export async function sendText(to: string, text: string): Promise<string | undefined> {
  const instance = await instanceOrThrow();
  const { data } = await evo(`/message/sendText/${instance}`, { method: "POST", body: { number: to, text } });
  return data?.key?.id;
}

export async function sendAudio(to: string, mp3Base64: string): Promise<string | undefined> {
  const instance = await instanceOrThrow();
  const { data } = await evo(`/message/sendWhatsAppAudio/${instance}`, { method: "POST", body: { number: to, audio: mp3Base64 } });
  return data?.key?.id;
}

export async function mediaBase64(messageId: string): Promise<string | null> {
  try {
    const instance = await instanceOrThrow();
    const { data } = await evo(`/chat/getBase64FromMediaMessage/${instance}`, { method: "POST", body: { message: { key: { id: messageId } }, convertToMp4: false } });
    return data?.base64 ?? null;
  } catch {
    return null;
  }
}
