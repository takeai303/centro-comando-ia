// Função pública da Netlify: /.netlify/functions/twilio-twiml
// A Twilio busca este XML quando o cliente atende a ligação (usado no parâmetro "Url" da chamada,
// necessário em contas Trial, que não aceitam o parâmetro "Twiml" direto).
// Texto opcional: ?texto=... (GET) ou campo "texto" (POST).
const PADRAO = "Olá! Esta é uma chamada de teste do seu painel de atendimento inteligente.";

const xml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export default async (req: Request) => {
  const url = new URL(req.url);
  let texto = url.searchParams.get("texto") ?? "";
  if (!texto && req.method === "POST") {
    const raw = await req.text().catch(() => "");
    texto = new URLSearchParams(raw).get("texto") ?? "";
  }
  texto = (texto || PADRAO).trim().slice(0, 3000);
  const body = `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="pt-BR" voice="Polly.Camila">${xml(texto)}</Say></Response>`;
  return new Response(body, { status: 200, headers: { "Content-Type": "text/xml; charset=utf-8", "Cache-Control": "no-store" } });
};
