import { api, body } from "@/lib/api";
import { buildMapsExtension, mapsToken } from "@/lib/maps-ext";

export const dynamic = "force-dynamic";

// Baixa a extensão do Chrome já configurada para esta conta (endereço do painel + token)
export const GET = api(async () => {
  const zip = await buildMapsExtension();
  return new Response(new Uint8Array(zip), { headers: { "Content-Type": "application/zip", "Content-Disposition": 'attachment; filename="scala-captura-maps.zip"', "Cache-Control": "no-store" } });
}, { module: ["prospeccao", "sites"] });

// Gera um token novo (a extensão antiga para de funcionar; é só baixar de novo)
export const POST = api(async (req) => {
  const b = await body<{ regenerate?: boolean }>(req);
  await mapsToken(Boolean(b.regenerate));
  return { ok: true };
}, { module: ["prospeccao", "sites"] });
