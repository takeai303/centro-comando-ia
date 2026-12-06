import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { withSystem } from "@/lib/context";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";

export const dynamic = "force-dynamic";

// A tela de cadastro consulta a cada 5 s: quando o Asaas confirmar o pagamento, entra direto no painel
export async function GET() {
  const s = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s) return NextResponse.json({ status: "none" });
  const u = await withSystem(() => prisma.user.findUnique({ where: { id: s.sub }, include: { organization: { select: { status: true, blockedReason: true, invoiceUrl: true, plan: true, expiresAt: true } } } }));
  if (!u) return NextResponse.json({ status: "none" });
  const o = u.organization;
  return NextResponse.json({ status: o.status === "ACTIVE" ? "active" : o.blockedReason || "blocked", invoiceUrl: o.invoiceUrl, plan: o.plan, expiresAt: o.expiresAt });
}
