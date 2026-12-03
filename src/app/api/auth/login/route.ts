import { NextResponse } from "next/server";
import { checkCredentials } from "@/lib/auth";
import { SESSION_COOKIE, signSession } from "@/lib/jwt";
import { body } from "@/lib/api";

export async function POST(req: Request) {
  try {
    const { email, password } = await body<{ email: string; password: string }>(req);
    const user = await checkCredentials(email ?? "", password ?? "");
    if (!user) return NextResponse.json({ error: "E-mail ou senha inválidos" }, { status: 401 });
    const token = await signSession({ sub: user.id, email: user.email, name: user.name });
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
    return res;
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erro no login" }, { status: 500 });
  }
}
