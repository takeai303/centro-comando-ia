import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma, logActivity } from "@/lib/db";
import { withOrg, withSystem } from "@/lib/context";
import { validationKey } from "@/lib/asaas-validate";

export const dynamic = "force-dynamic";

// Asaas → Integrações → Mecanismos de segurança (validação de saque via webhook).
// O Asaas pergunta antes de soltar o dinheiro; o painel só aprova o que ele mesmo pediu:
//  • PIX_REFUND: estorno da garantia de 7 dias de um cliente do painel (mesma cobrança, mesmo valor, pedido há pouco)
//  • TRANSFER: saque de comissão de vendedor registrado pelo painel (mesmo valor e chave Pix)
// Qualquer outra operação é recusada (o dono faz pelo app do Asaas normalmente).

const DAY = 86400_000;
const refuse = (why: string) => NextResponse.json({ status: "REFUSED", refuseReason: why });
const idOf = (x: unknown) => (typeof x === "string" ? x : (x as { id?: string } | null)?.id ?? "");

export async function POST(req: Request) {
  const u = new URL(req.url);
  const orgId = u.searchParams.get("org") ?? "";
  const key = validationKey(orgId);
  const got = u.searchParams.get("k") || req.headers.get("asaas-access-token") || "";
  if (!orgId || got.length !== key.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(key))) return refuse("Chave de validação inválida.");
  const data = await req.json().catch(() => ({}));
  const type = String(data.type ?? "");

  if (type === "PIX_REFUND") {
    const r = data.pixRefund ?? {};
    const payId = idOf(r.payment);
    const value = Number(r.value ?? 0);
    const org = payId ? await withSystem(() => prisma.organization.findFirst({ where: { lastPaymentId: payId, refundStatus: { in: ["refunded", "requested"] }, refundAt: { gte: new Date(Date.now() - DAY) } }, select: { name: true, lastPaymentValue: true } })) : null;
    if (!org) {
      // Outros estornos pedidos pelo próprio painel (site, página de vendas, adicionais, vendas da Vitrine)
      const req2 = payId ? await withSystem(() => prisma.webhookEvent.findFirst({ where: { organizationId: orgId, source: "PANEL", event: "REFUND_REQ", createdAt: { gte: new Date(Date.now() - DAY) }, payload: { path: ["payment"], equals: payId } } })).catch(() => null) : null;
      if (!req2) return refuse("Estorno não solicitado pelo painel.");
      await withOrg(orgId, () => logActivity("financeiro", `✅ Estorno Pix aprovado automaticamente: cobrança ${payId} – R$ ${value.toFixed(2).replace(".", ",")}`)).catch(() => {});
      return NextResponse.json({ status: "APPROVED" });
    }
    if (!(value > 0) || value > (org.lastPaymentValue ?? 0) + 0.01) return refuse("Valor do estorno diferente do pago.");
    await withOrg(orgId, () => logActivity("financeiro", `✅ Estorno Pix aprovado automaticamente (garantia 7 dias): ${org.name} – R$ ${value.toFixed(2).replace(".", ",")}`)).catch(() => {});
    return NextResponse.json({ status: "APPROVED" });
  }

  if (type === "TRANSFER") {
    const t = data.transfer ?? {};
    const value = Number(t.value ?? 0);
    const pix = String(t.bankAccount?.pixAddressKey ?? t.pixAddressKey ?? "").trim().toLowerCase();
    const po = await withSystem(() => prisma.sellerPayout.findFirst({ where: { organizationId: orgId, createdAt: { gte: new Date(Date.now() - DAY) }, status: { in: ["processing", "done"] }, OR: [{ transferId: String(t.id ?? "") }, { transferId: "" }] }, orderBy: { createdAt: "desc" } }).catch(() => null));
    if (!po) {
      // Pix manual feito pelo Super Admin no Financeiro do painel
      const ok = t.id ? await withSystem(() => prisma.webhookEvent.findFirst({ where: { organizationId: orgId, source: "PANEL", event: "TRANSFER_OK", createdAt: { gte: new Date(Date.now() - DAY) }, payload: { path: ["id"], equals: String(t.id) } } })).catch(() => null) : null;
      if (ok && Math.abs(Number((ok.payload as { value?: number }).value ?? 0) - value) <= 0.01) return NextResponse.json({ status: "APPROVED" });
      return refuse("Transferência não solicitada pelo painel.");
    }
    if (Math.abs(po.amount - value) > 0.01) return refuse("Valor da transferência diferente do saque.");
    if (pix && po.pixKey && po.pixKey.trim().toLowerCase() !== pix) return refuse("Chave Pix diferente da cadastrada.");
    return NextResponse.json({ status: "APPROVED" });
  }

  return refuse("Operação não iniciada pelo painel: aprove pelo app do Asaas.");
}
