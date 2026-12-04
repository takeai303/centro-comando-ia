import { api } from "@/lib/api";
import { infinitePaySummary } from "@/lib/infinitepay";

export const dynamic = "force-dynamic";
export const GET = api(async () => infinitePaySummary(), { module: "infinitepay" });
