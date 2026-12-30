import { api, body } from "@/lib/api";
import { analyzeAd } from "@/lib/intel";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Raio-x de um anúncio quente + versão para o produto do cliente
export const POST = api(async (req) => {
  const b = await body<{ id?: string; index?: number }>(req);
  return analyzeAd(String(b.id ?? ""), Number(b.index ?? -1));
}, { module: "especialistas" });
