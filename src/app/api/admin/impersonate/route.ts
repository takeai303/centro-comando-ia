import { NextResponse } from "next/server";
import { body } from "@/lib/api";
import { getContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { withOrg } from "@/lib/context";
import { logActivity } from "@/lib/db";
import { SESSION_COOKIE, signSession, cookieOptions } from "@/lib/jwt";

// "Acessar como cliente": troca a sessão do Super Admin para a organização do cliente
export async function POST(req: Request) {
  const app = await getContext();
  if (!app?.isSuperAdmin) return NextResponse.json({ error: "Apenas o Super Admin." }, { status: 403 });
  const { orgId } = await body<{ orgId: string }>(req);
  const org = await prisma.organization.findUnique({ where: { id: orgId } });
  if (!org) return NextResponse.json({ error: "Cliente não encontrado." }, { status: 404 });
  await withOrg(org.id, () => logActivity("suporte", `Super Admin (${app.email}) acessou o painel para suporte`));
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await signSession({ sub: app.userId, email: app.email, name: app.name, org: org.id, imp: !org.isMaster }), cookieOptions());
  return res;
}

// "Voltar ao Super Admin"
export async function DELETE() {
  const app = await getContext();
  if (!app?.isSuperAdmin) return NextResponse.json({ error: "Apenas o Super Admin." }, { status: 403 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await signSession({ sub: app.userId, email: app.email, name: app.name }), cookieOptions());
  return res;
}
