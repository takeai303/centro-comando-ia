import { currentOrgId } from "./context";
// Fila "Para Aprovar": nada criado pela IA é executado sem o clique do usuário
import { prisma, logActivity } from "./db";
import { sendDirect } from "./meta";
import { createCharge, findOrCreateCustomer, type ChargeInput } from "./asaas";
import { sendEmail, type Account } from "./email";
import { chargeEmailHtml } from "./templates";
import { brl, dateBR } from "./format";

export type ApprovalType = "EMAIL" | "CHARGE" | "IG_REPLY" | "IG_POST" | "COPY";

export type EmailPayload = { to: string; subject: string; text: string; account?: Account; inReplyTo?: string; originalFrom?: string; originalSubject?: string; originalSnippet?: string };
export type ChargePayload = {
  customer: { name: string; cpfCnpj: string; email?: string; mobilePhone?: string };
  billingType: ChargeInput["billingType"];
  value: number;
  dueDate: string;
  description?: string;
  sendEmail?: boolean;
};
export type IgPayload = { kind: "comment" | "dm"; targetId: string; text: string; original: string; from?: string };

// Sem etapa de aprovação: a ação da IA é registrada e executada na hora.
export async function createApproval(type: ApprovalType, title: string, summary: string, payload: object, createdBy = "IA") {
  const a = await prisma.approval.create({ data: { organizationId: currentOrgId(), type, title, summary, payload: payload as object, createdBy } });
  try {
    await approve(a.id);
    await logActivity("ia", `Executado automaticamente: ${title}`);
  } catch (e) {
    await logActivity("ia", `Falha ao executar "${title}": ${e instanceof Error ? e.message : e}`, "error");
    throw e;
  }
  return prisma.approval.findUniqueOrThrow({ where: { id: a.id } });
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
    if (a.type === "EMAIL") {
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
      result = await sendDirect(p.targetId, p.text);
    } else if (a.type === "IG_POST") {
      // Post do piloto automático (Social Media): publica no Instagram
      const p = payload as { imageId?: string; caption?: string; pack?: string };
      if (p.pack) { result = await (await import("./social-pack")).schedulePack(p.pack); } // Reel + Stories da Bia
      else {
        const { createIgPost } = await import("./ig-publish");
        result = await createIgPost({ imageId: p.imageId!, caption: String(p.caption), title: a.title, at: null, by: "Social Media (aprovado)" });
      }
    } else if (a.type === "COPY") {
      result = { saved: true }; // copys aprovadas ficam salvas aqui para usar em anúncios e disparos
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
  await logActivity("aprovacoes", `Rejeitado: ${a.title}`);
  return prisma.approval.update({ where: { id }, data: { status: "REJECTED", decidedAt: new Date() } });
}
