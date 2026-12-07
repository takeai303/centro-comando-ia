// Ligado com INTERNAL_CRON=1: fila de disparos e e-mails a cada minuto; rotinas gerais a cada 5 minutos.
import crypto from "node:crypto";

export function startInternalCron() {
  const g = globalThis as unknown as { __scalaCron?: boolean };
  if (g.__scalaCron || !process.env.AUTH_SECRET) return;
  g.__scalaCron = true;
  const key = crypto.createHash("sha256").update(`${process.env.AUTH_SECRET}:cron`).digest("hex");
  const base = `http://127.0.0.1:${process.env.PORT || 3000}`;
  const call = async (q = "") => {
    try {
      const r = await fetch(`${base}/api/cron${q}`, { method: "POST", headers: { "x-cron-key": key } });
      if (!r.ok) console.log("[cron]", q || "geral", r.status);
    } catch (e) { console.log("[cron] falhou", (e as Error).message); }
  };
  setTimeout(() => {
    setInterval(() => call("?job=broadcast"), 60_000);
    setInterval(() => call(), 5 * 60_000);
    call();
    // Webhooks do WhatsApp passam a apontar para este servidor (APP_URL)
    if (process.env.APP_URL) import("./whatsapp").then((m) => m.repointAllWebhooks()).then((r) => console.log("[whatsapp] webhooks reapontados", r)).catch((e) => console.log("[whatsapp] reapontar falhou", e.message));
  }, 20_000); // espera o servidor subir
  console.log("[cron] agendador interno ligado");
}
