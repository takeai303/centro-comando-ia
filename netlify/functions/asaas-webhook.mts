// Função pública da Netlify: /.netlify/functions/asaas-webhook?org=<organização>
// Recebe os eventos do Asaas (PAYMENT_CONFIRMED / PAYMENT_RECEIVED / PAYMENT_OVERDUE...) e repassa ao painel:
// ativa o Cliente de Site, registra o ganho no financeiro e toca o "ka-ching".
export default async (req: Request) => {
  if (req.method !== "POST") return Response.json({ received: true });
  const url = new URL(req.url);
  const base = process.env.URL || url.origin;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = req.headers.get("asaas-access-token");
  if (token) headers["asaas-access-token"] = token;
  const res = await fetch(`${base}/api/webhooks/asaas${url.search}`, { method: "POST", headers, body: await req.text() });
  return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
};
