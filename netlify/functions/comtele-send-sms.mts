// Função da Netlify: /.netlify/functions/comtele-send-sms
// Recebe { "telefone", "mensagem" } e envia SMS pela Comtele (POST https://sms.comtele.com.br/api/v2/send, header auth-key).
// Repassa ao painel com a sessão do usuário logado: as chaves ficam salvas (criptografadas) em
// Configurações → Canais Extras, e a função não vira um relay aberto.
export default async (req: Request) => {
  if (req.method !== "POST") return Response.json({ error: "use POST" }, { status: 405 });
  const base = process.env.URL || new URL(req.url).origin;
  const res = await fetch(`${base}/api/sms/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: req.headers.get("cookie") ?? "" },
    body: await req.text(),
  });
  return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
};
