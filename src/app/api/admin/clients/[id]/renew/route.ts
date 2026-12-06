import { api, body } from "@/lib/api";
import { renewClient } from "@/lib/subscription";

// Renovação manual: +30 dias (mensal) ou +1 ano (anual), somando a partir do vencimento
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ plan?: "mensal" | "anual" }>(req);
  return renewClient(id, b.plan === "anual" ? "anual" : "mensal", "manual pelo Super Admin");
}, { superAdmin: true });
