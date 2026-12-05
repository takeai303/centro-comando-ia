// Função pública da Netlify: /.netlify/functions/manychat-webhook
// Recebe o "External Request" do ManyChat (Instagram Direct), salva o contato/conversa no CRM (origem Instagram),
// responde com a IA (ChatGPT + agendamento Google Meet + link de pagamento Asaas) e devolve no formato Dynamic Content v2.
export default async (req: Request) => {
  if (req.method !== "POST") return Response.json({ version: "v2", content: { messages: [] } });
  const url = new URL(req.url);
  const base = process.env.URL || url.origin;
  const res = await fetch(`${base}/api/webhooks/manychat${url.search}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: await req.text() });
  return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
};
