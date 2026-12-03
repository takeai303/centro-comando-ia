import { api, body } from "@/lib/api";
import { cancelCharge, paymentDetails } from "@/lib/asaas";
import { sendChargeEmail } from "@/lib/approvals";

export const dynamic = "force-dynamic";

export const GET = api(async (_req, ctx) => paymentDetails((await ctx.params).id), { module: "financeiro" });
export const DELETE = api(async (_req, ctx) => cancelCharge((await ctx.params).id), { module: "financeiro" });

// Envia o link da cobrança por e-mail
export const POST = api(async (req, ctx) => {
  const { email, name } = await body<{ email: string; name: string }>(req);
  if (!email) throw new Error("Informe o e-mail do cliente.");
  const details = await paymentDetails((await ctx.params).id);
  return sendChargeEmail(email, name || "cliente", details);
}, { module: "financeiro" });
