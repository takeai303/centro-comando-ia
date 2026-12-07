// Função agendada da Netlify: a cada 5 minutos dispara follow-ups e postagens agendadas.
import crypto from "node:crypto";

export default async () => {
  const base = process.env.URL || process.env.APP_URL;
  if (!base || !process.env.AUTH_SECRET) return new Response("sem URL/AUTH_SECRET", { status: 200 });
  const key = crypto.createHash("sha256").update(`${process.env.AUTH_SECRET}:cron`).digest("hex");
  const res = await fetch(`${base}/api/cron`, { method: "POST", headers: { "x-cron-key": key } });
  console.log("[cron]", res.status, (await res.text()).slice(0, 500));
  return new Response("ok");
};

// Desligado: o sistema agora roda no Railway (agendador interno). Para religar na Netlify, volte o schedule.
export const config = {};
