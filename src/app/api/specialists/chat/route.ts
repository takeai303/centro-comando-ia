import { api, body } from "@/lib/api";
import { getConfig } from "@/lib/settings";
import { SPECIALISTS, specialistReplyFull, type ChatMsg, type SpecialistId } from "@/lib/specialists";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export const GET = api(async () => ({ specialists: SPECIALISTS }), { module: "especialistas" });

export const POST = api(async (req) => {
  const b = await body<{ id?: string; messages?: ChatMsg[]; lastAppId?: string }>(req);
  const id = String(b.id || "") as SpecialistId;
  const messages = (Array.isArray(b.messages) ? b.messages : []).filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.text === "string").map((m) => ({ role: m.role, text: m.text.slice(0, 6000) }));
  if (!messages.length || messages[messages.length - 1].role !== "user") throw new Error("Escreva a sua mensagem.");
  // Pedro (Desenvolvedor Web) cria de verdade: site, programa ou aplicativo com link pronto
  if (id === "dev") return (await import("@/lib/dev")).devReply(messages, b.lastAppId ? String(b.lastAppId) : undefined);
  // Gestor de Tráfego lê os números da conta de anúncios conectada (se houver)
  let extra = "";
  if (id === "trafego" && (await getConfig()).META_ADS_ACCOUNT_ID) {
    try {
      const { metaCampaigns } = await import("@/lib/meta-ads");
      const c = await metaCampaigns("max");
      extra = `Conta de anúncios: ${c.accountName} (moeda ${c.currency}, desde o início). Totais: ${JSON.stringify(c.totals)}. Campanhas: ${JSON.stringify(c.campaigns.slice(0, 25).map((x) => ({ nome: x.name, status: x.status, objetivo: x.objective, verba: x.budget, gasto: x.spend, resultado: `${x.result} ${x.resultLabel}`, custo_resultado: x.costPerResult, ctr: x.ctr, cpm: x.cpm, frequencia: x.frequency, roas: x.roas })))}`;
    } catch { /* sem dados da conta: responde só com o conhecimento */ }
  }
  const r = await specialistReplyFull(id, messages, extra);
  return { reply: r.text, review: r.review };
}, { module: "especialistas" });
