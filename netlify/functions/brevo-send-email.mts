// Função da Netlify: /.netlify/functions/brevo-send-email
// Recebe { to, subject, htmlContent | text, name } e envia pela Brevo (POST https://api.brevo.com/v3/smtp/email,
// header "api-key"). A chave fica salva (criptografada) em Configurações → E-mail Marketing (Brevo):
// por isso a função repassa ao painel com a sessão do usuário logado – não é um relay aberto.
export default async (req: Request) => {
  if (req.method !== "POST") return Response.json({ error: "use POST" }, { status: 405 });
  const base = process.env.URL || new URL(req.url).origin;
  const res = await fetch(`${base}/api/marketing/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: req.headers.get("cookie") ?? "" },
    body: await req.text(),
  });
  return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
};
