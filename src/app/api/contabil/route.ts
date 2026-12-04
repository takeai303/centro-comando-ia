import { api } from "@/lib/api";
import { accountingReport } from "@/lib/contabil";

export const dynamic = "force-dynamic";

export const GET = api(async (req) => {
  const sp = new URL(req.url).searchParams;
  const now = new Date();
  const month = Number(sp.get("month") ?? now.getMonth() + 1);
  const year = Number(sp.get("year") ?? now.getFullYear());
  if (!(month >= 1 && month <= 12) || !(year > 2000 && year < 2100)) throw new Error("Mês/ano inválidos.");
  return accountingReport(month, year);
}, { module: ["infinitepay", "financeiro"] });
