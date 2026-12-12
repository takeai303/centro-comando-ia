// Vídeos reais em movimento do ramo (Pexels – licença gratuita para uso comercial): topo do site e cartões de serviço.
// A chave fica na Matriz (vale para todos os clientes) ou na própria conta do cliente.
import { withOrg } from "./context";
import { getConfig, getMasterConfig } from "./settings";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type StockVideo = { hd: string; sd: string; poster: string };

const QUERY: Record<string, string> = {
  pizzaria: "pizza cheese", hamburgueria: "burger", lanchonete: "fried snack food", restaurante: "gourmet food plating", japones: "sushi",
  acai: "acai bowl", padaria: "bread bakery", cafeteria: "latte art coffee", churrascaria: "steak grill fire", confeitaria: "chocolate cake",
  barbearia: "barber haircut", salao: "hair salon", unhas: "manicure nails", estetica: "skincare facial", academia: "gym workout",
  pilates: "pilates", tatuagem: "tattoo artist", lavajato: "car wash foam", oficina: "car mechanic", celular: "smartphone repair",
  odontologia: "dentist smile", clinica: "doctor clinic", fisioterapia: "physiotherapy", nutricao: "healthy food salad", psicologia: "therapy session",
  imobiliaria: "luxury house interior", petshop: "dog grooming", veterinaria: "veterinarian dog", advocacia: "lawyer office", contabilidade: "office business meeting",
  solar: "solar panels", construcao: "construction building", autoescola: "driving car", escola: "classroom students", fotografia: "photographer camera",
  eventos: "party celebration", moda: "fashion clothing store", limpeza: "cleaning house", outro: "small business",
};

async function key(orgId: string) {
  const own = await withOrg(orgId, async () => (await getConfig()).PEXELS_API_KEY).catch(() => "");
  if (own) return own;
  return (await getMasterConfig().catch(() => ({} as any))).PEXELS_API_KEY || "";
}

export async function nicheVideos(orgId: string, nicheId: string, n = 6): Promise<StockVideo[]> {
  const k = await key(orgId);
  if (!k) return [];
  const q = QUERY[nicheId] ?? QUERY.outro;
  try {
    const r = await fetch(`https://api.pexels.com/videos/search?query=${encodeURIComponent(q)}&per_page=15&orientation=landscape`, {
      headers: { Authorization: k }, cache: "force-cache", next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return [];
    const j: any = await r.json();
    const out: StockVideo[] = [];
    for (const v of j.videos ?? []) {
      const files = ((v.video_files ?? []) as any[]).filter((f) => f.file_type === "video/mp4" && f.link);
      const pick = (min: number, max: number) => files.filter((f) => f.width >= min && f.width <= max).sort((a, b) => b.width - a.width)[0];
      const hd = pick(1280, 1920) ?? pick(960, 2560);
      const sd = pick(540, 1000) ?? hd;
      if (hd && Number(v.duration) >= 4) out.push({ hd: hd.link, sd: sd.link, poster: v.image ?? "" });
      if (out.length >= n) break;
    }
    return out;
  } catch { return []; }
}
