import { api, body } from "@/lib/api";
import { liAction } from "@/lib/linkedin";

export const dynamic = "force-dynamic";

export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ action?: string }>(req);
  return liAction(id, String(b.action ?? ""));
}, { module: "marketing" });
