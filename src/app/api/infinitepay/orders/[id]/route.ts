import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { checkOrder } from "@/lib/infinitepay";
import { sendText } from "@/lib/whatsapp";
import { brl } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */

// check = consultar pagamento; cancel = marcar como cancelado; whatsapp = enviar link para um número
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ action: "check" | "cancel" | "whatsapp"; phone?: string }>(req);
  if (b.action === "check") return checkOrder(id);
  if (b.action === "cancel") return prisma.infinitePayOrder.update({ where: { id }, data: { status: "CANCELED" } });
  if (b.action === "whatsapp") {
    const o = await prisma.infinitePayOrder.findUnique({ where: { id } });
    if (!o?.linkUrl) throw new Error("Link não encontrado.");
    const phone = (b.phone ?? "").replace(/\D/g, "");
    if (phone.length < 10) throw new Error("Informe o WhatsApp com DDI e DDD.");
    await sendText(phone, `Olá${(o.customer as any)?.name ? `, ${(o.customer as any).name.split(" ")[0]}` : ""}! Segue o link para pagamento de *${o.description}* (${brl(o.amount / 100)}):\n${o.linkUrl}\n\nVocê pode pagar com Pix ou cartão. 💚`);
    return { ok: true };
  }
  throw new Error("Ação inválida.");
}, { module: "infinitepay" });
