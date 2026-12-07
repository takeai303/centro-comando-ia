import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { createProduct, type ProductInput } from "@/lib/products";
import { listProductMedia } from "@/lib/product-media";
import { productPayUrl } from "@/lib/checkout";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  const list = await prisma.product.findMany({ where: { organizationId: currentOrgId() }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] });
  const media = await listProductMedia(list.map((p) => p.id));
  return list.map((p) => ({ ...p, paymentLink: productPayUrl(p) || p.paymentLink, media: media.filter((m) => m.productId === p.id) }));
}, { module: "vitrine" });
export const POST = api(async (req) => createProduct(await body<ProductInput>(req)), { module: "vitrine" });
