import { appUrl } from "@/lib/settings";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getContext } from "@/lib/auth";
import { withOrg } from "@/lib/context";
import { logActivity } from "@/lib/db";
import { metaExchange, metaRedirect } from "@/lib/meta-ads";

export const dynamic = "force-dynamic";

// Volta do login do Facebook: troca o código pelo token e salva na organização
export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (q: string) => {
    const r = NextResponse.redirect(new URL(`${appUrl(req)}/trafego?${q}`));
    r.cookies.set("meta_ads_state", "", { path: "/", maxAge: 0 });
    return r;
  };
  const fail = (m: string) => back(`erro=${encodeURIComponent(m)}`);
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
