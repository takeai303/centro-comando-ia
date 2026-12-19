import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { withOrg, withSystem } from "@/lib/context";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";
import { MASTER_ORG_ID } from "@/lib/auth";
import { subscriptionPayments, paymentDetails } from "@/lib/asaas";

export const dynamic = "force-dynamic";

// QR Code Pix da 1ª cobrança da assinatura, mostrado na própria tela de cadastro:
// o cliente paga sem sair do site e a tela já segue sozinha para a próxima oferta
export async function GET() {
  const s = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s) return NextResponse.json({ error: "sem sessão" }, { status: 401 });
  const u = await withSystem(() => prisma.user.findUnique({ where: { id: s.sub }, select: { organization: { select: { asaasSubId: true } } } }));
  const sub = u?.organization.asaasSubId;
  if (!sub) return NextResponse.json({ error: "sem assinatura" }, { status: 404 });
  try {
    const out = await withOrg(MASTER_ORG_ID, async () => {
      const pays = await subscriptionPayments(sub);
      const p = pays.find((x) => x.status === "PENDING" || x.status === "OVERDUE") ?? pays[0];
      if (!p) return null;
      const d = await paymentDetails(p.id, p);
      return d.pix ? { image: d.pix.encodedImage, code: d.pix.payload, value: p.value } : null;
    });
    if (!out) return NextResponse.json({ error: "Pix indisponível" }, { status: 404 });
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
