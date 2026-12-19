import { api } from "@/lib/api";
import { currentOrgId } from "@/lib/context";
import { premiumStatus } from "@/lib/premium";
import { PROMPT_RECEPTIVO, PROMPT_SDR, PROMPT_FOLLOWUP } from "@/lib/agent-templates";

export const dynamic = "force-dynamic";

// Os textos só saem do servidor para quem comprou (ou para a Matriz)
export const GET = api(async (_req, _ctx, app) => {
  const s = await premiumStatus(currentOrgId(), app.isSuperAdmin && !app.impersonating);
  return { ...s, prompts: s.unlocked ? { receptivo: PROMPT_RECEPTIVO, sdr: PROMPT_SDR, followup: PROMPT_FOLLOWUP } : null };
});
