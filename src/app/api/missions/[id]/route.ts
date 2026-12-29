import { api, body } from "@/lib/api";
import { chooseOpportunity, deleteMission, retryMission } from "@/lib/mission";

export const dynamic = "force-dynamic";

// escolher a oportunidade (index) ou tentar de novo (retry)
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ index?: number; retry?: boolean }>(req);
  const r = b.retry ? await retryMission(id) : await chooseOpportunity(id, Number(b.index));
  void import("@/lib/mission").then((x) => x.runMissions()).catch(() => {});
  return r;
}, { module: "especialistas" });
export const DELETE = api(async (_req, ctx) => deleteMission((await ctx.params).id), { module: "especialistas" });
