// Vitrine de produtos: cada produto ganha um link de pagamento próprio (Pix ou cartão de crédito, sem boleto)
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { getConfig } from "./settings";
import { deletePaymentLink } from "./asaas";
import { productPayUrl } from "./checkout";

export type ProductInput = { name: string; description?: string; price: number; imageUrl?: string; paymentLink?: string; billing?: "single" | "monthly"; active?: boolean; keywords?: string; accessUrl?: string; salesUrl?: string; upsellProductId?: string; upsellDays?: number; bumpProductId?: string; bump2ProductId?: string; bump3ProductId?: string; downsellProductId?: string; meetingOnly?: boolean; featured?: boolean; trackStock?: boolean; stock?: number; stockMin?: number };

async function canCharge(price: number) {
  const cfg = await getConfig();
  return Boolean(cfg.ASAAS_API_KEY) && price > 0;
}

export async function createProduct(b: ProductInput) {
  if (!b.name?.trim()) throw new Error("Informe o nome do produto.");
  const price = Number(String(b.price).replace(",", "."));
  if (!(price >= 0)) throw new Error("Preço inválido.");
  const billing = b.billing === "monthly" ? "monthly" : "single";
  const external = String(b.paymentLink ?? "").trim();
  const count = await prisma.product.count({ where: { organizationId: currentOrgId() } });
  const p = await prisma.product.create({ data: { organizationId: currentOrgId(), name: b.name.trim(), description: b.description ?? "", price, imageUrl: b.imageUrl ?? "", paymentLink: external, asaasLinkId: null, billing, position: count, keywords: (b.keywords ?? "").slice(0, 500), accessUrl: (b.accessUrl ?? "").trim(), upsellProductId: b.upsellProductId ?? "", upsellDays: Math.max(0, Math.min(90, Number(b.upsellDays ?? 3) || 0)), bumpProductId: b.bumpProductId ?? "", ...({ bump2ProductId: b.bump2ProductId ?? "" } as object), downsellProductId: b.downsellProductId ?? "", meetingOnly: Boolean(b.meetingOnly), featured: Boolean(b.featured), trackStock: Boolean(b.trackStock), stock: Math.max(0, Math.round(Number(b.stock) || 0)), stockMin: Math.max(0, Math.round(Number(b.stockMin ?? 3) || 0)), ...({ salesUrl: String(b.salesUrl ?? "").trim() } as object) } });
  // Sem link externo: checkout próprio (Pix ou cartão de crédito)
  if (!external && !b.meetingOnly && (await canCharge(price))) return prisma.product.update({ where: { id: p.id }, data: { paymentLink: productPayUrl(p) } });
  return p;
}

export async function updateProduct(id: string, b: Partial<ProductInput> & { regenerateLink?: boolean }) {
  const cur = await prisma.product.findUniqueOrThrow({ where: { id } });
  const data: Record<string, unknown> = {};
  for (const k of ["name", "description", "imageUrl", "paymentLink", "billing", "active", "keywords"] as const) if (b[k] !== undefined) data[k] = b[k];
  if (b.accessUrl !== undefined) data.accessUrl = String(b.accessUrl).trim();
  if (b.salesUrl !== undefined) data.salesUrl = String(b.salesUrl).trim();
  if (b.upsellProductId !== undefined) data.upsellProductId = b.upsellProductId === id ? "" : String(b.upsellProductId);
  for (const k of ["bumpProductId", "bump2ProductId", "bump3ProductId", "downsellProductId"] as const) if (b[k] !== undefined) data[k] = b[k] === id ? "" : String(b[k]);
  if (b.meetingOnly !== undefined) data.meetingOnly = Boolean(b.meetingOnly);
  if (b.featured !== undefined) data.featured = Boolean(b.featured);
  if (b.trackStock !== undefined) data.trackStock = Boolean(b.trackStock);
  if (b.stockMin !== undefined) data.stockMin = Math.max(0, Math.round(Number(b.stockMin) || 0));
  if (b.upsellDays !== undefined) data.upsellDays = Math.max(0, Math.min(90, Number(b.upsellDays) || 0));
  if (b.price !== undefined) data.price = Number(String(b.price).replace(",", "."));
  // Link antigo do Asaas (mostrava boleto) ou vazio → checkout próprio Pix/cartão; o valor é lido na hora do pagamento
  const link = String(data.paymentLink ?? cur.paymentLink ?? "").trim();
  if ((b.regenerateLink || !link || /asaas\.com/i.test(link)) && (await canCharge(Number(data.price ?? cur.price)))) {
    if (cur.asaasLinkId) await deletePaymentLink(cur.asaasLinkId).catch(() => {});
    data.paymentLink = productPayUrl({ id, price: Number(data.price ?? cur.price), paymentLink: "" });
    data.asaasLinkId = null;
  }
  const out = await prisma.product.update({ where: { id }, data });
  // Mudou a quantidade no formulário: registra no histórico do estoque
  if (b.stock !== undefined && Math.round(Number(b.stock) || 0) !== cur.stock) {
    const { setStock } = await import("./stock");
    out.stock = (await setStock(id, Math.max(0, Math.round(Number(b.stock) || 0)), "Ajuste pelo cadastro do produto")) ?? out.stock;
  }
  return out;
}
