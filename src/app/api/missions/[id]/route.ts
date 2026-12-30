import { api, body } from "@/lib/api";
import { chooseOpportunity, deleteMission, redoStep, retryMission, reviewMission, setCheckout } from "@/lib/mission";

export const dynamic = "force-dynamic";

// escolher a oportunidade (index) ou tentar de novo (retry)
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ index?: number; retry?: boolean; checkout?: string; internal?: boolean; approve?: boolean; adjust?: string; redo?: string; note?: string }>(req);
  const r = b.redo ? await redoStep(id, String(b.redo), String(b.note ?? "")) : b.approve ? await reviewMission(id, true) : b.adjust !== undefined ? await reviewMission(id, false, String(b.adjust)) : b.retry ? await retryMission(id) : b.checkout !== undefined || b.internal ? await setCheckout(id, String(b.checkout ?? ""), Boolean(b.internal)) : await chooseOpportunity(id, Number(b.index));
  void import("@/lib/mission").then((x) => x.runMissions()).catch(() => {});
  return r;
}, { module: "especialistas" });
export const DELETE = api(async (_req, ctx) => deleteMission((await ctx.params).id), { module: "especialistas" });
