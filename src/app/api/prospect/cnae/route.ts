import { api } from "@/lib/api";
import { searchByCnae } from "@/lib/prospect";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Extrator de empresas por CNAE (Minha Receita – dados públicos da Receita Federal)
export const GET = api(async (req) => {
  const sp = new URL(req.url).searchParams;
  return searchByCnae({
    cnae: sp.get("cnae") ?? "", uf: sp.get("uf") ?? undefined, municipio: sp.get("municipio") ?? undefined,
    cursor: sp.get("cursor") ?? undefined, onlyActive: sp.get("ativa") !== "0", limit: Number(sp.get("limit") ?? 100),
  });
}, { module: "prospeccao" });
