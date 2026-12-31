// WhatsApp via Evolution API centralizada (servidor e Global API Key do Super Admin).
// Cada clínica recebe uma instância exclusiva criada automaticamente.
import crypto from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { prisma } from "./db";
import { getConfig, getMasterConfig, saveSettings, appUrl } from "./settings";
import { currentOrgId } from "./context";
import { logActivity } from "./db";

/* eslint-disable @typescript-eslint/no-explicit-any */

const EVENTS = ["MESSAGES_UPSERT", "MESSAGES_UPDATE", "CONNECTION_UPDATE", "QRCODE_UPDATED"]; // MESSAGES_UPDATE: entregue / lida / ouvida (Quem visualizou)

// Conexões extras (até 4 números): cada uma pode ter servidor Evolution próprio (URL + API Key) e instância própria.
// Tudo que roda dentro de withConnection() usa essa conexão; fora dela continua usando a conexão principal.
type ConnCtx = { id: string; instance: string; url?: string; key?: string };
const connStore = new AsyncLocalStorage<ConnCtx>();
export const withConnection = <T,>(c: ConnCtx, fn: () => Promise<T>) => connStore.run(c, fn);
export const currentConnection = () => connStore.getStore();

async function evoServer() {
  const ov = connStore.getStore();
  if (ov?.url && ov?.key) return { url: ov.url.replace(/\/+$/, ""), key: ov.key };
  const m = await getMasterConfig();
  if (!m.EVOLUTION_API_URL || !m.EVOLUTION_API_KEY) {
    throw new Error("WhatsApp ainda não foi habilitado pelo administrador da plataforma.");
  }
  return { url: m.EVOLUTION_API_URL.replace(/\/+$/, ""), key: m.EVOLUTION_API_KEY };
}

// "Connection Closed": a sessão do WhatsApp caiu no servidor, mas o número continua pareado.
// Reinicia a instância (reconecta com a sessão salva, sem QR Code) e tenta de novo 1 vez.
const lastRestart = new Map<string, number>();
async function evo(path: string, init: { method?: string; body?: unknown } = {}, allow404 = false): Promise<{ status: number; data: any }> {
  try {
    return await evoOnce(path, init, allow404);
  } catch (e) {
    const instance = path.startsWith("/instance/") ? "" : decodeURIComponent(path.split("/")[3] ?? "").split("?")[0];
    if (!instance || !/connection closed/i.test((e as Error).message)) throw e;
    const last = lastRestart.get(instance) ?? 0;
    if (Date.now() - last > 60_000) {
      lastRestart.set(instance, Date.now());
      const s = await evoServer();
      for (const method of ["POST", "PUT"]) {
        const r = await fetch(`${s.url}/instance/restart/${encodeURIComponent(instance)}`, { method, headers: { apikey: s.key }, cache: "no-store" }).catch(() => null);
        if (r && r.status !== 404 && r.status !== 405) break;
      }
      await new Promise((r) => setTimeout(r, 8000));
    }
    try {
      return await evoOnce(path, init, allow404);
    } catch (e2) {
      if (!/connection closed/i.test((e2 as Error).message)) throw e2;
      // A conexão principal continua morta: envia por outra conexão do painel que esteja conectada (Conexão 2, 3 ou 4)
      if (!connStore.getStore() && /^\/(message|chat)\//.test(path)) {
        const others = await prisma.waConnection.findMany({ where: { organizationId: currentOrgId(), status: "open", instance: { not: instance } }, orderBy: { slot: "asc" } }).catch(() => []);
        for (const o of others as WaConnRow[]) {
          try {
            return await withConnection(connCtx(o), () => evoOnce(path.replace(`/${instance}`, `/${o.instance}`), init, allow404));
          } catch { /* tenta a próxima */ }
        }
      }
      throw new Error("O WhatsApp caiu no servidor e não reconectou sozinho. Abra 'Conexão WhatsApp', desconecte e leia o QR Code de novo.");
    }
  }
}

async function evoOnce(path: string, init: { method?: string; body?: unknown } = {}, allow404 = false) {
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
    const list = Array.isArray(msg) ? msg.flat() : [msg];
    const noWa = list.find((x: any) => x && typeof x === "object" && x.exists === false);
    const text = noWa
      ? `Este número não tem WhatsApp (${String(noWa.number ?? noWa.jid ?? "").split("@")[0]}). Confira o número ou use o telefone de celular da empresa.`
      : `Evolution API (HTTP ${res.status}): ${list.map((x: any) => (typeof x === "string" ? x : JSON.stringify(x))).join("; ")}`;
    const e = new Error(text);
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
  // Sessão morta às vezes continua "conectada" na Evolution: reinicia para liberar um QR Code novo (não apaga a instância)
  const s = await evoServer().catch(() => null);
  if (s) for (const method of ["POST", "PUT"]) {
    const r = await fetch(`${s.url}/instance/restart/${encodeURIComponent(cfg.WA_INSTANCE)}`, { method, headers: { apikey: s.key }, cache: "no-store" }).catch(() => null);
    if (r && r.status !== 404 && r.status !== 405) break;
  }
  await logActivity("whatsapp", "WhatsApp desconectado");
}

