import { NextResponse } from "next/server";
import { checkResetToken, confirmPasswordReset, requestPasswordReset } from "@/lib/password-reset";

export const dynamic = "force-dynamic";

// Bloqueio por IP: no máximo 5 tentativas a cada 15 minutos (e-mail errado também conta)
const hits = new Map<string, number[]>();
function limited(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 15 * 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 5;
}

// GET ?t= confere o link · POST { email } envia o link · POST { t, password } salva a nova senha
export async function GET(req: Request) {
  const r = await checkResetToken(new URL(req.url).searchParams.get("t") ?? "");
  return NextResponse.json(r ? { ok: true, email: r.email } : { ok: false });
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  try {
    if (b.t) return NextResponse.json({ ok: true, ...(await confirmPasswordReset(String(b.t), String(b.password ?? ""))) });
    if (limited(req)) return NextResponse.json({ error: "Muitas tentativas com e-mail errado. Bloqueado por 15 minutos." }, { status: 429 });
    await requestPasswordReset(String(b.email ?? ""));
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erro" }, { status: 400 });
  }
}
