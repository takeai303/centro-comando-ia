import { NextResponse } from "next/server";
import { prisma, logActivity } from "@/lib/db";
import { getConfig } from "@/lib/settings";
import { mirrorPayment, type AsaasPayment } from "@/lib/asaas";
import { brl } from "@/lib/format";

// Webhook do Asaas: configure em Asaas > Integrações > Webhooks com o token de autenticação
export async function POST(req: Request) {
  const cfg = await getConfig();
  if (cfg.ASAAS_WEBHOOK_TOKEN && req.headers.get("asaas-access-token") !== cfg.ASAAS_WEBHOOK_TOKEN) {
    return NextResponse.json({ error: "token inválido" }, { status: 401 });
  }
  const data = await req.json().catch(() => ({}));
  const event: string = data.event ?? "UNKNOWN";
  await prisma.webhookEvent.create({ data: { source: "ASAAS", event, payload: data } });
  const payment = data.payment as AsaasPayment | undefined;
  if (payment?.id) {
    await mirrorPayment(payment);
    if (event === "PAYMENT_RECEIVED" || event === "PAYMENT_CONFIRMED") {
      await logActivity("financeiro", `💰 Pagamento ${event === "PAYMENT_RECEIVED" ? "recebido" : "confirmado"}: ${brl(payment.value)} (${payment.billingType})`);
    } else if (event === "PAYMENT_OVERDUE") {
      await logActivity("financeiro", `Cobrança vencida: ${brl(payment.value)}`, "warn");
    }
  }
  // Asaas exige resposta 200 para não pausar a fila de webhooks
  return NextResponse.json({ received: true });
}
