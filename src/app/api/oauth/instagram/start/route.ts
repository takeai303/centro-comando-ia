import { NextResponse } from "next/server";
import { getContext } from "@/lib/auth";
import { withOrg } from "@/lib/context";
import { igAuthUrl } from "@/lib/instagram-login";

export async function GET(req: Request) {
  const app = await getContext();
  if (!app) return NextResponse.redirect(new URL("/login", req.url));
  if (app.role === "contador") return NextResponse.redirect(new URL("/contabil", req.url));
  try {
    return NextResponse.redirect(await withOrg(app.orgId, () => igAuthUrl(req)));
  } catch (e) {
    return NextResponse.redirect(new URL(`/instagram?erro=${encodeURIComponent((e as Error).message)}`, req.url));
  }
}
