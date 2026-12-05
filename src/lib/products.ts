// Vitrine de produtos: cada produto ganha um link de pagamento Asaas (Pix, cartão ou boleto)
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { getConfig } from "./settings";
import { createPaymentLink, deletePaymentLink } from "./asaas";

export type ProductInput = { name: string; description?: string; price: number; imageUrl?: string; paymentLink?: string; billing?: "single" | "monthly"; active?: boolean; keywords?: string };

async function asaasLink(name: string, description: string, price: number, billing: string) {
  const cfg = await getConfig();
  if (!cfg.ASAAS_API_KEY || !(price > 0)) return null;
  const l = (await createPaymentLink({ name: name.slice(0, 80), description: description.slice(0, 400) || name, value: price, billingType: "UNDEFINED", chargeType: billing === "monthly" ? "RECURRENT" : "DETACHED", subscriptionCycle: "MONTHLY" })) as { id: string; url: string };
  return l;
}

export async function createProduct(b: ProductInput) {
  if (!b.name?.trim()) throw new Error("Informe o nome do produto.");
  const price = Number(String(b.price).replace(",", "."));
  if (!(price >= 0)) throw new Error("Preço inválido.");
  const billing = b.billing === "monthly" ? "monthly" : "single";
  let paymentLink = String(b.paymentLink ?? "").trim();
  let asaasLinkId: string | null = null;
  if (!paymentLink) {
    const l = await asaasLink(b.name, b.description ?? "", price, billing);
    if (l) { paymentLink = l.url; asaasLinkId = l.id; }
  }
  const count = await prisma.product.count({ where: { organizationId: currentOrgId() } });
  return prisma.product.create({ data: { organizationId: currentOrgId(), name: b.name.trim(), description: b.description ?? "", price, imageUrl: b.imageUrl ?? "", paymentLink, asaasLinkId, billing, position: count, keywords: (b.keywords ?? "").slice(0, 500) } });
}

export async function updateProduct(id: string, b: Partial<ProductInput> & { regenerateLink?: boolean }) {
  const cur = await prisma.product.findUniqueOrThrow({ where: { id } });
  const data: Record<string, unknown> = {};
  for (const k of ["name", "description", "imageUrl", "paymentLink", "billing", "active", "keywords"] as const) if (b[k] !== undefined) data[k] = b[k];
  if (b.price !== undefined) data.price = Number(String(b.price).replace(",", "."));
  const priceChanged = data.price !== undefined && data.price !== cur.price;
  if ((b.regenerateLink || priceChanged) && cur.asaasLinkId) {
    await deletePaymentLink(cur.asaasLinkId).catch(() => {});
    const l = await asaasLink(String(data.name ?? cur.name), String(data.description ?? cur.description), Number(data.price ?? cur.price), String(data.billing ?? cur.billing));
    if (l) { data.paymentLink = l.url; data.asaasLinkId = l.id; }
  } else if (b.regenerateLink && !cur.asaasLinkId) {
    const l = await asaasLink(String(data.name ?? cur.name), String(data.description ?? cur.description), Number(data.price ?? cur.price), String(data.billing ?? cur.billing));
    if (l) { data.paymentLink = l.url; data.asaasLinkId = l.id; }
  }
  return prisma.product.update({ where: { id }, data });
}
