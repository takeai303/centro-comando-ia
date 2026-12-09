import { api, body } from "@/lib/api";
import { logActivity } from "@/lib/db";
import { publishCampaign } from "@/lib/meta-create";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// "Pode publicar" (active = true) ou pausar de novo (active = false)
export const POST = api(async (req) => {
  const b = await body<{ campaignId?: string; active?: boolean }>(req);
  const d = await publishCampaign(String(b.campaignId || ""), b.active !== false);
  await logActivity("trafego", `${d.status === "ACTIVE" ? "Campanha publicada" : "Campanha pausada"}: ${d.name}`);
  return { draft: d };
}, { module: "trafego" });
