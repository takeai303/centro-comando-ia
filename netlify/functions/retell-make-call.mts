// Função da Netlify: /.netlify/functions/retell-make-call
// Recebe { "telefone" } e inicia a ligação do agente Retell (POST https://api.retellai.com/v2/create-phone-call).
// Repassa ao painel com a sessão do usuário logado: as chaves ficam salvas (criptografadas) em
// Configurações → Canais Extras, e a função não vira um relay aberto.
export default async (req: Request) => {
  if (req.method !== "POST") return Response.json({ error: "use POST" }, { status: 405 });
  const base = process.env.URL || new URL(req.url).origin;
  const res = await fetch(`${base}/api/voice/call?provider=retell`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: req.headers.get("cookie") ?? "" },
    body: await req.text(),
  });
  return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
};
