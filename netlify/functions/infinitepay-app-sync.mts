// Função pública da Netlify: /.netlify/functions/infinitepay-app-sync
// Recebe { "texto_notificacao": "Você recebeu R$ 150,00 via Pix", "valor": 0 } com o token gerado em
// Configurações → InfinitePay (header Authorization: Bearer <token>) e registra a venda como Paga.
export default async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors() });
  if (req.method !== "POST") return Response.json({ success: true, info: "use POST" }, { headers: cors() });
  const url = new URL(req.url);
  const base = process.env.URL || url.origin;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const auth = req.headers.get("authorization");
  const tok = req.headers.get("x-sync-token");
  if (auth) headers.authorization = auth;
  if (tok) headers["x-sync-token"] = tok;
  const res = await fetch(`${base}/api/webhooks/infinitepay-app${url.search}`, { method: "POST", headers, body: await req.text() });
  return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json", ...cors() } });
};

function cors() {
  return { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, x-sync-token", "Access-Control-Allow-Methods": "POST, OPTIONS" };
}
