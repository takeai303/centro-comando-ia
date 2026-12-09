import { appUrl } from "@/lib/settings";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getContext } from "@/lib/auth";
import { withOrg } from "@/lib/context";
import { exchangeCode, explainOAuthError, type OAuthProvider } from "@/lib/oauth";
import { logActivity } from "@/lib/db";

export async function GET(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const p = provider as OAuthProvider;
  const url = new URL(req.url);
  const errKey = p === "google" ? "gerr" : "merr";
  const back = (q: string) => {
    const r = NextResponse.redirect(new URL(`/configuracoes?${q}`, appUrl(req)));
    r.cookies.set("oauth_state", "", { path: "/", maxAge: 0 });
    return r;
  };
  const fail = (msg: string) => back(`${errKey}=${encodeURIComponent(msg)}`);

  const app = await getContext();
  if (!app) return NextResponse.redirect(new URL("/login", appUrl(req)));

  if (url.searchParams.get("error")) {
    return fail(explainOAuthError(p, url.searchParams.get("error")!, url.searchParams.get("error_description") || "", req));
  }
  const state = url.searchParams.get("state") || "";
  const store = await cookies();
  if (!state || state !== store.get("oauth_state")?.value) return fail("Sessão de conexão expirada ou inválida (state). Clique em Conectar novamente.");
  if (state.split(".")[1] !== app.orgId) return fail("A conexão foi iniciada em outra conta. Clique em Conectar novamente.");
  const code = url.searchParams.get("code");
  if (!code) return fail("O provedor não devolveu o código de autorização.");

  try {
    const email = await withOrg(app.orgId, async () => {
      const e = await exchangeCode(p, code, req);
      await logActivity(p === "google" ? "agenda" : "email", `${p === "google" ? "Google Calendar" : "Outlook"} conectado${e ? ` (${e})` : ""}`);
      return e;
    });
    return back(`ok=${encodeURIComponent(`${p === "google" ? "Google Calendar" : "Outlook"} conectado${email ? `: ${email}` : ""}`)}`);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Falha ao trocar o código pelos tokens.");
  }
}
