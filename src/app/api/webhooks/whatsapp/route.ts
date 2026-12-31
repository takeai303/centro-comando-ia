import { NextResponse } from "next/server";
import { prisma, logActivity } from "@/lib/db";
import { withOrg, currentOrgId } from "@/lib/context";
import { getConfig, type Config } from "@/lib/settings";
import { handleInbound, handleGroupMention } from "@/lib/attendant";
import { mediaBase64, refreshOwnNumber, withConnection, connCtx } from "@/lib/whatsapp";
import { loadConnection } from "@/lib/wa-connections";
import { addMessage, moveToStage } from "@/lib/crm";

export const maxDuration = 60;

/* eslint-disable @typescript-eslint/no-explicit-any */

function extractText(m: any): string {
  return m?.conversation ?? m?.extendedTextMessage?.text ?? m?.imageMessage?.caption ?? m?.videoMessage?.caption ?? m?.documentMessage?.caption
    ?? m?.buttonsResponseMessage?.selectedDisplayText ?? m?.listResponseMessage?.title ?? m?.templateButtonReplyMessage?.selectedDisplayText ?? "";
}

const SITE_VIDEO_MAX = 16 * 1024 * 1024; // limite de vídeo enviado como mídia no WhatsApp

function unknownType(m: any, messageType?: string): string | undefined {
  if (m?.stickerMessage) return "figurinha";
  if (m?.imageMessage) return "imagem";
  if (m?.videoMessage) return "vídeo";
  if (m?.documentMessage) return "documento";
  if (m?.locationMessage || m?.liveLocationMessage) return "localização";
  if (m?.contactMessage || m?.contactsArrayMessage) return "contato";
  if (m?.reactionMessage) return undefined; // reações são ignoradas
  if (messageType && !["conversation", "extendedTextMessage", "audioMessage"].includes(messageType)) return messageType;
  return undefined;
}

// Anúncio Click-to-WhatsApp: a Evolution repassa externalAdReply / ctwaContext no contextInfo
function cameFromAd(d: any): boolean {
  const s = JSON.stringify(d?.message ?? {}) + JSON.stringify(d?.contextInfo ?? {});
  return s.includes("externalAdReply") || s.includes("ctwaContext") || s.includes("conversionSource\":\"FB_Ads");
}

function numberAllowed(cfg: Config, phone: string) {
  const mode = cfg.NUMBER_FILTER_MODE || "all";
  if (mode === "all") return true;
  const list = (cfg.NUMBER_FILTER_LIST || "").split(/[\s,;]+/).map((x) => x.replace(/\D/g, "")).filter(Boolean);
  const inList = list.some((n) => phone.endsWith(n) || n.endsWith(phone));
  return mode === "allow" ? inList : !inList;
}

// Webhook da Evolution API (configurado automaticamente ao gerar o QR Code)
export async function POST(req: Request) {
  const url = new URL(req.url);
  const orgId = url.searchParams.get("org");
  const secret = url.searchParams.get("secret");
  if (!orgId || !secret) return NextResponse.json({ error: "parâmetros ausentes" }, { status: 400 });
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { id: true, status: true } });
  if (!org) return NextResponse.json({ error: "organização inválida" }, { status: 404 });

  return withOrg(org.id, async () => {
    const cfg = await getConfig();
    if (!cfg.WA_WEBHOOK_SECRET || cfg.WA_WEBHOOK_SECRET !== secret) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
    if (org.status !== "ACTIVE") return NextResponse.json({ ok: true, ignored: "cliente bloqueado" });

    const body = await req.json().catch(() => ({}));
    // Conexão extra (Conexão 2, 3 ou 4): processa tudo usando a instância daquele número
    const connId = url.searchParams.get("conn");
    if (connId) {
      const conn = await loadConnection(connId);
      if (!conn) return NextResponse.json({ ok: true, ignored: "conexão removida" });
      return withConnection(connCtx(conn), () => processEvent(body, cfg, conn.id));
    }
    return processEvent(body, cfg, "");
  });
}

