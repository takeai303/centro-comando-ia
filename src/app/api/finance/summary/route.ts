import { api } from "@/lib/api";
import { financeSummary } from "@/lib/asaas";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const GET = api(async () => financeSummary(), { module: "financeiro" });
