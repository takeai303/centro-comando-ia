import { seedOf } from "@/lib/stock-video";
import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { createSiteManual, siteUrl, stepOneMessage, previewMessage, siteSetup, type ManualSiteInput } from "@/lib/sites";
import { sitePayUrl } from "@/lib/checkout";
import { nichePhotos, guessNiche, setupRange } from "@/lib/site-niches";
import { contentOf } from "@/lib/site-ai";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  const list = await prisma.siteClient.findMany({ where: { organizationId: currentOrgId() }, orderBy: { createdAt: "desc" }, take: 2000 });
  return list.map((s) => ({ ...s, lat: (s.content as { lat?: number } | null)?.lat ?? null, lng: (s.content as { lng?: number } | null)?.lng ?? null, setup: siteSetup(s), layout: (s.content as { layout?: string } | null)?.layout ?? "", funnel: (s.content as { funnel?: string } | null)?.funnel ?? "site", setupRange: setupRange(s.niche || "outro"), payUrl: sitePayUrl(s.id), content: contentOf(s), url: siteUrl(s.slug), step1: stepOneMessage(s), preview: previewMessage(s), cover: (s.images as string[])?.[0] || nichePhotos(contentNiche(s), 1600, Number((s.content as { photoShift?: number } | null)?.photoShift ?? 0), seedOf(s.id))[0] || "" }));
}, { module: "sites" });

export const maxDuration = 26;
const contentNiche = (s: { niche: string; category: string }) => s.niche || guessNiche(s.category).id;

// Gerador de Sites Manual (nicho + formato + IA)
export const POST = api(async (req) => {
  const b = await body<ManualSiteInput>(req);
  if (!b.name?.trim()) throw new Error("Informe o nome da empresa.");
  const s = await createSiteManual(b);
  return { ...s, url: siteUrl(s.slug) };
}, { module: "sites" });
