import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withOrg, withSystem } from "@/lib/context";
import { approvalToken } from "@/lib/autopilot";

export const dynamic = "force-dynamic";

// Aprovar/recusar pelo link do WhatsApp (piloto automático dos especialistas)
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { id?: string; t?: string; action?: string };
  const id = String(b.id ?? "");
  if (!id || b.t !== approvalToken(id)) return NextResponse.json({ error: "Link inválido." }, { status: 403 });
  const a = await withSystem(() => prisma.approval.findUnique({ where: { id }, select: { organizationId: true, status: true } }));
  if (!a) return NextResponse.json({ error: "Item não encontrado." }, { status: 404 });
  try {
    const { approve, reject } = await import("@/lib/approvals");
    const r = await withOrg(a.organizationId, () => (b.action === "reject" ? reject(id) : approve(id)));
    return NextResponse.json({ status: r.status });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
