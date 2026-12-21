import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withOrg } from "@/lib/context";
import { getConfig } from "@/lib/settings";
import { parseSale, recordExternalSale } from "@/lib/sales";
import { withSystem } from "@/lib/context";
import { renewClient } from "@/lib/subscription";
import { logActivity } from "@/lib/db";

export const dynamic = "force-dynamic";

// Webhook universal de vendas externas: Hotmart (PURCHASE_APPROVED) e PerfectPay (approved)
export async function POST(req: Request) {
  const url = new URL(req.url);
  const orgId = url.searchParams.get("org");
  const token = url.searchParams.get("token");
  if (!orgId) return NextResponse.json({ error: "org ausente" }, { status: 400 });
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { id: true, isMaster: true } });
  if (!org) return NextResponse.json({ error: "organização inválida" }, { status: 404 });
  const raw = await req.text();
  let body: unknown = {};
  try { body = JSON.parse(raw); } catch { body = Object.fromEntries(new URLSearchParams(raw)); }
  return withOrg(org.id, async () => {
    const cfg = await getConfig();
    if (!cfg.EXTERNAL_SALES_TOKEN || cfg.EXTERNAL_SALES_TOKEN !== token) return NextResponse.json({ error: "token inválido" }, { status: 401 });
    await prisma.webhookEvent.create({ data: { organizationId: org.id, source: "EXTERNAL_SALES", event: (url.searchParams.get("platform") ? url.searchParams.get("platform") + ":" : "") + String((body as { event?: string }).event ?? (body as { sale_status_enum_key?: string }).sale_status_enum_key ?? "unknown"), payload: body as never } }).catch(() => {});
    const platform = (url.searchParams.get("platform") ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") || undefined;
    const p = parseSale(body, platform);
    if (!p) return NextResponse.json({ ok: true, ignored: "formato não reconhecido" });
    const result = await recordExternalSale(p, body);
    // Venda do PAINEL na Matriz (Hotmart/PerfectPay): renova sozinho o cliente com o mesmo e-mail (+30 dias ou +1 ano)
    if (org.isMaster && p.approved && p.buyerEmail) {
      const tag = `[venda ${p.platform} ${p.externalId}]`;
      const done = await prisma.activityLog.findFirst({ where: { organizationId: org.id, message: { contains: tag } } });
      const client = done ? null : await findClient(p.buyerEmail, p.buyerDoc);
      if (!done && !client) {
        const { detectPlan, addPendingPurchase, welcomeText } = await import("@/lib/panel-purchase");
        const plan = detectPlan(p.product, p.value);
        if (plan && await addPendingPurchase({ email: p.buyerEmail, phone: p.buyerPhone, name: p.buyerName, ...plan, product: p.product, value: p.value, at: new Date().toISOString(), ref: `${p.platform}:${p.externalId}`, doc: p.buyerDoc || "" })) {
          const { sendOrgEmail, sendWa } = await import("@/lib/funnel");
          const text = welcomeText(p.buyerName);
          await sendWa(p.buyerPhone, text).catch(() => false);
          await sendOrgEmail(p.buyerEmail, p.buyerName, "Sua Compra Foi Aprovada! Bem-vindo à Scala AI", text).catch(() => false);
          await logActivity("admin", `Compra do plano ${plan.tier} (${plan.cycle}) por ${p.buyerEmail} sem conta ainda: plano guardado para o cadastro ${tag}`);
        }
      }
      const { detectPlan } = await import("@/lib/panel-purchase");
      const bought = detectPlan(p.product, p.value);
      if (client && !client.organization.isMaster && bought) {
        const plan = bought.cycle === "anual" || /anual|annual|12\s*meses|1\s*ano|yearly/i.test(p.product) ? "anual" : "mensal";
        await withSystem(() => renewClient(client.organizationId, plan, `${p.platform} ${p.product}`));
        // Guarda o pagamento (para o botão de reembolso da garantia achar a venda na plataforma)
        await withSystem(() => prisma.organization.update({ where: { id: client.organizationId }, data: { lastPaymentId: p.externalId, lastPaymentMethod: p.platform, lastPaymentValue: p.value, refundStatus: "", ...(client.organization.paidAt ? {} : { paidAt: new Date() }), ...(p.buyerDoc && !client.organization.document ? { document: p.buyerDoc } : {}) } }));
        // Upsell/downsell comprado depois (Agência R$ 497, PME R$ 397): sobe o plano na hora
        const { planRank } = await import("@/lib/modules");
        if (planRank(bought.tier) > planRank(client.organization.planTier || "")) {
          const { applyPlan } = await import("@/lib/billing");
          await applyPlan(client.organizationId, bought.tier, bought.keys, client.organization.sector || "");
          await logActivity("admin", `Plano de ${client.organization.name} atualizado para ${bought.tier} pela compra ${tag}`);
        }
        await logActivity("admin", `Assinatura renovada automaticamente: ${client.organization.name} (${plan}) ${tag}`);
      }
      // Order bump comprado na PerfectPay (Site, Página de Vendas, Scripts de Vendas): entrega na hora
      if (!done && !bought) {
        const n = p.product.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
        const key = /pagina de vendas/.test(n) ? "site_order_vendas" : /link na bio/.test(n) ? "site_order_bio" : /\bsite\b/.test(n) ? "site_order" : /script|prompt/.test(n) ? "prompts_premium" : "";
        if (key) {
          const { deliverUnlocks, sendWa } = await import("@/lib/funnel");
          const notes = await deliverUnlocks({ id: p.externalId, email: p.buyerEmail, phone: p.buyerPhone, name: p.buyerName, buyerOrgId: client?.organizationId ?? "" }, [{ unlockKey: key, name: p.product }]).catch(() => [] as string[]);
          if (notes.length) await sendWa(p.buyerPhone, `🎉 Seu adicional *${p.product}* foi confirmado!\n\n${notes.join("\n")}`).catch(() => false);
          await logActivity("admin", `Order bump entregue: ${p.product} para ${p.buyerEmail} ${tag}`);
        }
      }
    }
    // Estorno, chargeback ou cancelamento da assinatura do PLANO (Kiwify, PerfectPay, Hotmart…): bloqueia o painel na hora
    if (org.isMaster && p.refunded && (p.buyerEmail || p.buyerDoc)) {
      const { detectPlan, removePendingFor } = await import("@/lib/panel-purchase");
      const n = p.product.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const isBump = /script|prompt|site premium|site completo|pagina de vendas|link na bio/.test(n) && !/scala ai/.test(n);
      const isPanel = !isBump && (Boolean(detectPlan(p.product, p.value)) || /scala ai|scala|lancha|yacht/.test(n));
      if (isPanel) {
        await removePendingFor(p.buyerEmail, p.buyerPhone || "", p.buyerDoc || "").catch(() => {});
        const u = await findClient(p.buyerEmail, p.buyerDoc);
        if (u && !u.organization.isMaster && u.organization.status === "ACTIVE") {
          await withSystem(() => prisma.organization.update({ where: { id: u.organizationId }, data: { status: "BLOCKED", blockedReason: "refunded" } }));
          await logActivity("admin", `🚫 Painel bloqueado: ${u.organization.name} teve estorno/cancelamento na ${p.platform} (${p.product})`, "warn");
        }
      }
    }
    return NextResponse.json(result);
  });
}

// Cliente do painel pelo e-mail da compra ou, se não achar, pelo CPF/CNPJ do comprador
async function findClient(email: string, doc?: string) {
  const byEmail = email ? await withSystem(() => prisma.user.findUnique({ where: { email }, include: { organization: true } })) : null;
  if (byEmail) return byEmail;
  const d = (doc ?? "").replace(/\D/g, "");
  if (d.length < 11) return null;
  return withSystem(() => prisma.user.findFirst({ where: { organization: { document: d, isMaster: false } }, include: { organization: true }, orderBy: { createdAt: "asc" } }));
}
