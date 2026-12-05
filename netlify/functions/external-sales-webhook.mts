// Função pública da Netlify: /.netlify/functions/external-sales-webhook?org=<organização>&token=<token>
// Recebe vendas aprovadas da Hotmart e da PerfectPay e repassa ao painel (faturamento por vendedor + aviso à equipe).
export default async (req: Request) => {
  if (req.method !== "POST") return Response.json({ received: true });
  const url = new URL(req.url);
  const base = process.env.URL || url.origin;
  const res = await fetch(`${base}/api/webhooks/external-sales${url.search}`, { method: "POST", headers: { "Content-Type": req.headers.get("content-type") || "application/json" }, body: await req.text() });
  return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
};
