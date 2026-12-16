import { api, body } from "@/lib/api";
import { prisma, logActivity } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { productPayUrl } from "@/lib/checkout";
import { cleanFlow } from "@/lib/funnel-flow";
import { cleanBlocks, funnelUrl, linkProducts, TEMPLATES, type FunnelPage, type FunnelSettings } from "@/lib/funnels";

export const dynamic = "force-dynamic";

async function load(id: string) {
  const f = await prisma.funnel.findFirst({ where: { id, organizationId: currentOrgId() } });
  if (!f) throw new Error("Funil não encontrado.");
  return f;
}

export const GET = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const f = await load(id);
  const s = (f.settings ?? {}) as FunnelSettings;
  const ids = [f.productId, s.upsellProductId, s.downsellProductId].filter(Boolean) as string[];
  const prods = await prisma.product.findMany({ where: { organizationId: currentOrgId(), id: { in: ids } } });
  const info = (pid?: string) => { const p = prods.find((x) => x.id === pid); return p ? { id: p.id, name: p.name, price: p.price, billing: p.billing, checkout: productPayUrl(p) } : null; };
  const stats = f.productId ? {
    started: await prisma.productOrder.count({ where: { organizationId: currentOrgId(), productId: f.productId, kind: "main" } }),
    paid: await prisma.productOrder.count({ where: { organizationId: currentOrgId(), productId: f.productId, kind: "main", status: "paid" } }),
    remarketing: await prisma.productOrder.count({ where: { organizationId: currentOrgId(), productId: f.productId, kind: "main", remarketStep: { gt: 0 } } }),
  } : null;
  return {
    funnel: { ...f, url: funnelUrl(f.slug) },
    steps: (TEMPLATES.find((t) => t.id === f.template) ?? TEMPLATES[0]).steps,
    products: { main: info(f.productId), upsell: info(s.upsellProductId), downsell: info(s.downsellProductId) },
    stats,
  };
}, { module: "funis" });

// Salva nome, páginas (edições no clique), configurações e publica/despublica
export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const f = await load(id);
  const b = await body<{ name?: string; pages?: FunnelPage[]; settings?: Partial<FunnelSettings>; status?: "draft" | "published" }>(req);
  const cur = (f.pages ?? []) as FunnelPage[];
  const pages = Array.isArray(b.pages) ? cur.map((p) => { const n = b.pages!.find((x) => x.id === p.id); return n ? { ...p, name: String(n.name ?? p.name).slice(0, 80), blocks: cleanBlocks(n.blocks ?? [], "") } : p; }) : undefined;
  if (b.settings && "flow" in b.settings) b.settings.flow = cleanFlow(b.settings.flow);
  if (b.settings?.pixelId !== undefined) b.settings.pixelId = String(b.settings.pixelId).replace(/\D/g, "").slice(0, 20);
  const settings = b.settings ? { ...((f.settings ?? {}) as FunnelSettings), ...b.settings } : undefined;
  await prisma.funnel.update({
    where: { id: f.id },
    data: { ...(b.name ? { name: b.name.slice(0, 80) } : {}), ...(pages ? { pages: pages as never } : {}), ...(settings ? { settings: settings as never } : {}), ...(b.status ? { status: b.status === "published" ? "published" : "draft" } : {}) },
  });
  if (b.status || b.settings) await linkProducts(f.id);
  if (b.status) await logActivity("funis", `Funil ${b.status === "published" ? "publicado" : "despublicado"}: ${f.name}`);
  return { ok: true };
}, { module: "funis" });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const f = await load(id);
  if (f.productId) await prisma.product.update({ where: { id: f.productId }, data: { thanksUrl: "" } }).catch(() => null);
  await prisma.funnel.delete({ where: { id: f.id } });
  return { ok: true };
}, { module: "funis" });
