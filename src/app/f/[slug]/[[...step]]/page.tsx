import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { FunnelPageView } from "@/components/FunnelPageView";
import { pageLinks, publicFunnel } from "@/lib/funnels";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ slug: string; step?: string[] }>; searchParams: Promise<Record<string, string>> };

async function data({ params, searchParams }: P) {
  const { slug, step } = await params;
  const sp = await searchParams;
  const d = await publicFunnel(slug);
  if (!d || (d.funnel.status !== "published" && sp.preview !== "1")) return null;
  const page = (step?.[0] ? d.pages.find((p) => p.id === step[0]) : d.pages[0]) ?? null;
  return page ? { d, page } : null;
}

export async function generateMetadata(p: P): Promise<Metadata> {
  const r = await data(p);
  if (!r) return { title: "Página não encontrada" };
  const hero = r.page.blocks.find((b) => b.type === "hero" || b.type === "thanks") as { title?: string; subtitle?: string } | undefined;
  return { title: hero?.title || r.d.funnel.name, description: hero?.subtitle || r.d.orgName, robots: r.d.funnel.status === "published" ? undefined : { index: false } };
}

// Página pública do funil (/f/slug e /f/slug/etapa)
export default async function FunnelPublicPage(p: P) {
  const r = await data(p);
  if (!r) notFound();
  return <FunnelPageView page={r.page} palette={r.d.settings.palette} links={pageLinks(r.d, r.page)} slug={r.d.funnel.slug} orgName={r.d.orgName} />;
}
