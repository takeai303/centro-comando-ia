import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { exchangeCode, type OAuthProvider } from "@/lib/oauth";

export async function GET(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const url = new URL(req.url);
  const back = (q: string) => NextResponse.redirect(new URL(`/configuracoes?${q}`, req.url));
  if (!(await getSession())) return NextResponse.redirect(new URL("/login", req.url));
  const store = await cookies();
  if (!url.searchParams.get("state") || url.searchParams.get("state") !== store.get("oauth_state")?.value) return back("erro=Estado OAuth inválido, tente novamente");
  if (url.searchParams.get("error")) return back(`erro=${encodeURIComponent(url.searchParams.get("error_description") || url.searchParams.get("error")!)}`);
  try {
    await exchangeCode(provider as OAuthProvider, url.searchParams.get("code") ?? "", req);
    return back(`ok=${provider === "google" ? "Google Calendar conectado" : "Outlook conectado"}`);
  } catch (e) {
    return back(`erro=${encodeURIComponent(e instanceof Error ? e.message : "falha OAuth")}`);
  }
}
