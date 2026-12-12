import { api, body } from "@/lib/api";
import { logActivity } from "@/lib/db";
import { adImagePreview, adPages, createCampaign, listDrafts, planCampaign, type AdPlan } from "@/lib/meta-create";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Campanhas criadas pela IA (rascunhos pausados e publicadas)
export const GET = api(async () => ({ drafts: await listDrafts() }), { module: "trafego" });

// action "plan": a IA monta o plano a partir do comando · action "create": cria tudo na Meta, PAUSADO
export const POST = api(async (req) => {
  const b = await body<{ action?: string; command?: string; plan?: AdPlan; prompt?: string }>(req);
  if (b.action === "pages") return { pages: await adPages() };
  if (b.action === "image") return await adImagePreview(String(b.prompt ?? "").slice(0, 800));
  if (b.action === "create") {
    if (!b.plan) throw new Error("Gere o plano primeiro.");
    const d = await createCampaign(b.plan, req);
    await logActivity("trafego", `Campanha criada pela IA (pausada): ${d.name}`);
    return { draft: d };
  }
  const command = String(b.command ?? "").trim().slice(0, 3000);
  if (!command) throw new Error("Escreva o que você quer anunciar.");
  return { plan: await planCampaign(command) };
}, { module: "trafego" });
