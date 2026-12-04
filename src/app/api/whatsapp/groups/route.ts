import { api } from "@/lib/api";
import { listGroups } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";
export const GET = api(async () => listGroups(), { module: "whatsapp" });