async function instanceOrThrow() {
  const ov = connStore.getStore();
  if (ov) return ov.instance;
  const cfg = await getConfig();
  if (!cfg.WA_INSTANCE) throw new Error("WhatsApp não conectado. Abra 'Conexão WhatsApp' e gere o QR Code.");
  return cfg.WA_INSTANCE;
}

// Delay humanizado ("digitando..."): valor da clínica ou padrão do Super Admin (5 s)
export async function delayMs(): Promise<number> {
  const cfg = await getConfig();
  const own = cfg.WA_DELAY_SECONDS?.trim();
  const sec = own !== undefined && own !== "" ? Number(own) : Number((await getMasterConfig()).EVOLUTION_DELAY_SECONDS || 5);
  return Math.max(0, Math.min(60, isFinite(sec) ? sec : 5)) * 1000;
}

// POST com "delay" nativo da Evolution v2. Se a versão do servidor recusar,
// tenta o formato com "options": { delay } e, por último, sem delay.
async function postWithDelay(path: string, body: Record<string, unknown>) {
  const delay = await delayMs();
  if (!delay) return evo(path, { method: "POST", body });
  try {
    return await evo(path, { method: "POST", body: { ...body, delay } });
  } catch (e) {
    // O "digitando..." usa um recurso da sessão que às vezes falha (Connection Closed) mesmo com o número recebendo:
    // nesse caso envia direto, sem o efeito de digitação.
    if (/connection closed|caiu no servidor/i.test((e as Error).message)) return evoOnce(path, { method: "POST", body });
    if ((e as any).status !== 400) throw e;
    try {
      return await evo(path, { method: "POST", body: { ...body, options: { delay, presence: path.includes("Audio") ? "recording" : "composing" } } });
    } catch (e2) {
      if ((e2 as any).status !== 400) throw e2;
      return evo(path, { method: "POST", body });
    }
  }
}

// Conversa que entrou pela API Oficial: responde pela API Oficial
const isCloud = () => currentConnection()?.instance === "__cloud__";
export const CLOUD_CONN = { id: "cloud", instance: "__cloud__" };

// Número brasileiro como vem do Google/planilha ("(071) 3384-8300", "071…") → 55 + DDD + número
export function waNumber(to: string) {
  if (to.includes("@")) return to; // grupo/jid já pronto
  let d = to.replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return d || to;
}

export async function sendText(to: string, text: string): Promise<string | undefined> {
  if (isCloud()) return (await import("./wa-cloud")).cloudSendText(to, text);
  const instance = await instanceOrThrow();
  const { data } = await postWithDelay(`/message/sendText/${instance}`, { number: waNumber(to), text });
  await (await import("./receipts")).recordSent(data?.key?.id, to, text, "texto");
  return data?.key?.id;
}

export async function sendAudio(to: string, mp3Base64: string): Promise<string | undefined> {
  if (isCloud()) return (await import("./wa-cloud")).cloudSendAudio(to, mp3Base64);
  const instance = await instanceOrThrow();
  const { data } = await postWithDelay(`/message/sendWhatsAppAudio/${instance}`, { number: to, audio: mp3Base64 });
  await (await import("./receipts")).recordSent(data?.key?.id, to, "🎤 Áudio", "áudio");
  return data?.key?.id;
}

export async function sendMedia(to: string, m: { mediatype: "image" | "video" | "document"; mimetype: string; base64: string; fileName: string; caption?: string }) {
  const instance = await instanceOrThrow();
  const { data } = await postWithDelay(`/message/sendMedia/${instance}`, {
    number: to, mediatype: m.mediatype, mimetype: m.mimetype, media: m.base64, fileName: m.fileName, caption: m.caption ?? "",
  });
  await (await import("./receipts")).recordSent(data?.key?.id, to, `${m.mediatype === "image" ? "🖼️" : m.mediatype === "video" ? "🎬" : "📄"} ${m.caption || m.fileName}`, "mídia");
  return data?.key?.id as string | undefined;
}

