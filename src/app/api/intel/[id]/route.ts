import { api } from "@/lib/api";
import { intelDelete, intelGet } from "@/lib/intel";

export const dynamic = "force-dynamic";

export const GET = api(async (_req, ctx) => intelGet((await ctx.params).id), { module: "especialistas" });
export const DELETE = api(async (_req, ctx) => intelDelete((await ctx.params).id), { module: "especialistas" });
