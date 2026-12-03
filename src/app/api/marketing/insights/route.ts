import { api } from "@/lib/api";
import { getInsights } from "@/lib/meta";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const GET = api(async (req) => {
  const preset = new URL(req.url).searchParams.get("preset") || "last_7d";
  return getInsights(preset);
}, { module: "trafego" });
