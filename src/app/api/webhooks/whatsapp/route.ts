import { NextResponse } from "next/server";
import { prisma, logActivity } from "@/lib/db";
import { withOrg, currentOrgId } from "@/lib/context";
import { getConfig } from "@/lib/settings";
import { handleInbound } from "@/lib/attendant";
import { mediaBase64 } from "@/lib/whatsapp";
import { addMessage, moveToStage } from "@/lib/crm";

export const maxDuration = 60;

/* eslint-disable @typescript-eslint/no-explicit-any */

function extractText(m: any): string {
  return m?.conversation ?? m?.extendedTextMessage?.text ?? m?.imageMessage?.caption ?? m?.videoMessage?.caption ?? m?.buttonsResponseMessage?.selectedDisplayText ?? m?.listResponseMessage?.title ?? "";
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
    const event = String(body.event ?? "").toLowerCase().replace(/_/g, ".");

    if (event === "connection.update") {
      const state = body.data?.state;
      if (state === "open") await logActivity("whatsapp", "WhatsApp conectado ✅");
      if (state === "close") await logActivity("whatsapp", "WhatsApp desconectado", "warn");
      return NextResponse.json({ ok: true });
    }
    if (event !== "messages.upsert") return NextResponse.json({ ok: true });

    const items = Array.isArray(body.data) ? body.data : [body.data];
    for (const d of items) {
      const key = d?.key ?? {};
      const jid: string = key.remoteJid ?? "";
      if (!jid || jid.endsWith("@g.us") || jid === "status@broadcast" || jid.endsWith("@newsletter")) continue;
      const phoneJid: string = jid.endsWith("@lid") ? key.senderPn ?? key.remoteJidAlt ?? jid : jid;
      const phone = phoneJid.split("@")[0].replace(/\D/g, "");
      const msg = d.message ?? {};
      const text = extractText(msg);
      const isAudio = Boolean(msg.audioMessage) || d.messageType === "audioMessage";

      if (key.fromMe) {
        // Mensagem enviada pelo celular da clínica. Ignora os ecos das mensagens da própria IA;
        // se foi um atendente respondendo pelo celular, registra e pausa a IA para este contato.
        const organizationId = currentOrgId();
        const known = key.id ? await prisma.chatMessage.findFirst({ where: { organizationId, externalId: key.id } }) : null;
        if (known) continue;
        const contact = await prisma.contact.findFirst({ where: { organizationId, channel: "whatsapp", externalId: jid } });
        if (!contact) continue;
        const recent = await prisma.chatMessage.findFirst({
          where: { organizationId, contactId: contact.id, direction: "out", createdAt: { gte: new Date(Date.now() - 30_000) } },
          orderBy: { createdAt: "desc" },
        });
        if (recent && (recent.text === text || (isAudio && recent.type === "audio"))) continue;
        await addMessage(contact.id, { direction: "out", author: "human", text: text || (isAudio ? "[áudio]" : "[mídia]"), type: isAudio ? "audio" : "text", externalId: key.id });
        if (!contact.aiPaused) {
          await prisma.contact.update({ where: { id: contact.id }, data: { aiPaused: true } });
          await moveToStage(contact.id, "human");
        }
        continue;
      }

      let audioBase64: string | undefined;
      if (isAudio) audioBase64 = msg.base64 ?? d.base64 ?? (key.id ? (await mediaBase64(key.id)) ?? undefined : undefined);
      if (!text && !audioBase64) continue;

      await handleInbound({
        channel: "whatsapp",
        externalId: jid,
        replyTo: phone || jid,
        phone,
        name: d.pushName,
        text,
        audioBase64,
        audioMime: msg.audioMessage?.mimetype ?? "audio/ogg",
        messageId: key.id,
      }).catch((e) => logActivity("whatsapp", `Erro ao responder: ${e instanceof Error ? e.message : e}`, "error"));
    }
    return NextResponse.json({ ok: true });
  });
}
