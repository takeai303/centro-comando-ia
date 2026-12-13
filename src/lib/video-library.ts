// Biblioteca de vídeos reais em movimento por ramo (Pexels – licença gratuita, uso comercial permitido).
// Funciona sem chave: o navegador tenta as versões mais leves primeiro e cai para as maiores se alguma não existir.
type V = [id: number, fps: number | null, w: number, h: number, exact?: string];

const LIB: Record<string, V[]> = {
  pizzaria: [[7008562, 25, 1080, 1920], [16423978, 25, 2160, 3840], [28701090, 25, 2160, 3840], [3939628, null, 1920, 1080]],
  hamburgueria: [[6529519, 30, 1920, 1080, "hd_1920_1080_30fps"], [4131833, 24, 1920, 1080], [5986794, null, 1920, 1080], [8523219, null, 1920, 1080], [8879540, 25, 1440, 2732, "uhd_1440_2732_25fps"], [34803863, null, 2160, 3840]],
  churrascaria: [[4781575, 25, 1920, 1080], [8523312, 30, 1920, 1080], [6577410, 25, 1920, 1080], [8523233, 30, 1920, 1080], [8523031, 30, 1920, 1080]],
  barbearia: [[5450148, 30, 3840, 2160, "uhd_2560_1440_30fps"], [9738001, 24, 3840, 2160], [4177894, 30, 1080, 1920]],
  japones: [[8908410, 25, 1080, 1920], [3195811, null, 1920, 1080], [8908333, null, 1080, 1920]],
  cafeteria: [[35973187, 25, 1920, 1080], [5098578, 25, 1920, 1080], [6683383, 25, 3840, 2160], [6769801, 24, 3840, 2160], [30068397, 30, 2160, 3840]],
  academia: [[3196220, 25, 3840, 2160], [35585667, 30, 1920, 1080], [34708346, 25, 2560, 1440], [5319761, 25, 2160, 3840]],
  lavajato: [[6872065, 25, 3840, 2160], [4863282, 30, 1920, 1080], [17712334, 30, 1920, 1080], [6872477, 25, 2160, 3840], [4243807, 60, 3840, 2160]],
  confeitaria: [[28037364, 30, 2160, 3840], [4458661, null, 1920, 1080], [7525498, null, 1920, 1080]],
  salao: [[7754398, 30, 1920, 1080], [7754397, 30, 1920, 1080]],
};
// Só ramos realmente parecidos usam os vídeos de outro (unhas NÃO usa vídeo de cabelo, por exemplo)
const ALIAS: Record<string, string> = {
  lanchonete: "hamburgueria", restaurante: "churrascaria", padaria: "cafeteria", oficina: "lavajato", pilates: "academia",
};

export type VideoSrc = { sources: string[]; poster: string };

function sizes(w: number, h: number, prefer: "light" | "hd") {
  const land = w >= h;
  const L: [number, number, string][] = prefer === "light"
    ? [[960, 540, "sd"], [1280, 720, "hd"], [1920, 1080, "hd"], [640, 360, "sd"], [2560, 1440, "uhd"]]
    : [[1920, 1080, "hd"], [1280, 720, "hd"], [2560, 1440, "uhd"], [960, 540, "sd"]];
  return L.filter(([a]) => a <= Math.max(w, h)).map(([a, b, q]) => (land ? `${q}_${a}_${b}` : `${q}_${b}_${a}`));
}

export function libraryVideos(nicheId: string, prefer: "light" | "hd" = "light", seed = 0): VideoSrc[] {
  const base = LIB[nicheId] ?? LIB[ALIAS[nicheId] ?? ""] ?? [];
  const k = base.length ? seed % base.length : 0;
  const list = [...base.slice(k), ...base.slice(0, k)]; // cada site começa por um vídeo diferente
  return list.map(([id, fps, w, h, exact]) => {
    const fpsList = fps ? [fps] : [30, 25, 24];
    const base = `https://videos.pexels.com/video-files/${id}/${id}-`;
    const sources = [...sizes(w, h, prefer).flatMap((s) => fpsList.map((f) => `${base}${s}_${f}fps.mp4`)), ...(exact ? [`${base}${exact}.mp4`] : [])];
    return { sources: [...new Set(sources)], poster: `https://images.pexels.com/videos/${id}/pictures/preview-0.jpg` };
  });
}

// Fotos do produto em FUNDO PRETO (Pexels, grátis): no topo o preto some e fica só o produto flutuando
const CUT: Record<string, number[]> = {
  churrascaria: [40646215, 28902905],
  hamburgueria: [17518459, 18713426, 21820165, 19247581],
  lanchonete: [18713425, 12034622, 18713429],
  pizzaria: [2762938],
  japones: [13790212, 36292343, 8672034],
};
export function cutoutPhotos(nicheId: string, seed = 0): string[] {
  const base = CUT[nicheId] ?? (nicheId === "restaurante" ? CUT.churrascaria : []);
  const k = base.length ? seed % base.length : 0;
  const ids = [...base.slice(k), ...base.slice(0, k)]; // cada site começa por um produto diferente
  return ids.map((id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=900`);
}