export async function markAsRead(remoteJid: string, id: string) {
  try {
    const instance = await instanceOrThrow();
    await evo(`/chat/markMessageAsRead/${instance}`, { method: "POST", body: { readMessages: [{ remoteJid, fromMe: false, id }] } });
  } catch {
    /* opcional */
  }
}

export async function listGroups(): Promise<{ id: string; subject: string }[]> {
  const instance = await instanceOrThrow();
  const { data } = await evo(`/group/fetchAllGroups/${instance}?getParticipants=false`);
  return (Array.isArray(data) ? data : []).map((g: any) => ({ id: g.id, subject: g.subject ?? g.id }));
}

// Número do WhatsApp conectado (para reconhecer menções em grupos)
export async function refreshOwnNumber() {
  try {
    const instance = await instanceOrThrow();
    const { data } = await evo(`/instance/fetchInstances?instanceName=${instance}`);
    const inst = Array.isArray(data) ? data[0] : data;
    const jid: string = inst?.ownerJid ?? inst?.instance?.owner ?? inst?.owner ?? "";
    const num = jid.split("@")[0].replace(/\D/g, "");
    const ov = connStore.getStore();
    if (num && ov) { await prisma.waConnection.update({ where: { id: ov.id }, data: { phone: num } }).catch(() => {}); return num; }
    if (num) await saveSettings({ WA_NUMBER: num });
    return num;
  } catch {
    return "";
  }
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

// Verifica quais números realmente têm WhatsApp (Evolution: /chat/whatsappNumbers)
export async function checkWhatsappNumbers(numbers: string[]) {
  const instance = await instanceOrThrow();
  const out: { number: string; exists: boolean }[] = [];
  // A Evolution recusa o lote inteiro (HTTP 400) se um número vier num formato que ela não aceita:
  // nesse caso divide o lote ao meio até achar o número ruim, que fica como "sem WhatsApp".
  let okCalls = 0;
  let lastErr: Error | null = null;
  const check = async (chunk: string[]): Promise<void> => {
    try {
      // Celular antigo da Receita sem o 9 (55 + DDD + 8 dígitos começando com 6-9): consulta já com o 9
      const query = chunk.map((n) => (n.length === 12 && /[6-9]/.test(n[4]) ? n.slice(0, 4) + "9" + n.slice(4) : n));
      const { data } = await evo(`/chat/whatsappNumbers/${instance}`, { method: "POST", body: { numbers: query } });
      const list: { exists?: boolean; number?: string; jid?: string }[] = Array.isArray(data) ? data : [];
      for (const n of chunk) {
        const hit = list.find((x) => String(x.number ?? x.jid ?? "").replace(/\D/g, "").includes(n.slice(-8)));
        out.push({ number: n, exists: Boolean(hit?.exists) });
      }
      okCalls++;
    } catch (e) {
      lastErr = e as Error;
      const msg = (e as Error).message;
      if (!/400|bad request/i.test(msg)) throw e; // WhatsApp desconectado etc.: mostra o erro de verdade
      if (chunk.length === 1) { out.push({ number: chunk[0], exists: false }); return; }
      const mid = Math.ceil(chunk.length / 2);
      await check(chunk.slice(0, mid));
      await check(chunk.slice(mid));
    }
  };
  const clean = numbers.map((n) => String(n).replace(/\D/g, "")).filter((n) => n.length >= 12 && n.length <= 13);
  for (const n of numbers) if (!clean.includes(String(n).replace(/\D/g, ""))) out.push({ number: n, exists: false });
  // Antes de verificar: o WhatsApp precisa estar conectado, senão a Evolution responde 400 para tudo
  const st = await evo(`/instance/connectionState/${instance}`, {}, true).catch(() => null);
  const state = st?.data?.instance?.state ?? st?.data?.state;
  if (st && (st.status === 404 || (state && state !== "open")))
    throw new Error("Seu WhatsApp está desconectado do painel. Abra 'Conexão WhatsApp', leia o QR Code de novo e depois verifique os números.");
  for (let i = 0; i < clean.length; i += 50) await check(clean.slice(i, i + 50));
  // Se nenhuma verificação passou, o problema não é o número: mostra o erro real em vez de "sem WhatsApp"
  // Se a Evolution recusou TODAS as consultas com 400 (alguns servidores/versões não aceitam essa checagem),
  // não trava o disparo: celular brasileiro (55 + DDD + 9 dígitos começando com 9) conta como WhatsApp provável.
  if (clean.length && okCalls === 0 && lastErr) {
    if (!/400|bad request/i.test((lastErr as Error).message)) throw lastErr;
    const mobile = (n: string) => (n.length === 13 && n[4] === "9") || (n.length === 12 && /[6-9]/.test(n[4]));
    return numbers.map((n) => {
      const d = String(n).replace(/\D/g, "");
      return { number: n, exists: mobile(d), unverified: true };
    });
  }
  return out;
}

// ================= Conexões extras (Conexão 2, 3 e 4) =================
export type WaConnRow = { id: string; organizationId: string; slot: number; name: string; instance: string; url: string; apiKey: string; agentId: string | null; phone: string; status: string };
export const connCtx = (c: WaConnRow): ConnCtx => ({ id: c.id, instance: c.instance, url: c.url || undefined, key: c.apiKey || undefined });

export async function setupConnection(c: WaConnRow, req?: Request) {
  return withConnection(connCtx(c), async () => {
    const base = await webhookUrl(req);
    const url = `${base}&conn=${c.id}`;
    try {
      await evo("/instance/create", { method: "POST", body: { instanceName: c.instance, integration: "WHATSAPP-BAILEYS", qrcode: true, webhook: { url, byEvents: false, base64: true, events: EVENTS } } });
    } catch (e) {
      const status = (e as any).status;
      if (status !== 403 && status !== 409) throw e;
    }
    await setWebhook(c.instance, url);
  });
}

export async function connectionStatus(c: WaConnRow, withQr: boolean): Promise<WaStatus> {
  return withConnection(connCtx(c), async () => {
    const { status, data } = await evo(`/instance/connectionState/${c.instance}`, {}, true);
    if (status === 404) return { state: "none" as const };
    const state = (data?.instance?.state ?? data?.state ?? "close") as WaStatus["state"];
    if (state === "open") {
      const num = c.phone || (await refreshOwnNumber());
      if (c.status !== "open") await prisma.waConnection.update({ where: { id: c.id }, data: { status: "open" } }).catch(() => {});
      return { state, number: num };
    }
    if (!withQr) return { state };
    const r = await evo(`/instance/connect/${c.instance}`);
    return { state: state === "close" ? "connecting" : state, qr: r.data?.base64 ?? r.data?.qrcode?.base64, pairingCode: r.data?.pairingCode ?? undefined };
  });
}

export async function removeConnection(c: WaConnRow) {
  await withConnection(connCtx(c), async () => {
    await evo(`/instance/logout/${c.instance}`, { method: "DELETE" }, true).catch(() => {});
    await evo(`/instance/delete/${c.instance}`, { method: "DELETE" }, true).catch(() => {});
  });
}

// Quem visualizou: garante que o webhook da instância recebe MESSAGES_UPDATE e mostra o que a Evolution tem configurado
export async function checkReceiptWebhook() {
  const cfg = await getConfig();
  if (!cfg.WA_INSTANCE) throw new Error("Nenhum WhatsApp conectado.");
  await setWebhook(cfg.WA_INSTANCE, await webhookUrl());
  const { data } = await evo(`/webhook/find/${cfg.WA_INSTANCE}`, {}, true);
  const w = data?.webhook ?? data ?? {};
  const events: string[] = w.events ?? [];
  return `Webhook ${w.enabled === false ? "DESLIGADO" : "ligado"} · eventos: ${events.join(", ") || "(nenhum informado)"} · recibos ${events.map((e) => String(e).toUpperCase()).includes("MESSAGES_UPDATE") ? "ATIVOS" : "NÃO ativos"}`;
}

// Ao trocar de servidor (ex.: Netlify → Railway), reaponta o webhook de todas as instâncias para o endereço atual (APP_URL).
// Só atualiza a URL do webhook: não cria, não apaga e não desconecta nenhuma instância, nem mexe na URL Mestra ou na chave da Evolution.
export async function repointAllWebhooks() {
  const { withSystem, withOrg } = await import("./context");
  const orgIds = await withSystem(async () => {
    const a = await prisma.setting.findMany({ where: { key: "WA_INSTANCE" }, select: { organizationId: true } });
    const b = await prisma.waConnection.findMany({ select: { organizationId: true } });
    return [...new Set([...a, ...b].map((x) => x.organizationId))];
  });
  let ok = 0, fail = 0;
  for (const orgId of orgIds) {
    await withOrg(orgId, async () => {
      const cfg = await getConfig();
      const base = await webhookUrl();
      if (cfg.WA_INSTANCE) { try { await setWebhook(cfg.WA_INSTANCE, base); ok++; } catch { fail++; } }
      const conns = await prisma.waConnection.findMany();
      for (const c of conns) {
        try { await withConnection(connCtx(c as WaConnRow), () => setWebhook(c.instance, `${base}&conn=${c.id}`)); ok++; } catch { fail++; }
      }
    }).catch(() => { fail++; });
  }
  return { ok, fail };
}
