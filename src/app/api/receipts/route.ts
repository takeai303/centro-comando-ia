import { api } from "@/lib/api";
import { listReceipts } from "@/lib/receipts";

export const dynamic = "force-dynamic";

// Quem visualizou: mensagens do WhatsApp com entregue / lida / ouvida
export const GET = api(async (req) => {
  const sp = new URL(req.url).searchParams;
  return listReceipts({ days: Math.min(90, Number(sp.get("dias")) || 7), status: sp.get("status") || undefined, q: sp.get("q") || undefined });
}, { module: ["disparo", "prospeccao", "crm"] });
