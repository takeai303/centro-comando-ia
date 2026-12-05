import { api, body } from "@/lib/api";
import { searchByCnae, type CnaeFilters } from "@/lib/prospect";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Extrator de empresas por CNAE (Minha Receita – dados públicos da Receita Federal)
export const POST = api(async (req) => {
  const b = await body<{ cnae: string; uf?: string; municipio?: string; cursor?: string; ativa?: boolean; limit?: number; filters?: CnaeFilters }>(req);
  return searchByCnae({ cnae: b.cnae ?? "", uf: b.uf, municipio: b.municipio, cursor: b.cursor, onlyActive: b.ativa !== false, limit: b.limit, filters: b.filters });
}, { module: "prospeccao" });

export const GET = api(async (req) => {
  const sp = new URL(req.url).searchParams;
  return searchByCnae({
    cnae: sp.get("cnae") ?? "", uf: sp.get("uf") ?? undefined, municipio: sp.get("municipio") ?? undefined,
    cursor: sp.get("cursor") ?? undefined, onlyActive: sp.get("ativa") !== "0", limit: Number(sp.get("limit") ?? 100),
  });
}, { module: "prospeccao" });
