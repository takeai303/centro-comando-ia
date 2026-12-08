import { api } from "@/lib/api";
import { getConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

// Remetente configurado e se é Gmail/Outlook/Hotmail (que não chega na caixa de entrada)
export const GET = api(async () => {
  const cfg = await getConfig();
  const sender = String(cfg.BREVO_SENDER_EMAIL || "");
  return { sender, configured: !!(cfg.BREVO_API_KEY && sender), freemail: /@(gmail|googlemail|outlook|hotmail|live|msn|yahoo|icloud|bol|uol|terra)\./i.test(sender) };
}, { module: "marketing" });
