import { api } from "@/lib/api";
import { listPayments } from "@/lib/asaas";

export const dynamic = "force-dynamic";

export const GET = api(async (req) => {
  const sp = new URL(req.url).searchParams;
  return listPayments({ status: sp.get("status") || undefined, offset: Number(sp.get("offset") || 0), limit: 30 });
}, { module: "financeiro" });
