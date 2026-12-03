import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma, logActivity } from "@/lib/db";
import { getConfig } from "@/lib/settings";
import { instagramReply } from "@/lib/agents";
import { createApproval, type IgPayload } from "@/lib/approvals";
import { replyToComment, sendDirect } from "@/lib/meta";

export const maxDuration = 30;

/* eslint-disable @typescript-eslint/no-explicit-any */

// Verificação do webhook (Meta envia hub.challenge)
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const cfg = await getConfig();
  if (sp.get("hub.mode") === "subscribe" && cfg.META_WEBHOOK_VERIFY_TOKEN && sp.get("hub.verify_token") === cfg.META_WEBHOOK_VERIFY_TOKEN) {
    return new Response(sp.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

async function handle(kind: "comment" | "dm", targetId: string, text: string, from: string | undefined, mode: string) {
  const reply = await instagramReply(kind, text, from);
  const payload: IgPayload = { kind, targetId, text: reply, original: text, from };
  if (mode === "auto") {
    if (kind === "comment") await replyToComment(targetId, reply);
    else await sendDirect(targetId, reply);
    await logActivity("instagram", `Resposta automática (${kind === "comment" ? "comentário" : "Direct"}) para ${from ?? "seguidor"}`);
  } else {
    await createApproval("IG_REPLY", `Instagram ${kind === "comment" ? "comentário" : "Direct"} de ${from ?? "seguidor"}`, text.slice(0, 120), payload);
  }
}

export async function POST(req: Request) {
  const raw = await req.text();
  const cfg = await getConfig();
  if (cfg.META_APP_SECRET) {
    const sig = req.headers.get("x-hub-signature-256") ?? "";
    const expected = "sha256=" + crypto.createHmac("sha256", cfg.META_APP_SECRET).update(raw).digest("hex");
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return new Response("assinatura inválida", { status: 401 });
    }
  }
  const data = JSON.parse(raw || "{}");
  await prisma.webhookEvent.create({ data: { source: "INSTAGRAM", event: data.object ?? "instagram", payload: data } });
  const mode = cfg.INSTAGRAM_AUTO_REPLY || "approval";
  if (mode === "off") return NextResponse.json({ ok: true });

  const ownId = cfg.INSTAGRAM_BUSINESS_ID;
  const jobs: Promise<unknown>[] = [];
  for (const entry of data.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field === "comments" && change.value?.text) {
        const v = change.value;
        if (v.from?.id && v.from.id === ownId) continue; // ignora comentários da própria conta
        jobs.push(handle("comment", v.id, v.text, v.from?.username, mode));
      }
    }
    for (const m of entry.messaging ?? []) {
      if (m.message?.text && !m.message.is_echo && m.sender?.id !== ownId) {
        jobs.push(handle("dm", m.sender.id, m.message.text, m.sender.id, mode));
      }
    }
  }
  const results = await Promise.allSettled(jobs);
  for (const r of results) if (r.status === "rejected") await logActivity("instagram", `Erro no webhook: ${String((r.reason as any)?.message ?? r.reason)}`, "error");
  return NextResponse.json({ ok: true });
}
