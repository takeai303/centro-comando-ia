import { api } from "@/lib/api";
import { getVapid } from "@/lib/push";

export const dynamic = "force-dynamic";
export const GET = api(async () => ({ publicKey: (await getVapid()).publicKey }));
