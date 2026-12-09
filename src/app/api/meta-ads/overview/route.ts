import { api } from "@/lib/api";
import { metaOverview } from "@/lib/meta-ads";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Todas as contas de anúncio (suas e dos clientes) com os números do período
export const GET = api(async (req) => metaOverview(new URL(req.url).searchParams.get("periodo") || "30d"), { module: "trafego" });
