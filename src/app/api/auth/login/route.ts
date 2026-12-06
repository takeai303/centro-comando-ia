import { NextResponse } from "next/server";
import { checkCredentials } from "@/lib/auth";
import { SESSION_COOKIE, signSession, cookieOptions } from "@/lib/jwt";
import { body } from "@/lib/api";

export async function POST(req: Request) {
  try {
    const { email, password } = await body<{ email: string; password: string }>(req);
    const r = await checkCredentials(email ?? "", password ?? "");
    if ("error" in r) return NextResponse.json({ error: r.error, payUrl: "payUrl" in r ? r.payUrl : "" }, { status: 401 });
    const token = await signSession({ sub: r.user.id, email: r.user.email, name: r.user.name });
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, token, cookieOptions());
    return res;
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erro no login" }, { status: 500 });
  }
}
