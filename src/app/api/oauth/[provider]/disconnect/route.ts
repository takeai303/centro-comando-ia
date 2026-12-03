import { api } from "@/lib/api";
import { disconnect, type OAuthProvider } from "@/lib/oauth";

export const POST = api(async (_req, ctx) => {
  const { provider } = await ctx.params;
  await disconnect(provider as OAuthProvider);
  return { ok: true };
});
