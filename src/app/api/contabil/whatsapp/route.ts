import { api, body } from "@/lib/api";
import { getConfig } from "@/lib/settings";
import { accountingSummaryText } from "@/lib/contabil";
import { sendText } from "@/lib/whatsapp";

// Envia o resumo do mês para o WhatsApp do contador (via Evolution API da clínica)
export const POST = api(async (req) => {
  const { month, year } = await body<{ month: number; year: number }>(req);
  const cfg = await getConfig();
  const to = (cfg.ACCOUNTANT_WHATSAPP || "").replace(/\D/g, "");
  if (to.length < 10) throw new Error("Cadastre o WhatsApp do contador em Equipe → Contador.");
  const text = await accountingSummaryText(Number(month), Number(year));
  await sendText(to, `Olá${cfg.ACCOUNTANT_NAME ? `, ${cfg.ACCOUNTANT_NAME.split(" ")[0]}` : ""}! Segue o resumo:\n\n${text}`);
  return { ok: true, to };
}, { module: ["infinitepay", "financeiro"] });
