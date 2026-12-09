import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma, logActivity } from "@/lib/db";
import { getConfig } from "@/lib/settings";
import { withOrg, currentOrgId } from "@/lib/context";
import { orgByInstagramId, orgByVerifyToken, orgByFacebookPageId } from "@/lib/webhook-org";
import { messengerProfileName } from "@/lib/facebook";
import { handleInbound } from "@/lib/attendant";
import { instagramProfileName } from "@/lib/meta";
import { igAppCreds } from "@/lib/instagram-login";

export const maxDuration = 60;

/* eslint-disable @typescript-eslint/no-explicit-any */

// Verificação do webhook (Meta envia hub.challenge). Aceita ?org=<id> ou procura pelo verify token.
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const token = sp.get("hub.verify_token") ?? "";
  if (sp.get("hub.mode") !== "subscribe" || !token) return new Response("Forbidden", { status: 403 });
  const orgParam = sp.get("org");
  const ok = orgParam
    ? await withOrg(orgParam, async () => (await getConfig()).META_WEBHOOK_VERIFY_TOKEN === token).catch(() => false)
    : Boolean(await orgByVerifyToken(token));
  return ok ? new Response(sp.get("hub.challenge") ?? "", { status: 200 }) : new Response("Forbidden", { status: 403 });
}

// Assinatura da Meta: vale se bater com algum dos apps cadastrados (app antigo da organização ou o app Scala AI do servidor)
function validSignature(raw: string, signature: string, secrets: (string | undefined)[]) {
  const list = [...new Set(secrets.filter((x): x is string => Boolean(x)))];
  if (!list.length) return true;
  return list.some((sec) => {
    const expected = "sha256=" + crypto.createHmac("sha256", sec).update(raw).digest("hex");
    return signature.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  });
}

// Instagram Direct: cada DM recebida vai para o atendente de IA (CRM + agenda)
async function processEntry(entry: any, raw: string, signature: string) {
  const cfg = await getConfig();
  const secrets = [cfg.META_APP_SECRET, cfg.IG_LOGIN_MODE === "instagram" ? (await igAppCreds()).appSecret : "", process.env.META_APP_SECRET];
  if (!validSignature(raw, signature, secrets)) {
    await logActivity("instagram", "Webhook com assinatura inválida ignorado", "warn");
    return;
  }
  await prisma.webhookEvent.create({ data: { organizationId: currentOrgId(), source: "INSTAGRAM", event: "messaging", payload: entry } });
  const ownId = cfg.INSTAGRAM_BUSINESS_ID;
  for (const m of entry.messaging ?? []) {
    const sender = m.sender?.id;
    if (!sender || sender === ownId || m.message?.is_echo || !m.message?.text) continue;
    await handleInbound({
      channel: "instagram",
      externalId: sender,
      replyTo: sender,
      name: (await instagramProfileName(sender)) ?? undefined,
      text: m.message.text,
      messageId: m.message.mid,
    }).catch((e) => logActivity("instagram", `Erro ao responder: ${e instanceof Error ? e.message : e}`, "error"));
  }
}

// Facebook Messenger (object "page"): mensagens da Página vão para a mesma IA
async function processPageEntry(entry: any, raw: string, signature: string) {
  const cfg = await getConfig();
  if (!validSignature(raw, signature, [cfg.META_APP_SECRET, process.env.META_APP_SECRET])) {
    await logActivity("facebook", "Webhook do Messenger com assinatura inválida ignorado", "warn");
    return;
  }
  if (cfg.FB_AI_ENABLED === "off") return;
  for (const m of entry.messaging ?? []) {
    const sender = m.sender?.id;
    if (!sender || sender === cfg.FB_PAGE_ID || m.message?.is_echo || !m.message?.text) continue;
    await handleInbound({ channel: "facebook", externalId: sender, replyTo: sender, name: (await messengerProfileName(sender)) ?? undefined, text: m.message.text, messageId: m.message.mid })
      .catch((e) => logActivity("facebook", `Erro ao responder: ${e instanceof Error ? e.message : e}`, "error"));
  }
}

export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-hub-signature-256") ?? "";
  const data = JSON.parse(raw || "{}");
  const orgParam = new URL(req.url).searchParams.get("org");
  if (data.object === "page") {
    for (const entry of data.entry ?? []) {
      // Um único webhook para todos: a página/conta decide de qual cliente é; ?org= só como reserva
      const orgId = (await orgByFacebookPageId(String(entry.id))) || orgParam;
      if (!orgId) continue;
      await withOrg(orgId, () => processPageEntry(entry, raw, signature)).catch((e) => console.error("[messenger]", e));
    }
    return NextResponse.json({ ok: true });
  }
  for (const entry of data.entry ?? []) {
    const orgId = (await orgByInstagramId(String(entry.id))) || orgParam;
    if (!orgId) continue;
    await withOrg(orgId, () => processEntry(entry, raw, signature)).catch((e) => console.error("[instagram]", e));
  }
  return NextResponse.json({ ok: true });
}
