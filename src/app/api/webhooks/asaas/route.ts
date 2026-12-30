import { attributeSeller, announceSale } from "@/lib/sales";
import { onProductOrderPaid, productOrderRef, sendOrgEmail } from "@/lib/funnel";
import { NextResponse } from "next/server";
import { prisma, logActivity } from "@/lib/db";
import { getConfig } from "@/lib/settings";
import { withOrg, withSystem, currentOrgId } from "@/lib/context";
import { WA_MAX } from "@/lib/wa-connections";
import { onPanelPayment, onPanelRefund, onUpgradePayment, parseRef } from "@/lib/billing";
import { attributePanelPayment } from "@/lib/affiliates";
import { deliverSiteOrder, onPreviewSitePaid } from "@/lib/site-order";

// Assinatura do painel (vendida pela Matriz): "PLAN_<plano>_<setor>_<cliente>", "UPGRADE_<plano>_<cliente>", "PANEL_<cliente>"
// ou, sem referência, pelo id da assinatura (principal ou do upgrade pendente)
async function panelOrgOf(ref: string, subId?: string) {
  const r = parseRef(ref);
  if (r) return r;
  if (!subId) return null;
  const o = await withSystem(() => prisma.organization.findFirst({ where: { OR: [{ asaasSubId: subId }, { pendingUpgrade: { path: ["subId"], equals: subId } }] }, select: { id: true, asaasSubId: true, pendingUpgrade: true } }));
  if (!o) return null;
  const pend = (o.pendingUpgrade ?? {}) as { subId?: string; tier?: string };
  if (pend.subId === subId && pend.tier) return { kind: "upgrade" as const, tier: pend.tier, sector: "", orgId: o.id };
  return { kind: "panel" as const, tier: "", sector: "", orgId: o.id };
}
import { orgFromQuery } from "@/lib/webhook-org";
import { autoInvoice, getCustomer, mirrorPayment, type AsaasPayment } from "@/lib/asaas";
import { brl } from "@/lib/format";
import { alert } from "@/lib/crm";
import { sendText } from "@/lib/whatsapp";

