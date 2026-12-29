import { api, body } from "@/lib/api";
import { intelConnected, intelHistory, runIntel, sourcesPublic } from "@/lib/intel";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export const GET = api(async () => ({ sources: sourcesPublic(), history: await intelHistory(), connected: await intelConnected() }), { module: "especialistas" });
export const POST = api(async (req) => {
  const b = await body<{ source?: string; q?: string; extra?: string }>(req);
  return runIntel(String(b.source ?? ""), String(b.q ?? ""), String(b.extra ?? ""));
}, { module: "especialistas" });
