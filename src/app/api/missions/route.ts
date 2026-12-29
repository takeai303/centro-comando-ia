import { api, body } from "@/lib/api";
import { STEPS, createMission, listMissions } from "@/lib/mission";

export const dynamic = "force-dynamic";

export const GET = api(async () => ({ steps: STEPS, missions: await listMissions() }), { module: "especialistas" });
export const POST = api(async (req) => {
  const b = await body<{ goal?: string }>(req);
  const m = await createMission(String(b.goal ?? ""));
  void import("@/lib/mission").then((x) => x.runMissions()).catch(() => {});
  return m;
}, { module: "especialistas" });
