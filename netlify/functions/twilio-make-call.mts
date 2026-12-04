// Função da Netlify: /.netlify/functions/twilio-make-call
// Repassa ao painel (/api/twilio/call) com a sessão do usuário logado: as credenciais da Twilio ficam salvas
// (criptografadas) em Configurações → Canais Extras → Twilio, e a função não vira um relay aberto.
export default async (req: Request) => {
  if (req.method !== "POST") return Response.json({ error: "use POST" }, { status: 405 });
  const base = process.env.URL || new URL(req.url).origin;
  const res = await fetch(`${base}/api/twilio/call`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: req.headers.get("cookie") ?? "" },
    body: await req.text(),
  });
  return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
};
