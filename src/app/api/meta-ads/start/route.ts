import { appUrl } from "@/lib/settings";
import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getContext } from "@/lib/auth";
import { withOrg } from "@/lib/context";
import { metaAuthUrl } from "@/lib/meta-ads";

export const dynamic = "force-dynamic";

// Abre o login do Facebook para conectar a conta de anúncios
export async function GET(req: Request) {
  const app = await getContext();
  if (!app) return NextResponse.redirect(new URL(`${appUrl(req)}/login`));
  if (app.role === "contador" || app.role === "vendedor") return NextResponse.redirect(new URL(`${appUrl(req)}/`));
  try {
    const state = `${crypto.randomBytes(16).toString("hex")}.${app.orgId}`;
    const url = await withOrg(app.orgId, async () => metaAuthUrl(req, state));
    const res = NextResponse.redirect(url);
    res.cookies.set("meta_ads_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600, secure: process.env.NODE_ENV === "production" });
    return res;
  } catch (e) {
    return NextResponse.redirect(new URL(`${appUrl(req)}/trafego?erro=${encodeURIComponent((e as Error).message)}`));
  }
}
