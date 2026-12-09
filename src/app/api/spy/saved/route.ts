import { api, body } from "@/lib/api";
import { spyDelete, spyList, spySave } from "@/lib/spy";

export const dynamic = "force-dynamic";

export const GET = api(async () => ({ saved: await spyList() }), { module: "trafego" });
export const POST = api(async (req) => ({ item: await spySave(await body(req)) }), { module: "trafego" });
export const DELETE = api(async (req) => { await spyDelete(new URL(req.url).searchParams.get("id") || ""); return { ok: true }; }, { module: "trafego" });
