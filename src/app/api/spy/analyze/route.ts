import { api, body } from "@/lib/api";
import { spyAnalyze } from "@/lib/spy";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

export const POST = api(async (req) => ({ item: await spyAnalyze(String((await body<{ id?: string }>(req)).id || "")) }), { module: "trafego" });
