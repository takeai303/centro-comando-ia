import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { createSiteSubscription, siteUrl, siteWhatsappMessage } from "@/lib/sites";
import { sendText } from "@/lib/whatsapp";

export const maxDuration = 26;

const EDITABLE = ["name", "category", "description", "phone", "whatsapp", "email", "document", "address", "city", "color", "paymentLink", "status", "price"] as const;

export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<Record<string, unknown>>(req);
  const data: Record<string, unknown> = {};
  for (const k of EDITABLE) if (b[k] !== undefined) data[k] = k === "price" ? Number(b[k]) || 39.9 : typeof b[k] === "string" ? String(b[k]).trim() : b[k];
  if (Array.isArray(b.services)) data.services = (b.services as unknown[]).map(String).filter(Boolean).slice(0, 12);
  if (Array.isArray(b.hours)) data.hours = (b.hours as unknown[]).map(String).filter(Boolean).slice(0, 7);
  if (typeof data.whatsapp === "string") { const w = (data.whatsapp as string).replace(/\D/g, ""); data.whatsapp = w && !w.startsWith("55") ? `55${w}` : w; }
  return prisma.siteClient.update({ where: { id }, data });
}, { module: "sites" });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  await prisma.siteClient.delete({ where: { id } });
  return { ok: true };
}, { module: "sites" });

// subscribe: gera a assinatura Asaas R$ 39,90 · whatsapp: envia a abordagem com o link do site
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ action: "subscribe" | "whatsapp" | "send_invoice"; document?: string; email?: string; text?: string }>(req);
  const site = await prisma.siteClient.findUniqueOrThrow({ where: { id } });
  if (b.action === "subscribe") return createSiteSubscription(id, { document: b.document, email: b.email });
  if (!site.whatsapp) throw new Error("Esta empresa não tem WhatsApp cadastrado.");
  if (b.action === "send_invoice") {
    if (!site.invoiceUrl) throw new Error("Gere o link Asaas primeiro.");
    await sendText(site.whatsapp, `Segue o link para ativar o seu site (${siteUrl(site.slug)}) por R$ ${site.price.toFixed(2).replace(".", ",")}/mês – Pix, cartão ou boleto:\n${site.invoiceUrl}`);
    return { ok: true };
  }
  await sendText(site.whatsapp, b.text?.trim() || siteWhatsappMessage(site));
  return { ok: true };
}, { module: "sites" });
