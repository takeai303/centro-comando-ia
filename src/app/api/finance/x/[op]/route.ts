import { api, body } from "@/lib/api";
import * as A from "@/lib/asaas";
import { logActivity, prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/* eslint-disable @typescript-eslint/no-explicit-any */

// Consultas do Asaas: assinaturas, links, notas fiscais, serviços municipais, extrato, transferências
export const GET = api(async (req, ctx) => {
  const { op } = await ctx.params;
  const sp = new URL(req.url).searchParams;
  switch (op) {
    case "subscriptions": return A.listSubscriptions();
    case "links": return A.listPaymentLinks();
    case "invoices": return A.listInvoices(sp.get("status") || undefined);
    case "municipal": return A.municipalServices(sp.get("q") || undefined);
    case "fiscal": return { info: await A.fiscalInfo() };
    case "statement": {
      const end = sp.get("end") || new Date().toISOString().slice(0, 10);
      const start = sp.get("start") || new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
      return A.financialTransactions(start, end);
    }
    case "transfers": return A.listTransfers();
    case "customers": return A.listCustomers(sp.get("q") || undefined);
  }
  throw new Error("Operação desconhecida.");
}, { module: "financeiro" });

// Ações do Asaas
export const POST = api(async (req, ctx, app) => {
  const { op } = await ctx.params;
  const b = await body<any>(req);
  const customerId = async () => b.customerId || (await A.findOrCreateCustomer(b.customer)).id;
  let r: unknown;
  switch (op) {
    case "refund": r = await A.refundCharge(b.id, b.value ? Number(b.value) : undefined, b.description); break;
    case "cash": r = await A.receiveInCash(b.id, Number(b.value), b.date); break;
    case "restore": r = await A.restoreCharge(b.id); break;
    case "subscription": r = await A.createSubscription({ ...b, customerId: await customerId(), value: Number(b.value) }); break;
    case "cancelSubscription": r = await A.cancelSubscription(b.id); break;
    case "link": r = await A.createPaymentLink({ ...b, value: b.value ? Number(b.value) : undefined }); break;
    case "deleteLink": r = await A.deletePaymentLink(b.id); break;
    case "invoice": r = await A.scheduleInvoice({ ...b, value: Number(b.value), iss: b.iss ? Number(b.iss) : 0, ...(b.payment ? {} : { customer: await customerId() }) }); break;
    case "authorizeInvoice": r = await A.authorizeInvoice(b.id); break;
    case "cancelInvoice": r = await A.cancelInvoice(b.id); break;
    case "transfer":
      if (!b.confirm) throw new Error("Confirme a transferência.");
      r = await A.pixTransfer({ value: Number(b.value), pixAddressKey: b.pixAddressKey, pixAddressKeyType: b.pixAddressKeyType, description: b.description });
      // Feita pelo Super Admin logado: a validação automática do Asaas (Mecanismos de segurança) aprova esta transferência
      if (app.isSuperAdmin && !app.impersonating && (r as any)?.id) await prisma.webhookEvent.create({ data: { organizationId: currentOrgId(), source: "PANEL", event: "TRANSFER_OK", payload: { id: String((r as any).id), value: Number(b.value) } } }).catch(() => {});
      break;
    case "deleteCustomer": r = await A.deleteCustomer(b.id); break;
    default: throw new Error("Operação desconhecida.");
  }
  await logActivity("financeiro", `Asaas: ${op} executado`);
  return r ?? { ok: true };
}, { module: "financeiro" });
