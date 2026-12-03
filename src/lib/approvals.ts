import { currentOrgId } from "./context";
// Fila "Para Aprovar": nada criado pela IA é executado sem o clique do usuário
import { prisma, logActivity } from "./db";
import { setStatus, deleteCampaign, replyToComment, sendDirect } from "./meta";
import { createCharge, findOrCreateCustomer, type ChargeInput } from "./asaas";
import { sendEmail, type Account } from "./email";
import { chargeEmailHtml } from "./templates";
import { brl, dateBR } from "./format";

export type ApprovalType = "CAMPAIGN" | "EMAIL" | "CHARGE" | "IG_REPLY";

export type EmailPayload = { to: string; subject: string; text: string; account?: Account; inReplyTo?: string; originalFrom?: string; originalSubject?: string; originalSnippet?: string };
export type ChargePayload = {
  customer: { name: string; cpfCnpj: string; email?: string; mobilePhone?: string };
  billingType: ChargeInput["billingType"];
  value: number;
  dueDate: string;
  description?: string;
  sendEmail?: boolean;
};
export type CampaignPayload = { campaignId: string };
export type IgPayload = { kind: "comment" | "dm"; targetId: string; text: string; original: string; from?: string };

export async function createApproval(type: ApprovalType, title: string, summary: string, payload: object, createdBy = "IA") {
  const a = await prisma.approval.create({ data: { organizationId: currentOrgId(), type, title, summary, payload: payload as object, createdBy } });
  await logActivity("aprovacoes", `Nova ação para aprovar: ${title}`);
  return a;
}

// Envia o link de pagamento por e-mail
export async function sendChargeEmail(to: string, customerName: string, details: Awaited<ReturnType<typeof createCharge>>) {
  const p = details.payment;
  return sendEmail({
    to,
    subject: `Cobrança ${brl(p.value)} – vencimento ${dateBR(p.dueDate)}`,
    html: chargeEmailHtml({ customerName, value: p.value, dueDate: p.dueDate, description: p.description, invoiceUrl: p.invoiceUrl, pixPayload: details.pix?.payload, boletoCode: details.boletoCode }),
  });
}

export async function approve(id: string, override?: Record<string, unknown>) {
  const a = await prisma.approval.findUnique({ where: { id } });
  if (!a) throw new Error("Item não encontrado.");
  if (a.status !== "PENDING" && a.status !== "FAILED") throw new Error("Este item já foi decidido.");
  const payload = { ...(a.payload as Record<string, unknown>), ...(override ?? {}) };
  try {
    let result: unknown = null;
    if (a.type === "CAMPAIGN") {
      const p = payload as CampaignPayload;
      const c = await prisma.campaign.findUnique({ where: { id: p.campaignId } });
      if (!c?.metaCampaignId) throw new Error("Campanha ainda não foi criada na Meta.");
      await setStatus({ campaignId: c.metaCampaignId, adSetId: c.metaAdSetId, adId: c.metaAdId }, "ACTIVE");
      await prisma.campaign.update({ where: { id: c.id }, data: { status: "ACTIVE" } });
      result = { metaCampaignId: c.metaCampaignId, status: "ACTIVE" };
    } else if (a.type === "EMAIL") {
      const p = payload as EmailPayload;
      result = await sendEmail({ to: p.to, subject: p.subject, text: p.text, account: p.account, inReplyTo: p.inReplyTo });
    } else if (a.type === "CHARGE") {
      const p = payload as unknown as ChargePayload;
      const customer = await findOrCreateCustomer(p.customer);
      const details = await createCharge({ customerId: customer.id, billingType: p.billingType, value: Number(p.value), dueDate: p.dueDate, description: p.description });
      let emailed = false;
      if (p.sendEmail && p.customer.email) {
        await sendChargeEmail(p.customer.email, p.customer.name, details);
        emailed = true;
      }
      result = { paymentId: details.payment.id, invoiceUrl: details.payment.invoiceUrl, pix: details.pix?.payload, boletoCode: details.boletoCode, emailed };
    } else if (a.type === "IG_REPLY") {
      const p = payload as IgPayload;
      result = p.kind === "comment" ? await replyToComment(p.targetId, p.text) : await sendDirect(p.targetId, p.text);
    }
    const updated = await prisma.approval.update({
      where: { id },
      data: { status: "APPROVED", decidedAt: new Date(), payload: payload as object, result: (result ?? {}) as object, error: null },
    });
    await logActivity("aprovacoes", `Aprovado e executado: ${a.title}`);
    return updated;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await prisma.approval.update({ where: { id }, data: { status: "FAILED", error: msg, payload: payload as object } });
    await logActivity("aprovacoes", `Falha ao executar "${a.title}": ${msg}`, "error");
    throw e;
  }
}

export async function reject(id: string) {
  const a = await prisma.approval.findUnique({ where: { id } });
  if (!a) throw new Error("Item não encontrado.");
  if (a.type === "CAMPAIGN") {
    const c = await prisma.campaign.findUnique({ where: { id: (a.payload as CampaignPayload).campaignId } });
    if (c?.metaCampaignId) await deleteCampaign(c.metaCampaignId).catch(() => {});
    if (c) await prisma.campaign.update({ where: { id: c.id }, data: { status: "REJECTED" } });
  }
  await logActivity("aprovacoes", `Rejeitado: ${a.title}`);
  return prisma.approval.update({ where: { id }, data: { status: "REJECTED", decidedAt: new Date() } });
}
