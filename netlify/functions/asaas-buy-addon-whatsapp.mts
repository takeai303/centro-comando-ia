// Função da Netlify: /.netlify/functions/asaas-buy-addon-whatsapp
// Cria (na conta Asaas da Matriz) a assinatura mensal de +1 conexão de WhatsApp com externalReference "ADDON_WA_<tenantId>"
// e devolve o invoiceUrl. Repassa ao painel com a sessão do usuário logado (a chave Asaas fica criptografada no painel).
export default async (req: Request) => {
  if (req.method !== "POST") return Response.json({ error: "use POST" }, { status: 405 });
  const base = process.env.URL || new URL(req.url).origin;
  const res = await fetch(`${base}/api/whatsapp/addon`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: req.headers.get("cookie") ?? "" },
    body: await req.text(),
  });
  return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
};
