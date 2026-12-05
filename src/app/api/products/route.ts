import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { createProduct, type ProductInput } from "@/lib/products";

export const dynamic = "force-dynamic";

export const GET = api(async () => prisma.product.findMany({ where: { organizationId: currentOrgId() }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }), { module: "vitrine" });
export const POST = api(async (req) => createProduct(await body<ProductInput>(req)), { module: "vitrine" });
