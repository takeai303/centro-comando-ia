import { api, body } from "@/lib/api";
import { devSend } from "@/lib/dev";

export const dynamic = "force-dynamic";

// Pedro manda o link do site/app para o cliente no WhatsApp
export const POST = api(async (req) => {
  const b = await body<{ phone?: string; url?: string; name?: string }>(req);
  const url = String(b.url ?? "");
  if (!/^https?:\/\//.test(url)) throw new Error("Link inválido.");
  return devSend(String(b.phone ?? ""), url, String(b.name ?? "o seu projeto").slice(0, 80));
}, { module: "especialistas" });
