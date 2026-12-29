import { api, body } from "@/lib/api";
import { intelDelete, intelGet, setAffiliate } from "@/lib/intel";

export const dynamic = "force-dynamic";

export const GET = api(async (_req, ctx) => intelGet((await ctx.params).id), { module: "especialistas" });
export const DELETE = api(async (_req, ctx) => intelDelete((await ctx.params).id), { module: "especialistas" });
export const PATCH = api(async (req, ctx) => { const b = await body<{ index?: number; url?: string }>(req); return setAffiliate((await ctx.params).id, Number(b.index), String(b.url ?? "").trim()); }, { module: "especialistas" });
