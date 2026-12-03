import { NextResponse } from "next/server";
import { getContext } from "@/lib/auth";
import { prisma } from "@/lib/db";

// Logo da organização (data URL salvo no banco)
export async function GET(_req: Request, ctx: { params: Promise<{ orgId: string }> }) {
  const app = await getContext();
  const { orgId } = await ctx.params;
  if (!app || (app.orgId !== orgId && !app.isSuperAdmin)) return new Response("Não autorizado", { status: 401 });
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { logo: true } });
  const m = org?.logo?.match(/^data:(image\/[a-z+.-]+);base64,(.+)$/);
  if (!m) return new Response("Sem logo", { status: 404 });
  return new Response(Buffer.from(m[2], "base64"), { headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=300" } });
}

// O próprio cliente envia/remove a logo dele
export async function POST(req: Request, ctx: { params: Promise<{ orgId: string }> }) {
  const app = await getContext();
  const { orgId } = await ctx.params;
  if (!app || (app.orgId !== orgId && !app.isSuperAdmin)) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const { logo } = (await req.json().catch(() => ({}))) as { logo?: string | null };
  if (logo && !/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,/.test(logo)) return NextResponse.json({ error: "Envie uma imagem PNG, JPG, WEBP ou SVG." }, { status: 400 });
  if (logo && logo.length > 700_000) return NextResponse.json({ error: "Imagem muito grande (máx. ~500 KB)." }, { status: 400 });
  await prisma.organization.update({ where: { id: orgId }, data: { logo: logo || null } });
  return NextResponse.json({ ok: true });
}
