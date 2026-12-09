import { appUrl } from "@/lib/settings";
import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getContext } from "@/lib/auth";
import { withOrg } from "@/lib/context";
import { authUrl, type OAuthProvider } from "@/lib/oauth";

export async function GET(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const app = await getContext();
  if (!app) return NextResponse.redirect(new URL("/login", appUrl(req)));
  if (app.role === "contador") return NextResponse.redirect(new URL("/contabil", appUrl(req))); // perfil somente leitura
  const { provider } = await ctx.params;
  const key = provider === "google" ? "gerr" : "merr";
  try {
    // state = aleatório + organização: o callback só aceita se bater com a sessão
    const state = `${crypto.randomBytes(16).toString("hex")}.${app.orgId}`;
    const url = await withOrg(app.orgId, () => authUrl(provider as OAuthProvider, req, state));
    const res = NextResponse.redirect(url);
    res.cookies.set("oauth_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600, secure: process.env.NODE_ENV === "production" });
    return res;
  } catch (e) {
    return NextResponse.redirect(new URL(`/configuracoes?${key}=${encodeURIComponent(e instanceof Error ? e.message : "erro")}`, appUrl(req)));
  }
}
