import { api } from "@/lib/api";
import { listCustomers } from "@/lib/asaas";

export const dynamic = "force-dynamic";

export const GET = api(async (req) => listCustomers(new URL(req.url).searchParams.get("q") || undefined), { module: "financeiro" });
