import { api, body } from "@/lib/api";
import { dispatchSites } from "@/lib/sites";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Disparo em massa de uma remessa: 1ª mensagem pergunta pelo dono; a IA apresenta a prévia depois de confirmar o responsável
export const POST = api(async (req) => {
  const b = await body<{ batch?: string; siteIds?: string[]; minDelay?: number; maxDelay?: number; resend?: boolean; funnel?: "site" | "plataforma"; withPreview?: boolean }>(req);
  return dispatchSites(b);
}, { module: "sites" });
