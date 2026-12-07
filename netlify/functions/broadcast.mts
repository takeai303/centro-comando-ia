// Função agendada da Netlify: a cada minuto processa a fila do Disparo em Massa (WhatsApp).
// O intervalo aleatório entre mensagens (ex.: 35–90 s) é controlado no banco por campanha.
import crypto from "node:crypto";

export default async () => {
  const base = process.env.URL || process.env.APP_URL;
  if (!base || !process.env.AUTH_SECRET) return new Response("sem URL/AUTH_SECRET", { status: 200 });
  const key = crypto.createHash("sha256").update(`${process.env.AUTH_SECRET}:cron`).digest("hex");
  const res = await fetch(`${base}/api/cron?job=broadcast`, { method: "POST", headers: { "x-cron-key": key } });
  console.log("[broadcast]", res.status, (await res.text()).slice(0, 300));
  return new Response("ok");
};

// Desligado: o sistema agora roda no Railway (agendador interno). Para religar na Netlify, volte o schedule.
export const config = {};
