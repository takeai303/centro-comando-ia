import { appUrl } from "@/lib/settings";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getContext } from "@/lib/auth";
import { withOrg } from "@/lib/context";
import { logActivity } from "@/lib/db";
import { metaExchange, metaRedirect, metaUserToken, metaGraph, metaAccounts, metaAddClientConn } from "@/lib/meta-ads";
import { metaPagesConnect } from "@/lib/meta-pages";

export const dynamic = "force-dynamic";

// Volta do login do Facebook: troca o código pelo token e salva na organização
export async function GET(req: Request) {
  const url = new URL(req.url);
  const tag = (url.searchParams.get("state") || "").split(".")[2] ?? "";
  const home = tag === "pagesfb" ? "/facebook" : tag === "pages" ? "/instagram" : "/trafego";
  const back = (q: string) => {
    const r = NextResponse.redirect(new URL(`${appUrl(req)}${home}?${q}`));
    r.cookies.set("meta_ads_state", "", { path: "/", maxAge: 0 });
    return r;
  };
  const fail = (m: string) => back(`erro=${encodeURIComponent(m)}`);

  // Convite: o cliente (sem login no painel) autorizou a conta de anúncios dele para a agência
  if (tag === "invite") {
    const store0 = await cookies();
    const k = store0.get("meta_invite_k")?.value || "x";
    const go = (q: string) => { const r = NextResponse.redirect(new URL(`${appUrl(req)}/conectar/${encodeURIComponent(k)}?${q}`)); r.cookies.set("meta_ads_state", "", { path: "/", maxAge: 0 }); r.cookies.set("meta_invite_k", "", { path: "/", maxAge: 0 }); return r; };
    const st = url.searchParams.get("state") || "";
    if (url.searchParams.get("error")) return go(`erro=${encodeURIComponent(url.searchParams.get("error_reason") === "user_denied" ? "Você cancelou a autorização." : url.searchParams.get("error_description") || "Autorização recusada.")}`);
    if (!st || st !== store0.get("meta_ads_state")?.value) return go(`erro=${encodeURIComponent("Sessão expirada. Abra o link de novo.")}`);
    const org = st.split(".")[1];
    const code = url.searchParams.get("code");
    if (!org || !code) return go(`erro=${encodeURIComponent("O Facebook não devolveu a autorização.")}`);
    try {
      const n = await withOrg(org, async () => {
        const tok = await metaUserToken(code, req);
        const me = await metaGraph<{ name: string }>("me", { fields: "name" }, tok.access_token);
        const accs = await metaAccounts(tok.access_token).catch(() => []);
        await metaAddClientConn({ name: me.name, token: tok.access_token, exp: tok.expires_in ? new Date(Date.now() + tok.expires_in * 1000).toISOString() : "" });
        await logActivity("trafego", `Cliente conectou as contas de anúncio: ${me.name} (${accs.length} conta(s))`);
        return accs.length;
      });
      return go(`ok=${n}`);
    } catch (e) { return go(`erro=${encodeURIComponent((e as Error).message)}`); }
  }

  const app = await getContext();
  if (!app) return NextResponse.redirect(new URL(`${appUrl(req)}/login`));
  if (url.searchParams.get("error")) {
    const reason = url.searchParams.get("error_reason") === "user_denied" ? "Você cancelou a conexão no Facebook." : url.searchParams.get("error_description") || url.searchParams.get("error") || "";
    return fail(reason);
  }
  const state = url.searchParams.get("state") || "";
  const store = await cookies();
  if (!state || state !== store.get("meta_ads_state")?.value || state.split(".")[1] !== app.orgId) return fail("Sessão de conexão expirada. Clique em Conectar de novo.");
  const code = url.searchParams.get("code");
  if (!code) return fail("O Facebook não devolveu o código de autorização.");
  // Conexão de Facebook + Instagram (mesmo endereço de retorno, marcada no state)
  const pages = state.split(".")[2];
  if (pages === "pages" || pages === "pagesfb") {
    const dest = pages === "pagesfb" ? "/facebook" : "/instagram";
    const go = (q: string) => { const r = NextResponse.redirect(new URL(`${appUrl(req)}${dest}?${q}`)); r.cookies.set("meta_ads_state", "", { path: "/", maxAge: 0 }); return r; };
    try {
      const r = await withOrg(app.orgId, async () => {
        const x = await metaPagesConnect(code, req);
        await logActivity("instagram", x.connected ? `Facebook/Instagram conectados (${x.connected.page}${x.connected.instagram ? ` · @${x.connected.instagram}` : ""})` : "Facebook conectado: escolher a Página");
        return x;
      });
      if (!r.connected) return go("escolher=1");
      return go(r.connected.instagram ? `ok=${encodeURIComponent(r.connected.instagram)}` : `pagina=${encodeURIComponent(r.connected.page)}`);
    } catch (e) {
      return go(`erro=${encodeURIComponent((e as Error).message)}`);
    }
  }
  try {
    const name = await withOrg(app.orgId, async () => {
      const n = await metaExchange(code, req);
      await logActivity("trafego", `Conta de anúncios da Meta conectada (${n})`);
      return n;
    });
    return back(`ok=${encodeURIComponent(`Conectado como ${name}`)}`);
  } catch (e) {
    const m = (e as Error).message;
    return fail(/redirect_uri|URL bloqueada|URL blocked/i.test(m) ? `A Meta recusou o endereço de retorno. Cadastre exatamente ${metaRedirect(req)} em "URIs de redirecionamento do OAuth válidos" no app da Meta.` : m);
  }
}
