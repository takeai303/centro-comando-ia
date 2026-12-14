// Vídeos e fotos reais do ramo (Pexels – licença gratuita para uso comercial): topo do site, cartões, galeria.
// Cada site recebe uma combinação diferente (busca, página e ordem variam pelo próprio site), então dois sites do
// mesmo ramo não saem com as mesmas fotos e os mesmos vídeos.
// A chave fica na Matriz (vale para todos os clientes) ou na própria conta do cliente.
import { withOrg } from "./context";
import { getConfig, getMasterConfig } from "./settings";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type StockVideo = { hd: string; sd: string; poster: string };

// Várias buscas por ramo: cada site usa uma delas (e uma página diferente de resultados)
const QUERY: Record<string, string[]> = {
  pizzaria: ["pizza cheese", "pizza oven", "pizza slice", "pizzeria"],
  hamburgueria: ["burger", "hamburger grill", "cheeseburger", "burger fries"],
  lanchonete: ["fried snack food", "street food", "snack bar", "sandwich"],
  restaurante: ["gourmet food plating", "restaurant dish", "chef cooking", "fine dining"],
  japones: ["sushi", "sushi chef", "japanese food", "sashimi"],
  acai: ["acai bowl", "smoothie bowl", "fruit bowl", "ice cream"],
  padaria: ["bread bakery", "baker bread", "croissant", "fresh bread"],
  cafeteria: ["latte art coffee", "barista", "coffee shop", "espresso"],
  churrascaria: ["steak grill fire", "barbecue", "grilled meat", "churrasco"],
  confeitaria: ["chocolate cake", "cake decorating", "pastry", "desserts"],
  barbearia: ["barber haircut", "barbershop", "beard trim", "barber"],
  salao: ["hair salon", "hairdresser", "hair styling", "hair color"],
  unhas: ["manicure nails", "nail art", "gel nails", "nail salon", "manicure"],
  estetica: ["skincare facial", "facial treatment", "spa skincare", "beauty treatment"],
  academia: ["gym workout", "fitness training", "weight lifting", "crossfit"],
  pilates: ["pilates", "pilates reformer", "pilates studio", "stretching"],
  tatuagem: ["tattoo artist", "tattoo", "tattoo studio", "tattooing"],
  lavajato: ["car wash foam", "car wash", "car detailing", "car polishing"],
  oficina: ["car mechanic", "auto repair", "car engine", "mechanic workshop"],
  celular: ["smartphone repair", "phone repair", "phone screen", "electronics repair"],
  odontologia: ["dentist smile", "dentist", "dental clinic", "teeth"],
  clinica: ["doctor clinic", "medical clinic", "doctor patient", "healthcare"],
  fisioterapia: ["physiotherapy", "physical therapy", "massage therapy", "rehabilitation"],
  nutricao: ["healthy food salad", "healthy meal", "nutrition", "fresh vegetables"],
  psicologia: ["therapy session", "psychologist", "counseling", "calm"],
  imobiliaria: ["luxury house interior", "modern house", "real estate", "apartment interior"],
  petshop: ["dog grooming", "pet shop", "dog bath", "cute dog"],
  veterinaria: ["veterinarian dog", "veterinarian", "vet clinic", "cat vet"],
  advocacia: ["lawyer office", "lawyer", "law books", "business meeting"],
  contabilidade: ["office business meeting", "accountant", "finance office", "calculator documents"],
  solar: ["solar panels", "solar energy", "solar roof", "renewable energy"],
  construcao: ["construction building", "construction worker", "house renovation", "architecture"],
  autoescola: ["driving car", "driving lesson", "car steering wheel", "road driving"],
  escola: ["classroom students", "school kids", "teacher", "students learning"],
  fotografia: ["photographer camera", "photo shoot", "camera lens", "photography studio"],
  eventos: ["party celebration", "wedding party", "event decoration", "celebration"],
  moda: ["fashion clothing store", "fashion model", "clothing boutique", "fashion"],
  limpeza: ["cleaning house", "cleaning service", "housekeeping", "cleaning"],
  outro: ["small business", "shop owner", "customer service", "store"],
};

// Número fixo para cada site (mesmo site = mesmas mídias; sites diferentes = mídias diferentes)
export function seedOf(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function shuffleSeed<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let x = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    const j = x % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function key(orgId: string) {
  const own = await withOrg(orgId, async () => (await getConfig()).PEXELS_API_KEY).catch(() => "");
  if (own) return own;
  return (await getMasterConfig().catch(() => ({} as any))).PEXELS_API_KEY || "";
}

const queries = (nicheId: string) => QUERY[nicheId] ?? QUERY.outro;

export async function nicheVideos(orgId: string, nicheId: string, n = 8, seed = 0, hint = ""): Promise<StockVideo[]> {
  const k = await key(orgId);
  if (!k) return [];
  const qs = queries(nicheId);
  // Ramo "outro" (farmácia, ótica, papelaria…): busca pelo próprio ramo do cliente, em português
  const own = nicheId === "outro" && hint.trim() ? hint.trim().toLowerCase() : "";
  const q = own || qs[seed % qs.length];
  const page = 1 + (Math.floor(seed / qs.length) % 3);
  try {
    const r = await fetch(`https://api.pexels.com/videos/search?query=${encodeURIComponent(q)}&per_page=30&page=${own ? 1 : page}&orientation=landscape${own ? "&locale=pt-BR" : ""}`, {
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
    }
    return shuffleSeed(out, seed).slice(0, n);
  } catch { return []; }
}

// Fotos do ramo pela mesma chave Pexels (busca e ordem diferentes por site)
export async function nichePhotosLive(orgId: string, nicheId: string, n = 14, seed = 0): Promise<string[]> {
  const k = await key(orgId);
  if (!k) return [];
  const qs = queries(nicheId);
  const q = qs[(seed >> 3) % qs.length];
  const page = 1 + ((seed >> 5) % 3);
  try {
    const r = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=40&page=${page}&orientation=landscape`, {
      headers: { Authorization: k }, cache: "force-cache", next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return [];
    const j: any = await r.json();
    const urls = ((j.photos ?? []) as any[]).map((p) => p.src?.large2x || p.src?.large).filter(Boolean) as string[];
    return shuffleSeed(urls, seed).slice(0, n);
  } catch { return []; }
}
