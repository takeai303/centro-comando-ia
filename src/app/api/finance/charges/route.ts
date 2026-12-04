import { api, body } from "@/lib/api";
import { createCharge, findOrCreateCustomer } from "@/lib/asaas";
import { sendChargeEmail, type ChargePayload } from "@/lib/approvals";
import { logActivity } from "@/lib/db";

export const maxDuration = 30;

// Cobrança criada manualmente pelo usuário: executa direto (sem fila)
export const POST = api(async (req) => {
  const p = await body<ChargePayload>(req);
  if (!p.customer?.name || !p.customer?.cpfCnpj) throw new Error("Nome e CPF/CNPJ do cliente são obrigatórios.");
  if (!p.value || Number(p.value) <= 0) throw new Error("Valor inválido.");
  const customer = await findOrCreateCustomer(p.customer);
  const x = p as ChargePayload & { installmentCount?: number; discountValue?: number; discountType?: "FIXED" | "PERCENTAGE"; interestPercent?: number; finePercent?: number };
  const details = await createCharge({
    customerId: customer.id, billingType: p.billingType, value: Number(p.value), dueDate: p.dueDate, description: p.description,
    installmentCount: Number(x.installmentCount) || undefined, discountValue: Number(x.discountValue) || undefined, discountType: x.discountType,
    interestPercent: Number(x.interestPercent) || undefined, finePercent: Number(x.finePercent) || undefined,
  });
  let emailed = false;
  if (p.sendEmail && p.customer.email) {
    await sendChargeEmail(p.customer.email, p.customer.name, details);
    emailed = true;
  }
  await logActivity("financeiro", `Cobrança de R$ ${Number(p.value).toFixed(2)} criada para ${p.customer.name}`);
  return { ...details, emailed };
}, { module: "financeiro" });
