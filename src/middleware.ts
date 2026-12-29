import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";
import { CHECKOUT_LINKS } from "@/lib/modules";

const PUBLIC = ["/login", "/pagar", "/pedido", "/oferta", "/mentoria", "/cadastro", "/planos", "/assinar", "/sw.js", "/manifest.webmanifest", "/sounds/", "/videos/", "/reels/", "/api/auth/login", "/api/webhooks/", "/api/mcp/", "/.netlify/functions/", "/api/oauth/", "/api/health", "/api/cron", "/api/public/", "/s/", "/conectar/", "/api/meta-ads/callback", "/privacidade", "/termos", "/exclusao-de-dados", "/primeiro-acesso", "/redefinir-senha", "/teste-gratis", "/primeiro-mes", "/pagamento-ok", "/upgrade", "/obrigado", "/scripts-de-vendas", "/t/", "/aprovar/", "/notif/", "/f/", "/fm/", "/ap/"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  // Links antigos de assinatura (Asaas) → checkout novo de cada plano na Kiwify (mantém as UTMs)
  const old = /^\/assinar\/(essencial|negocio|agencia)\/?$/.exec(pathname);
  if (old && CHECKOUT_LINKS[old[1] as "essencial"]) {
    const to = new URL(CHECKOUT_LINKS[old[1] as "essencial"]!);
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "src"]) { const v = req.nextUrl.searchParams.get(k); if (v) to.searchParams.set(k, v); }
    const ref = req.nextUrl.searchParams.get("ref"); if (ref && !to.searchParams.get("src")) to.searchParams.set("src", ref);
    return NextResponse.redirect(to);
  }
  if (PUBLIC.some((p) => pathname.startsWith(p))) return NextResponse.next();
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value).catch(() => null);
  if (session) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico)$).*)"],
};
