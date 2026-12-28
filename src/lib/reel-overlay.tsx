// Telas do Reel no estilo "quadro branco" (igual ao vídeo de referência do Diego): fundo branco, título, itens com ✓
// aparecendo um a um, legenda da fala embaixo e a logo da empresa no topo. Fundo transparente: entram por cima do desenho.
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

export type Seg = { kind: "hook" | "tip" | "cta"; k: string; t: string; b: string; n?: number; brand: string; itens?: string[] };
const clean = (s: string) => String(s || "").replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{2B00}-\u{2BFF}→←]/gu, "").trim();
const BLUE = "#1565c0";

async function fonts() {
  const pub = path.join(process.cwd(), "public");
  const [bold, medium] = await Promise.all([readFile(path.join(pub, "fonts/Poppins-Bold.ttf")), readFile(path.join(pub, "fonts/Poppins-Medium.ttf"))]);
  return [{ name: "Poppins", data: bold, weight: 700 as const, style: "normal" as const }, { name: "Poppins", data: medium, weight: 500 as const, style: "normal" as const }];
}
const png = async (el: React.ReactElement) => Buffer.from(await new ImageResponse(el, { width: 1080, height: 1920, fonts: await fonts() }).arrayBuffer());

// Fundo branco com a logo no topo (base de todas as partes)
export async function renderBase(logoUrl: string | null, brand: string) {
  return png(
    <div style={{ width: 1080, height: 1920, display: "flex", flexDirection: "column", alignItems: "center", background: "#ffffff", fontFamily: "Poppins" }}>
      <div style={{ display: "flex", marginTop: 70, height: 130, alignItems: "center" }}>
        {logoUrl ? <img src={logoUrl} alt="" height={130} /> : <div style={{ display: "flex", fontSize: 54, fontWeight: 700, color: BLUE }}>{clean(brand)}</div>}
      </div>
    </div>,
  );
}

// Título + itens (mostra os `shown` primeiros itens) na parte de baixo
export async function renderText(s: Seg, shown: number, color = BLUE) {
  const C = color;
  const t = clean(s.t);
  const itens = (s.itens ?? []).map(clean).filter(Boolean);
  const size = t.length > 42 ? 66 : 78;
  return png(
    <div style={{ width: 1080, height: 1920, display: "flex", flexDirection: "column", fontFamily: "Poppins", color: "#111827" }}>
      <div style={{ display: "flex", flexDirection: "column", position: "absolute", top: 1250, left: 90, right: 90 }}>
        {s.kind === "tip" && <div style={{ display: "flex", fontSize: 38, fontWeight: 700, color: C, letterSpacing: 2 }}>{`DICA ${s.n ?? 1}`}</div>}
        <div style={{ display: "flex", fontSize: size, fontWeight: 700, fontStyle: "italic", lineHeight: 1.1, marginTop: 8 }}>{t}</div>
        {itens.slice(0, shown).map((x, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", marginTop: i ? 18 : 34 }}>
            <svg width="56" height="56" viewBox="0 0 56 56"><path d="M10 29 L23 42 L47 14" stroke={C} strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <div style={{ display: "flex", marginLeft: 22, fontSize: 52, fontWeight: 700, fontStyle: "italic" }}>{x}</div>
          </div>
        ))}
        {s.kind === "cta" && <div style={{ display: "flex", alignSelf: "flex-start", marginTop: 40, padding: "22px 46px", borderRadius: 24, background: C, color: "#fff", fontSize: 46, fontWeight: 700 }}>Link na bio</div>}
      </div>
    </div>,
  );
}

// Legenda da fala (como no vídeo de referência), embaixo
export async function renderCaption(text: string) {
  return png(
    <div style={{ width: 1080, height: 1920, display: "flex", fontFamily: "Poppins" }}>
      <div style={{ position: "absolute", bottom: 90, left: 70, right: 70, display: "flex", justifyContent: "center" }}>
        <div style={{ display: "flex", padding: "16px 26px", borderRadius: 16, background: "rgba(17,24,39,.85)", color: "#fff", fontSize: 40, fontWeight: 500, lineHeight: 1.3, textAlign: "center" }}>{clean(text)}</div>
      </div>
    </div>,
  );
}
