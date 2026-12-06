// Função da Netlify: /.netlify/functions/asaas-upgrade-plan
// Cria no Asaas da Matriz a assinatura do novo plano (externalReference "UPGRADE_<plano>_<cliente>") e devolve o invoiceUrl.
// Repassa ao painel com a sessão do cliente logado (a chave do Asaas fica só no servidor).
export default async (req: Request) => {
  if (req.method !== "POST") return Response.json({ error: "use POST" }, { status: 405 });
  const base = process.env.URL || new URL(req.url).origin;
  const res = await fetch(`${base}/api/billing/upgrade`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: req.headers.get("cookie") ?? "" },
    body: await req.text(),
  });
  return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
};
