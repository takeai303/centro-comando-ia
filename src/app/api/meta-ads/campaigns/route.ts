import { api } from "@/lib/api";
import { metaCampaigns } from "@/lib/meta-ads";

export const dynamic = "force-dynamic";
export const maxDuration = 40;

export const GET = api(async (req) => metaCampaigns(new URL(req.url).searchParams.get("periodo") || "7d"), { module: "marketing" });
