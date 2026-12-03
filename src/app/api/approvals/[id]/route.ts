import { api, body } from "@/lib/api";
import { approve, reject } from "@/lib/approvals";

export const maxDuration = 60;

export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const { action, override } = await body<{ action: "approve" | "reject"; override?: Record<string, unknown> }>(req);
  return action === "reject" ? reject(id) : approve(id, override);
});
