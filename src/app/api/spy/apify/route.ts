import { api, body } from "@/lib/api";
import { apifySave, apifyStatus } from "@/lib/spy";

export const dynamic = "force-dynamic";

export const GET = api(async () => apifyStatus(), { module: "trafego" });
export const POST = api(async (req) => {
  const b = await body<{ token?: string }>(req);
  return apifySave(String(b.token ?? ""));
}, { module: "trafego" });
