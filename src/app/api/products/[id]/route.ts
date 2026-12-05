import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { updateProduct, type ProductInput } from "@/lib/products";
import { sendText, sendMedia } from "@/lib/whatsapp";
import { brl } from "@/lib/format";

export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  return updateProduct(id, await body<Partial<ProductInput> & { regenerateLink?: boolean }>(req));
}, { module: "vitrine" });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  await prisma.product.delete({ where: { id } });
  return { ok: true };
}, { module: "vitrine" });

// Enviar o produto pelo WhatsApp (foto por URL – a Evolution aceita URL no campo media – + nome, preço e link)
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const { phone } = await body<{ phone: string }>(req);
  const p = await prisma.product.findUniqueOrThrow({ where: { id } });
  let to = String(phone ?? "").replace(/\D/g, "");
  if (to.length === 10 || to.length === 11) to = `55${to}`;
  if (to.length < 12) throw new Error("Telefone inválido.");
  const text = `*${p.name}*\n${p.description ? `${p.description}\n` : ""}💰 ${brl(p.price)}${p.billing === "monthly" ? "/mês" : ""}${p.paymentLink ? `\n\n👉 Pague aqui (Pix, cartão ou boleto): ${p.paymentLink}` : ""}`;
  if (/^https?:\/\//.test(p.imageUrl)) await sendMedia(to, { mediatype: "image", mimetype: "image/jpeg", base64: p.imageUrl, fileName: "produto.jpg", caption: text }).catch(() => sendText(to, text));
  else await sendText(to, text);
  return { ok: true };
}, { module: "vitrine" });
