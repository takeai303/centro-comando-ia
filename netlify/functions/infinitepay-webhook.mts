// Função pública da Netlify: /.netlify/functions/infinitepay-webhook
// Recebe o webhook de venda aprovada da InfinitePay e repassa ao painel (rota /api/webhooks/infinitepay),
// que localiza o pedido por order_nsu ou invoice_slug, marca como Pago e atualiza o faturamento.
export default async (req: Request) => {
  if (req.method !== "POST") return Response.json({ success: true, info: "use POST" });
  const url = new URL(req.url);
  const base = process.env.URL || url.origin;
  const res = await fetch(`${base}/api/webhooks/infinitepay${url.search}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: await req.text(),
  });
  const text = await res.text();
  return new Response(text || JSON.stringify({ success: res.ok }), { status: res.status, headers: { "Content-Type": "application/json" } });
};
