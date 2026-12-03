import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSession } from "@/lib/auth";
import { authUrl, type OAuthProvider } from "@/lib/oauth";

export async function GET(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  if (!(await getSession())) return NextResponse.redirect(new URL("/login", req.url));
  const { provider } = await ctx.params;
  try {
    const state = crypto.randomBytes(16).toString("hex");
    const url = await authUrl(provider as OAuthProvider, req, state);
    const res = NextResponse.redirect(url);
    res.cookies.set("oauth_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600, secure: process.env.NODE_ENV === "production" });
    return res;
  } catch (e) {
    return NextResponse.redirect(new URL(`/configuracoes?erro=${encodeURIComponent(e instanceof Error ? e.message : "erro")}`, req.url));
  }
}
