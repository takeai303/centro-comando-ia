import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { withOrg, currentOrgId } from "@/lib/context";
import { markPaid, webhookSig } from "@/lib/infinitepay";

/* eslint-disable @typescript-eslint/no-explicit-any */
// Webhook de venda aprovada da InfinitePay.
// Chamado pela Netlify Function pública /.netlify/functions/infinitepay-webhook (e também direto nesta rota).
// A InfinitePay não assina o webhook: a URL de cada link leva ?org=&sig= (HMAC) gerados por nós.
export async function POST(req: Request) {
  const sp = new URL(req.url).searchParams;
  const org = sp.get("org") ?? "";
  const sig = sp.get("sig") ?? "";
  const expected = webhookSig(org);
  if (!org || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return NextResponse.json({ success: false, error: "não autorizado" }, { status: 401 });
  }
  const data: any = await req.json().catch(() => ({}));
  try {
    await withOrg(org, async () => {
      const organizationId = currentOrgId();
      await prisma.webhookEvent.create({ data: { organizationId, source: "INFINITEPAY", event: "payment", payload: data } });
      const paid = Number(data.paid_amount ?? 0);
      const nsu = String(data.order_nsu ?? "");
      const slug = data.invoice_slug ? String(data.invoice_slug) : "";
      let order = await prisma.infinitePayOrder.findFirst({
        where: { organizationId, OR: [...(nsu ? [{ orderNsu: nsu }] : []), ...(slug ? [{ slug }] : [])] },
      });
      if (!order && paid > 0) {
        // Venda de um link criado fora do painel: registra mesmo assim para entrar no faturamento
        order = await prisma.infinitePayOrder.create({
          data: { organizationId, orderNsu: nsu || `ext-${slug || Date.now().toString(36)}`, description: "Venda InfinitePay", amount: Number(data.amount ?? paid), items: data.items ?? [], slug: slug || null, source: "link" },
        });
      }
      if (!order || !(paid > 0)) return;
      await markPaid(order.id, {
        paidAmount: paid, method: data.capture_method ?? null, installments: Number(data.installments ?? 1),
        transactionNsu: data.transaction_nsu ?? null, slug: slug || null, receiptUrl: data.receipt_url ?? null,
      });
    });
  } catch (e) {
    console.error("[infinitepay]", e);
    return NextResponse.json({ success: false, error: "falha ao registrar" }, { status: 400 }); // a InfinitePay tenta de novo
  }
  return NextResponse.json({ success: true });
}
