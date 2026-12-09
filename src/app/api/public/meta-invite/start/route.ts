import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { appUrl } from "@/lib/settings";
import { withOrg } from "@/lib/context";
import { checkMetaInvite, metaAuthUrl } from "@/lib/meta-ads";

export const dynamic = "force-dynamic";

// Cliente da agência abriu o link de convite: vai para o login do Facebook autorizar a conta de anúncios
export async function GET(req: Request) {
  const k = new URL(req.url).searchParams.get("k") || "";
  const org = checkMetaInvite(k);
  if (!org) return NextResponse.redirect(new URL(`${appUrl(req)}/conectar/${encodeURIComponent(k)}?erro=${encodeURIComponent("Link expirado ou inválido. Peça um novo link para quem te enviou.")}`));
  const state = `${crypto.randomBytes(16).toString("hex")}.${org}.invite`;
  const url = await withOrg(org, async () => metaAuthUrl(req, state));
  const res = NextResponse.redirect(url);
  res.cookies.set("meta_ads_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 900, secure: process.env.NODE_ENV === "production" });
  res.cookies.set("meta_invite_k", k, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 900, secure: process.env.NODE_ENV === "production" });
  return res;
}
