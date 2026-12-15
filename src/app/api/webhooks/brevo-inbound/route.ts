import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { handleInbound, inboundKey } from "@/lib/email-replies";

export const dynamic = "force-dynamic";

// Brevo Inbound Parsing → respostas dos e-mails das campanhas
export async function POST(req: Request) {
  const u = new URL(req.url);
  const org = u.searchParams.get("org") ?? "";
  const k = u.searchParams.get("k") ?? "";
  const good = inboundKey(org);
  if (!org || k.length !== good.length || !crypto.timingSafeEqual(Buffer.from(k), Buffer.from(good))) return NextResponse.json({ error: "chave inválida" }, { status: 401 });
  const payload = await req.json().catch(() => ({}));
  try { return NextResponse.json(await handleInbound(org, payload)); }
  catch (e) { console.error("[brevo-inbound]", (e as Error).message); return NextResponse.json({ ok: false }); }
}
