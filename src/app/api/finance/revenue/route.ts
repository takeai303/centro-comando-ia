import { api } from "@/lib/api";
import { revenueSeries } from "@/lib/asaas";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const GET = api(async (req) => revenueSeries(new URL(req.url).searchParams.get("period") || "12m"), { module: "financeiro" });
