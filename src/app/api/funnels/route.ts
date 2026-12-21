import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { createFunnelWithAI, funnelUrl, TEMPLATES, type CreateInput, type FunnelPage } from "@/lib/funnels";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

// Lista os funis da empresa
export const GET = api(async () => {
  const list = await prisma.funnel.findMany({ where: { organizationId: currentOrgId() }, orderBy: { updatedAt: "desc" } });
  const prods = await prisma.product.findMany({ where: { organizationId: currentOrgId(), id: { in: list.map((f) => f.productId).filter(Boolean) } }, select: { id: true, name: true, price: true } });
  const products = await prisma.product.findMany({ where: { organizationId: currentOrgId(), active: true }, select: { id: true, name: true, price: true, billing: true }, orderBy: { createdAt: "desc" }, take: 100 });
  return {
    templates: TEMPLATES,
    products,
    funnels: list.map((f) => ({ id: f.id, name: f.name, template: f.template, status: f.status, slug: f.slug, url: funnelUrl(f.slug), pages: ((f.pages ?? []) as FunnelPage[]).length, product: prods.find((p) => p.id === f.productId) ?? null, updatedAt: f.updatedAt, flow: ((f.settings ?? {}) as { flow?: { mode?: string } }).flow?.mode === "site" ? (f.settings as { flow: unknown }).flow : undefined })),
  };
}, { module: "funis" });

// A IA cria o funil completo (páginas, copy, botões e links para o checkout)
export const POST = api(async (req) => {
  const b = await body<CreateInput>(req);
  if (!b.briefing || b.briefing.trim().length < 15) throw new Error("Conte para a IA o que você vende, para quem e qual a promessa (pelo menos uma frase).");
  const f = await createFunnelWithAI(b);
  return { id: f.id };
}, { module: "funis" });
