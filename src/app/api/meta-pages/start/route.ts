import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getContext } from "@/lib/auth";
import { withOrg } from "@/lib/context";
import { appUrl } from "@/lib/settings";
import { metaPagesAuthUrl } from "@/lib/meta-pages";

export const dynamic = "force-dynamic";

// "Conectar Facebook e Instagram": login do Facebook pedindo Página + Instagram + mensagens
export async function GET(req: Request) {
  const back = new URL(req.url).searchParams.get("de") === "facebook" ? "/facebook" : "/instagram";
  const app = await getContext();
  if (!app) return NextResponse.redirect(new URL(`${appUrl(req)}/login`));
  if (app.role === "contador" || app.role === "vendedor") return NextResponse.redirect(new URL(`${appUrl(req)}/`));
  try {
    const state = `${crypto.randomBytes(16).toString("hex")}.${app.orgId}.pages${back === "/facebook" ? "fb" : ""}`;
    const url = await withOrg(app.orgId, async () => metaPagesAuthUrl(req, state));
    const res = NextResponse.redirect(url);
    res.cookies.set("meta_ads_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600, secure: process.env.NODE_ENV === "production" });
    return res;
  } catch (e) {
    return NextResponse.redirect(new URL(`${appUrl(req)}${back}?erro=${encodeURIComponent((e as Error).message)}`));
  }
}
