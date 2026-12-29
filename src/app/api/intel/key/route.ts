import { api, body } from "@/lib/api";
import { apifySave } from "@/lib/spy";

export const dynamic = "force-dynamic";

// O cliente salva a própria chave da Apify (Central de Inteligência e Espião de Anúncios)
export const POST = api(async (req) => {
  const b = await body<{ token?: string }>(req);
  return apifySave(String(b.token ?? ""));
}, { module: "especialistas" });
