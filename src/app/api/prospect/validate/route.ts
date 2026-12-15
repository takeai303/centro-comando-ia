import { api, body } from "@/lib/api";
import { checkWhatsappNumbers } from "@/lib/whatsapp";
import { normalizePhone } from "@/lib/prospect";

export const maxDuration = 26;

// Filtra números: quais realmente existem no WhatsApp
export const POST = api(async (req) => {
  const { phones } = await body<{ phones: string[] }>(req);
  const list = [...new Set((phones ?? []).map((p) => normalizePhone(p)).filter(Boolean) as string[])].slice(0, 500);
  if (!list.length) throw new Error("Nenhum número válido para verificar.");
  const r = await checkWhatsappNumbers(list);
  return { total: r.length, valid: r.filter((x) => x.exists).length, results: r };
}, { module: ["prospeccao", "disparo"] });
