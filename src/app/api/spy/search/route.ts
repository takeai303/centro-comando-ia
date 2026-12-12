import { api, body } from "@/lib/api";
import { spyLinks, spySearch } from "@/lib/spy";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

export const POST = api(async (req) => {
  const b = await body<{ q?: string; country?: string; active?: boolean; platform?: string; linksOnly?: boolean }>(req);
  const q = String(b.q ?? ""), country = String(b.country || "BR");
  const links = spyLinks(q, country);
  if (b.linksOnly) return { links };
  return { links, ...(await spySearch({ q, country, active: b.active !== false, platform: b.platform })) };
}, { module: "trafego" });
