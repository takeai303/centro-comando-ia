// Função da Netlify: /.netlify/functions/google-places-search
// Recebe { "nicho", "cidade" } e consulta POST https://places.googleapis.com/v1/places:searchText (Google Places API New), marcando as empresas SEM SITE.
// Repassa ao painel com a sessão do usuário logado (as chaves ficam criptografadas no painel).
export default async (req: Request) => {
  if (req.method !== "POST") return Response.json({ error: "use POST" }, { status: 405 });
  const base = process.env.URL || new URL(req.url).origin;
  const res = await fetch(`${base}/api/places/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: req.headers.get("cookie") ?? "" },
    body: await req.text(),
  });
  return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
};