// Webhook do Asaas por cliente: /api/webhooks/asaas?org=<organizationId>
export async function POST(req: Request) {
  const orgId = await orgFromQuery(req);
  if (!orgId) return NextResponse.json({ error: "organização inválida" }, { status: 404 });
  return withOrg(orgId, async () => {
    const cfg = await getConfig();
    if (cfg.ASAAS_WEBHOOK_TOKEN && req.headers.get("asaas-access-token") !== cfg.ASAAS_WEBHOOK_TOKEN) {
      return NextResponse.json({ error: "token inválido" }, { status: 401 });
    }
    const data = await req.json().catch(() => ({}));
    const event: string = data.event ?? "UNKNOWN";
    await prisma.webhookEvent.create({ data: { organizationId: currentOrgId(), source: "ASAAS", event, payload: data } });
    if (event.startsWith("INVOICE_")) await logActivity("financeiro", `Nota fiscal: ${event.replace("INVOICE_", "").toLowerCase()} (${data.invoice?.number ?? data.invoice?.id ?? ""})`);
    // Nota fiscal autorizada: a IA envia o PDF para o cliente no WhatsApp e no e-mail
    if (event === "INVOICE_AUTHORIZED" && data.invoice?.customer) {
      const inv = data.invoice as { id: string; customer: string; pdfUrl?: string; number?: string; value?: number; serviceDescription?: string };
      const sent = await prisma.webhookEvent.count({ where: { organizationId: currentOrgId(), source: "ASAAS", event: "INVOICE_AUTHORIZED", payload: { path: ["invoice", "id"], equals: inv.id } } }).catch(() => 1);
      if (sent <= 1 && inv.pdfUrl) {
        const cli = await getCustomer(inv.customer).catch(() => null);
        const first = String(cli?.name ?? "").split(" ")[0];
        const text = `Olá${first ? ` ${first}` : ""}! 🧾 Sua nota fiscal${inv.number ? ` nº ${inv.number}` : ""} foi emitida${inv.value ? ` (${brl(inv.value)})` : ""}.\n\nBaixe aqui: ${inv.pdfUrl}\n\nEla também foi enviada para o seu e-mail. Obrigado pela confiança!`;
        const phone = String(cli?.mobilePhone || cli?.phone || "").replace(/\D/g, "");
        if (phone) await sendText(phone.startsWith("55") ? phone : `55${phone}`, text).catch(() => {});
        if (cli?.email) await sendOrgEmail(cli.email, cli.name ?? "", `Sua nota fiscal${inv.number ? ` nº ${inv.number}` : ""}`, text).catch(() => {});
        await logActivity("financeiro", `🧾 Nota fiscal enviada ao cliente${cli?.name ? ` ${cli.name}` : ""} (WhatsApp${cli?.email ? " e e-mail" : ""})`);
      }
    }
    const payment = data.payment as AsaasPayment | undefined;
    if (payment?.id) {
      await mirrorPayment(payment);
      // Clientes de Sites: assinatura paga ativa o site; vencida marca inadimplente
      const subId = (payment as AsaasPayment & { subscription?: string }).subscription;
      const linkId = (payment as AsaasPayment & { paymentLink?: string }).paymentLink;
      let site = subId ? await prisma.siteClient.findFirst({ where: { organizationId: currentOrgId(), asaasSubscriptionId: subId } }) : null;
      // Pagamento feito pelo link recorrente de ativação (Passo 2): vincula a assinatura criada pelo Asaas ao site
      if (!site && linkId) {
        site = await prisma.siteClient.findFirst({ where: { organizationId: currentOrgId(), asaasLinkId: linkId } });
        if (site && subId && !site.asaasSubscriptionId) site = await prisma.siteClient.update({ where: { id: site.id }, data: { asaasSubscriptionId: subId, ...(payment.invoiceUrl ? { invoiceUrl: payment.invoiceUrl } : {}) } });
      }
      // Criação do site (pagamento único) gerada no checkout próprio: referência "site:{id}"
      const extRef = String((payment as AsaasPayment & { externalReference?: string }).externalReference ?? "");
      if (!site && extRef.startsWith("site:")) site = await prisma.siteClient.findFirst({ where: { organizationId: currentOrgId(), id: extRef.slice(5) } });
      if (event === "PAYMENT_RECEIVED" || event === "PAYMENT_CONFIRMED") {
        await logActivity("financeiro", `💰 Pagamento ${event === "PAYMENT_RECEIVED" ? "recebido" : "confirmado"}: ${brl(payment.value)} (${payment.billingType})${site ? ` – Site ${site.name}` : ""}`);
        // Pedido de site feito pelo WhatsApp: pagou → a IA cria o site e entrega o link no ar
        if (site?.status === "order") await deliverSiteOrder(site.id, payment).catch((e) => logActivity("sites", `Erro ao gerar o site pago de ${site!.name}: ${(e as Error).message}`, "error"));
        // Prévia (disparo/radar) paga pela 1ª vez → pede os dados completos e finaliza o site; renovação → só mantém ativo
        else if (site && !(site.content as { paidAt?: string } | null)?.paidAt) await onPreviewSitePaid(site.id, payment).catch(() => prisma.siteClient.update({ where: { id: site.id }, data: { status: "active" } }));
        else if (site) await prisma.siteClient.update({ where: { id: site.id }, data: { status: "active" } });
        // Cartão gera CONFIRMED e depois RECEIVED para o mesmo pagamento: avisa (som + notificação) só uma vez
        const seen = await prisma.webhookEvent.count({ where: { organizationId: currentOrgId(), source: "ASAAS", event: { in: ["PAYMENT_RECEIVED", "PAYMENT_CONFIRMED"] }, payload: { path: ["payment", "id"], equals: payment.id } } }).catch(() => 1);
        if (seen <= 1) await alert(site ? `Venda aprovada ${brl(payment.value)} – Site ${site.name} ativado` : `Venda aprovada ${brl(payment.value)}${payment.description ? ` – ${String(payment.description).slice(0, 60)}` : " – Asaas"}`, "pagamento");
        // Vendedor pelo código no externalReference (ex.: "src=JOAO") + aviso para a equipe
        const ref = String((payment as AsaasPayment & { externalReference?: string }).externalReference ?? "");
        // Conexão de WhatsApp adicional (vendida pela Matriz): libera +1 QR Code para o cliente (máx. 4).
        // Cada assinatura libera só uma vez — as renovações mensais não somam novas conexões.
        if (ref.startsWith("ADDON_WA_")) {
          const target = ref.slice("ADDON_WA_".length);
          const key = subId || payment.id;
          const msg = await withSystem(async () => {
            const org = await prisma.organization.findUnique({ where: { id: target }, select: { name: true, waLimit: true, waAddonSubs: true } });
            if (!org) return `Conexão WhatsApp adicional paga, mas o cliente ${target} não foi encontrado.`;
            const subs = Array.isArray(org.waAddonSubs) ? (org.waAddonSubs as string[]) : [];
            if (subs.includes(key)) return "";
            const waLimit = Math.min(WA_MAX, (org.waLimit ?? 1) + 1);
            await prisma.organization.update({ where: { id: target }, data: { waLimit, waAddonSubs: [...subs, key] } });
            return `📲 Conexão WhatsApp adicional liberada para ${org.name}: agora ${waLimit} de ${WA_MAX} conexões.`;
          });
          if (msg) { await logActivity("financeiro", msg); await alert(msg, "pagamento").catch(() => {}); }
        }
        // Pacote de créditos de IA (vendido pela Matriz): "CRED_<pacote>_<cliente>"
        if (ref.startsWith("CRED_")) {
          const msg = await (await import("@/lib/credits")).onCreditPayment(ref, payment.id).catch((e) => `Erro ao liberar créditos: ${(e as Error).message}`);
          if (msg) { await logActivity("financeiro", msg); await alert(msg, "pagamento").catch(() => {}); }
        }
        // Painel Scala AI pago (cadastro pelo link ou renovação): libera/renova automaticamente
        const panel = productOrderRef(ref) ? null : await panelOrgOf(ref, subId); // pedido da Vitrine nunca é assinatura do painel
        if (panel) {
          const msg = await (panel.kind === "upgrade" ? onUpgradePayment(panel.orgId, panel.tier, { ...payment, subscription: subId }) : onPanelPayment(panel.orgId, payment, panel))
            .catch((e) => `Erro ao liberar painel: ${(e as Error).message}`);
          if (msg) await logActivity("financeiro", msg);
          // Cliente indicado por vendedor: comissão com split (Wallet ID) ou "Comissão Pendente de Wallet ID"
          await attributePanelPayment(panel.orgId, payment as AsaasPayment & { split?: unknown }).catch(() => {});
        }
        // Produto da Vitrine comprado no checkout: parabéns + link de acesso (WhatsApp e e-mail) e oferta seguinte programada
        const orderId = productOrderRef(ref);
        if (orderId) { const msg = await onProductOrderPaid(orderId, payment.id, subId).catch((e) => `Erro no funil do produto: ${(e as Error).message}`); if (msg) await logActivity("vitrine", msg); }
        const code = ref.match(/src=([\w-]+)/i)?.[1] ?? "";
        if (code) {
          const seller = await attributeSeller(code, "", "");
          if (seller) await prisma.payment.update({ where: { id: payment.id }, data: { sellerId: seller.id, commissionPct: seller.commissionPct, commissionStatus: Array.isArray((payment as { split?: unknown[] }).split) && (payment as { split?: unknown[] }).split!.length ? "split" : "balance" } }).catch(() => {});
        }
        // Nota fiscal automática (se ligada em Financeiro → Notas fiscais)
        if (seen <= 1) { const nf = await autoInvoice(payment).catch((e) => `Erro na nota fiscal automática: ${(e as Error).message}`); if (nf) await logActivity("financeiro", nf, nf.startsWith("Erro") ? "warn" : "info"); }
        if (seen <= 1) await announceSale(`💰 Venda aprovada (Asaas): ${brl(payment.value)}${site ? ` – Site ${site.name}` : payment.description ? ` – ${payment.description}` : ""}`).catch(() => {});
      } else if (event === "PAYMENT_REFUNDED") {
        const ref = String((payment as AsaasPayment & { externalReference?: string }).externalReference ?? "");
        const panel = productOrderRef(ref) ? null : await panelOrgOf(ref, subId); // pedido da Vitrine nunca é assinatura do painel
        if (panel) { const msg = await onPanelRefund(panel.orgId, payment).catch(() => ""); if (msg) await logActivity("financeiro", msg); }
        if (site) { await prisma.siteClient.update({ where: { id: site.id }, data: { status: "overdue" } }); await logActivity("sites", `Estorno do site ${site.name}: ${brl(payment.value)}`, "warn"); }
      } else if (event === "PAYMENT_OVERDUE") {
        await logActivity("financeiro", `Cobrança vencida: ${brl(payment.value)}${site ? ` – Site ${site.name}` : ""}`, "warn");
        // Só fica inadimplente quem já tinha pago antes (prévia nunca paga continua prévia, com o minuto de amostra)
        if (site && (site.content as { paidAt?: string } | null)?.paidAt) await prisma.siteClient.update({ where: { id: site.id }, data: { status: "overdue" } });
      }
    }
    // Asaas exige resposta 200 para não pausar a fila de webhooks
    return NextResponse.json({ received: true });
  });
}
