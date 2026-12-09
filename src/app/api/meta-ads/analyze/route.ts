import { api, body } from "@/lib/api";
import { metaAnalyze, metaLastReport } from "@/lib/meta-ads-ai";
import { logActivity } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Último relatório gerado (para a tela e o PDF)
export const GET = api(async () => ({ report: await metaLastReport() }), { module: "marketing" });

// Gera uma análise nova seguindo o comando do usuário
export const POST = api(async (req) => {
  const b = await body<{ command?: string; periodo?: string }>(req);
  const report = await metaAnalyze(String(b.command ?? "").slice(0, 2000), String(b.periodo || "max"));
  await logActivity("trafego", "Análise de tráfego gerada pela IA");
  return { report };
}, { module: "marketing" });
