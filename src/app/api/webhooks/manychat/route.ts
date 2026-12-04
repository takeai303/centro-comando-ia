import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { withOrg } from "@/lib/context";
import { getConfig } from "@/lib/settings";
import { manychatKey, manychatResponse } from "@/lib/manychat";
import { handleInbound } from "@/lib/attendant";

export const maxDuration = 26;

/* eslint-disable @typescript-eslint/no-explicit-any */
// Webhook do ManyChat (bloco "External Request"), chamado pela Netlify Function /.netlify/functions/manychat-webhook
// Body: { "subscriber_id": "...", "name": "...", "username": "...", "message": "...", "email": "..." }
// Resposta: Dynamic Content v2 – o ManyChat envia a mensagem da IA direto ao cliente no Direct.
export async function POST(req: Request) {
  const sp = new URL(req.url).searchParams;
  const org = sp.get("org") ?? "";
  const key = sp.get("key") ?? "";
  if (!org || !key) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  const b: any = await req.json().catch(() => ({}));
  try {
    return await withOrg(org, async () => {
      const saved = await manychatKey(false);
      if (!saved || saved.length !== key.length || !crypto.timingSafeEqual(Buffer.from(saved), Buffer.from(key))) {
        return NextResponse.json({ error: "não autorizado" }, { status: 401 });
      }
      const cfg = await getConfig();
      const sub = String(b.subscriber_id ?? b.id ?? "").trim();
      const text = String(b.message ?? b.last_input_text ?? b.text ?? "").trim();
      if (!sub || !text || cfg.MANYCHAT_AI_ENABLED === "off") return NextResponse.json(manychatResponse([]));
      const collect = { texts: [] as string[], media: [] as { url: string; type: string; name: string }[] };
      const name = String(b.name || b.full_name || [b.first_name, b.last_name].filter(Boolean).join(" ") || (b.username ? `@${String(b.username).replace(/^@/, "")}` : "")).trim();
      await handleInbound({
        channel: "instagram", externalId: `mc_${sub}`, replyTo: `mc_${sub}`, name, text,
        email: typeof b.email === "string" ? b.email : undefined, collect,
        messageId: b.message_id ? `mc_${b.message_id}` : undefined,
      });
      return NextResponse.json(manychatResponse(collect.texts, collect.media));
    });
  } catch (e) {
    console.error("[manychat]", e);
    return NextResponse.json(manychatResponse(["Desculpe, tive uma instabilidade agora. Pode repetir sua mensagem em instantes? 🙏"]));
  }
}