async function processEvent(body: any, cfg: Config, connectionId: string) {
  {
    const event = String(body.event ?? "").toLowerCase().replace(/_/g, ".");

    if (event === "connection.update") {
      const state = body.data?.state;
      if (connectionId) await prisma.waConnection.update({ where: { id: connectionId }, data: { status: state === "open" ? "open" : state === "close" ? "close" : "connecting" } }).catch(() => {});
      if (state === "open") {
        await refreshOwnNumber();
        await logActivity("whatsapp", "WhatsApp conectado ✅");
      }
      if (state === "close") await logActivity("whatsapp", "WhatsApp desconectado", "warn");
      return NextResponse.json({ ok: true });
    }
    // Quem visualizou: entregue / lida / ouvida das mensagens que o painel mandou
    if (event === "messages.update") {
      await (await import("@/lib/receipts")).applyReceiptUpdates(body.data).catch((e) => console.warn("[recibos]", e?.message));
      return NextResponse.json({ ok: true });
    }
    if (event !== "messages.upsert") return NextResponse.json({ ok: true });

    const items = Array.isArray(body.data) ? body.data : [body.data];
    for (const d of items) {
      const key = d?.key ?? {};
      const jid: string = key.remoteJid ?? "";
      if (!jid || jid === "status@broadcast" || jid.endsWith("@newsletter")) continue;
      const msg = d.message ?? {};
      let text = extractText(msg);

      // Grupos: só responde quando mencionada (número ou palavra-chave)
      if (jid.endsWith("@g.us")) {
        if (key.fromMe || cfg.GROUP_REPLY !== "on" || !text) continue;
        const mentioned: string[] = msg?.extendedTextMessage?.contextInfo?.mentionedJid ?? d.contextInfo?.mentionedJid ?? [];
        const own = cfg.WA_NUMBER || (await refreshOwnNumber());
        const byMention = own && mentioned.some((m) => m.startsWith(own));
        const byKeyword = cfg.GROUP_KEYWORD && text.toLowerCase().includes(cfg.GROUP_KEYWORD.toLowerCase());
        if (byMention || byKeyword) await handleGroupMention(jid, text, d.pushName ?? "alguém").catch(() => {});
        continue;
      }

      const phoneJid: string = jid.endsWith("@lid") ? key.senderPn ?? key.remoteJidAlt ?? jid : jid;
      const phone = phoneJid.split("@")[0].replace(/\D/g, "");
      const isAudio = Boolean(msg.audioMessage) || d.messageType === "audioMessage";

      if (key.fromMe) {
        // Mensagem enviada pelo celular da clínica. Ignora os ecos das mensagens da própria IA;
        // se foi um atendente respondendo pelo celular, registra e (se configurado) pausa a IA.
        const organizationId = currentOrgId();
        const known = key.id ? await prisma.chatMessage.findFirst({ where: { organizationId, externalId: key.id } }) : null;
        if (known) continue;
        const contact = await prisma.contact.findFirst({ where: { organizationId, channel: "whatsapp", externalId: jid } });
        if (!contact) continue;
        const recent = await prisma.chatMessage.findFirst({
          where: { organizationId, contactId: contact.id, direction: "out", createdAt: { gte: new Date(Date.now() - 90_000) } },
          orderBy: { createdAt: "desc" },
        });
        if (recent && (recent.text === text || (isAudio && recent.type === "audio") || (recent.type === "media" && !text))) continue;
        await addMessage(contact.id, { direction: "out", author: "human", text: text || (isAudio ? "[áudio]" : "[mídia]"), type: isAudio ? "audio" : "text", externalId: key.id, senderName: "Celular (WhatsApp)" });
        if (!contact.aiPaused && cfg.RESP_STOP_AFTER_MANUAL !== "off" && cfg.HUMAN_INTERVENTION !== "off") {
          const h = Number(cfg.HUMAN_REACTIVATE_HOURS ?? 24);
          await prisma.contact.update({ where: { id: contact.id }, data: { aiPaused: true, aiPausedUntil: h > 0 ? new Date(Date.now() + h * 3600_000) : null } });
          await moveToStage(contact.id, "human");
        }
        continue;
      }

      if (!numberAllowed(cfg, phone)) continue;

      let audioBase64: string | undefined;
      if (isAudio) audioBase64 = msg.base64 ?? d.base64 ?? (key.id ? (await mediaBase64(key.id)) ?? undefined : undefined);
      // Imagem recebida (empresas que vendem sites): guarda para a IA usar como logo do site do cliente
      let imageNote = "";
      if (msg.imageMessage) {
        const org = await prisma.organization.findUnique({ where: { id: currentOrgId() }, select: { modules: true, isMaster: true } });
        const mods = Array.isArray(org?.modules) ? (org!.modules as string[]) : [];
        if (org?.isMaster || mods.includes("sites")) {
          const b64 = msg.base64 ?? d.base64 ?? (key.id ? await mediaBase64(key.id) : null);
          if (b64) {
            await prisma.storedImage.create({ data: { organizationId: currentOrgId(), data: String(b64).replace(/^data:[^,]+,/, ""), mimeType: msg.imageMessage.mimetype ?? "image/jpeg", prompt: `wa-in:${phone}` } }).catch(() => {});
            imageNote = "[o cliente enviou uma imagem – pode ser a logo da empresa]";
          }
        }
      }
      // Vídeo curto (até 16 MB, o limite de vídeo do WhatsApp): guarda para o site do cliente; maior → pedir link do YouTube
      if (msg.videoMessage) {
        const org = await prisma.organization.findUnique({ where: { id: currentOrgId() }, select: { modules: true, isMaster: true } });
        const mods = Array.isArray(org?.modules) ? (org!.modules as string[]) : [];
        if (org?.isMaster || mods.includes("sites")) {
          const size = Number(msg.videoMessage.fileLength ?? 0);
          if (size > SITE_VIDEO_MAX) imageNote = `[o cliente enviou um vídeo de ${(size / 1048576).toFixed(0)} MB, acima do limite de 16 MB: peça para subir no YouTube e mandar o link]`;
          else {
            const b64 = msg.base64 ?? d.base64 ?? (key.id ? await mediaBase64(key.id) : null);
            if (b64) {
              await prisma.storedImage.create({ data: { organizationId: currentOrgId(), data: String(b64).replace(/^data:[^,]+,/, ""), mimeType: msg.videoMessage.mimetype ?? "video/mp4", prompt: `wa-in:${phone}` } }).catch(() => {});
              imageNote = "[o cliente enviou um vídeo curto – pode ir para o site da empresa]";
            }
          }
          if (msg.videoMessage.caption && !text) text = String(msg.videoMessage.caption);
        }
      }
      const unknown = !text && !isAudio && !imageNote ? unknownType(msg, d.messageType) : undefined;
      if (!text && !audioBase64 && !unknown && !imageNote) continue;

      await handleInbound({
        channel: "whatsapp",
        externalId: jid,
        replyTo: phone || jid,
        phone,
        name: d.pushName,
        text: text ? (imageNote ? `${text}\n${imageNote}` : text) : imageNote,
        audioBase64,
        audioMime: msg.audioMessage?.mimetype ?? "audio/ogg",
        messageId: key.id,
        unknownType: unknown,
        fromAd: cameFromAd(d),
        connectionId,
      }).catch((e) => logActivity("whatsapp", `Erro ao responder: ${e instanceof Error ? e.message : e}`, "error"));
    }
    return NextResponse.json({ ok: true });
  }
}
