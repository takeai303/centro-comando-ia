import { appUrl } from "@/lib/settings";
import { NextResponse } from "next/server";
import { withOrg } from "@/lib/context";
import { checkIgState, igExchange } from "@/lib/instagram-login";
import { logActivity } from "@/lib/db";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const org = checkIgState(sp.get("state") ?? "");
  const back = (q: string) => NextResponse.redirect(new URL(`/instagram?${q}`, appUrl(req)));
  if (sp.get("error")) return back(`erro=${encodeURIComponent(sp.get("error_description") || "Autorização cancelada.")}`);
  if (!org || !sp.get("code")) return back("erro=" + encodeURIComponent("Link de autorização inválido ou expirado. Tente de novo."));
  try {
    const user = await withOrg(org, async () => {
      const u = await igExchange(sp.get("code")!, req);
      await logActivity("instagram", `Instagram conectado: @${u}`);
      return u;
    });
    return back(`ok=${encodeURIComponent(user)}`);
  } catch (e) {
    return back(`erro=${encodeURIComponent((e as Error).message)}`);
  }
}
