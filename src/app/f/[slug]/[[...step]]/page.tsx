import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { FunnelPageView } from "@/components/FunnelPageView";
import { FunnelChat, MetaPixel } from "@/components/FunnelChat";
import { isChatNode } from "@/lib/funnel-flow";
import { pageLinks, publicFunnel } from "@/lib/funnels";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ slug: string; step?: string[] }>; searchParams: Promise<Record<string, string>> };

async function data({ params, searchParams }: P) {
  const { slug, step } = await params;
  const sp = await searchParams;
  const d = await publicFunnel(slug);
  if (!d || (d.funnel.status !== "published" && sp.preview !== "1")) return null;
  if (step?.[0] === "conversa") {
    const flow = d.settings.flow;
    if (!flow?.nodes.some(isChatNode)) return null;
    return { d, page: null, chat: { flow, start: sp.n || flow.nodes.find(isChatNode)!.id, preview: sp.preview === "1" } };
  }
  const page = (step?.[0] ? d.pages.find((p) => p.id === step[0]) : d.pages[0]) ?? null;
  return page ? { d, page, chat: null } : null;
}

export async function generateMetadata(p: P): Promise<Metadata> {
  const r = await data(p);
  if (!r) return { title: "Página não encontrada" };
  if (!r.page) return { title: r.d.funnel.name, robots: { index: false } };
  const hero = r.page.blocks.find((b) => b.type === "hero" || b.type === "thanks") as { title?: string; subtitle?: string } | undefined;
  return { title: hero?.title || r.d.funnel.name, description: hero?.subtitle || r.d.orgName, robots: r.d.funnel.status === "published" ? undefined : { index: false } };
}

// Página pública do funil (/f/slug e /f/slug/etapa)
export default async function FunnelPublicPage(p: P) {
  const r = await data(p);
  if (!r) notFound();
  const pixel = <MetaPixel id={r.d.settings.pixelId} />;
  if (r.chat) return <>{pixel}<FunnelChat flow={r.chat.flow} start={r.chat.start} slug={r.d.funnel.slug} orgName={r.d.orgName} whatsapp={r.d.whatsapp} checkout={r.d.pay.main || "#"} preview={r.chat.preview} /></>;
  const links = pageLinks(r.d, r.page!);
  const sp = await p.searchParams;
  // Na prévia, o botão que abre a conversa continua em prévia
  if (sp.preview === "1" && links.next.includes("/conversa")) links.next += "&preview=1";
  return <>{pixel}<FunnelPageView page={r.page!} palette={r.d.settings.palette} links={links} slug={r.d.funnel.slug} orgName={r.d.orgName} /></>;
}
