import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma, logActivity } from "@/lib/db";
import { getConfig } from "@/lib/settings";
import { withOrg, currentOrgId } from "@/lib/context";
import { handleInbound } from "@/lib/attendant";
import { withConnection, CLOUD_CONN } from "@/lib/whatsapp";

export const maxDuration = 60;
/* eslint-disable @typescript-eslint/no-explicit-any */

// Verificação do webhook da API Oficial (Meta envia hub.challenge) – endereço com ?org=<empresa>
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const org = sp.get("org") ?? "";
  const token = sp.get("hub.verify_token") ?? "";
  if (sp.get("hub.mode") !== "subscribe" || !org || !token) return new Response("Forbidden", { status: 403 });
  const ok = await withOrg(org, async () => (await getConfig()).WA_CLOUD_VERIFY === token).catch(() => false);
  return ok ? new Response(sp.get("hub.challenge") ?? "", { status: 200 }) : new Response("Forbidden", { status: 403 });
}

function validSignature(raw: string, signature: string, secrets: (string | undefined)[]) {
  const list = [...new Set(secrets.filter((x): x is string => Boolean(x)))];
  if (!list.length) return true;
  return list.some((sec) => {
    const expected = "sha256=" + crypto.createHmac("sha256", sec).update(raw).digest("hex");
    return signature.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  });
}

// Mensagens recebidas (vão para o CRM e para a IA, que responde pela API Oficial) e status dos envios
export async function POST(req: Request) {
  const org = new URL(req.url).searchParams.get("org") ?? "";
  const raw = await req.text();
  if (!org) return NextResponse.json({ ok: true });
  const body = JSON.parse(raw || "{}");
  await withOrg(org, async () => {
    const cfg = await getConfig();
    if (!validSignature(raw, req.headers.get("x-hub-signature-256") ?? "", [cfg.META_APP_SECRET, process.env.META_APP_SECRET])) {
      await logActivity("whatsapp", "Webhook da API Oficial com assinatura inválida ignorado", "warn");
      return;
    }
    for (const entry of body.entry ?? []) for (const ch of entry.changes ?? []) {
      const v = ch.value ?? {};
      // status: marca erro de envio nos disparos
      for (const st of v.statuses ?? []) {
        if (st.status === "failed") {
          const err = st.errors?.[0]?.title || st.errors?.[0]?.message || "falhou";
          await prisma.broadcastItem.updateMany({ where: { organizationId: currentOrgId(), externalId: st.id }, data: { status: "ERROR", error: `Meta: ${err}`.slice(0, 300) } }).catch(() => {});
        }
      }
      const names: Record<string, string> = Object.fromEntries((v.contacts ?? []).map((c: any) => [c.wa_id, c.profile?.name ?? ""]));
      for (const m of v.messages ?? []) {
        const phone = String(m.from ?? "");
        const text = m.type === "text" ? m.text?.body : m.type === "button" ? m.button?.text : m.type === "interactive" ? (m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title) : undefined;
        await withConnection(CLOUD_CONN, () => handleInbound({
          channel: "whatsapp", externalId: `${phone}@s.whatsapp.net`, replyTo: phone, phone, name: names[phone] || undefined,
          text, messageId: m.id, unknownType: text ? undefined : m.type, connectionId: "cloud",
        })).catch((e) => logActivity("whatsapp", `API Oficial: erro ao responder – ${(e as Error).message}`, "error"));
      }
    }
  }).catch(() => {});
  return NextResponse.json({ ok: true });
}
