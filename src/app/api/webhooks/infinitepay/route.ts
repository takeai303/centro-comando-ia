import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { withOrg, currentOrgId } from "@/lib/context";
import { checkOrder, webhookSig } from "@/lib/infinitepay";

// Webhook de venda aprovada da InfinitePay (não é assinado: confirmamos sempre via /payment_check)
export async function POST(req: Request) {
  const sp = new URL(req.url).searchParams;
  const org = sp.get("org") ?? "";
  const sig = sp.get("sig") ?? "";
  const expected = webhookSig(org);
  if (!org || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  const data = await req.json().catch(() => ({}));
  try {
    await withOrg(org, async () => {
      await prisma.webhookEvent.create({ data: { organizationId: currentOrgId(), source: "INFINITEPAY", event: "payment", payload: data } });
      const order = await prisma.infinitePayOrder.findFirst({ where: { orderNsu: String(data.order_nsu ?? "") } });
      if (!order) return;
      await prisma.infinitePayOrder.update({ where: { id: order.id }, data: { transactionNsu: data.transaction_nsu ?? order.transactionNsu, slug: data.invoice_slug ?? order.slug, receiptUrl: data.receipt_url ?? order.receiptUrl } });
      await checkOrder(order.id, { transaction_nsu: data.transaction_nsu, slug: data.invoice_slug });
    });
  } catch (e) {
    console.error("[infinitepay]", e);
    return NextResponse.json({ error: "falha ao confirmar" }, { status: 400 }); // a InfinitePay tenta de novo
  }
  return NextResponse.json({ ok: true });
}
