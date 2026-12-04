import { api, body } from "@/lib/api";
import { registerManualSale } from "@/lib/infinitepay";

export const POST = api(async (req) => registerManualSale(await body(req)), { module: "infinitepay" });
