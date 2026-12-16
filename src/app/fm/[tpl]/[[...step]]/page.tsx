import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { FunnelPageView } from "@/components/FunnelPageView";
import { FunnelChat } from "@/components/FunnelChat";
import { samplePages } from "@/lib/funnel-samples";
import { isChatNode, templateFlow } from "@/lib/funnel-flow";
import { TEMPLATES, type TemplateId } from "@/lib/funnel-blocks";

export const metadata: Metadata = { title: "Modelo de funil", robots: { index: false } };

// Exemplo de cada etapa de um modelo de funil (/fm/modelo/página ou /fm/modelo/conversa)
export default async function SamplePage({ params }: { params: Promise<{ tpl: string; step?: string[] }> }) {
  const { tpl, step } = await params;
  if (!TEMPLATES.some((t) => t.id === tpl)) notFound();
  const s = samplePages(tpl);
  const flow = templateFlow(tpl as TemplateId);
  if (step?.[0] === "conversa") {
    const first = flow.nodes.find(isChatNode);
    if (!first) notFound();
    return <FunnelChat flow={flow} start={first.id} slug="" base={`/fm/${tpl}`} orgName={s.orgName} whatsapp="" checkout="#" preview />;
  }
  const i = step?.[0] ? s.pages.findIndex((p) => p.id === step[0]) : 0;
  const page = s.pages[i];
  if (!page) notFound();
  const chatNext = flow.mode === "chat" && page.kind === "intro";
  const nextPage = s.pages[i + 1];
  const links = { checkout: "#", whatsapp: "#", next: chatNext ? `/fm/${tpl}/conversa` : nextPage ? `/fm/${tpl}/${nextPage.id}` : "#" };
  return <FunnelPageView page={page} palette={s.palette} links={links} orgName={s.orgName} />;
}
