// Telas de texto (fundo transparente) que entram por cima do vídeo no Reel da Bia
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

export type Seg = { kind: "hook" | "tip" | "cta"; k: string; t: string; b: string; n?: number; brand: string };
const clean = (s: string) => String(s || "").replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{2B00}-\u{2BFF}→←]/gu, "").trim();

export async function renderOverlay(s: Seg, matriz: boolean): Promise<Buffer> {
  const pub = path.join(process.cwd(), "public");
  const [bold, medium] = await Promise.all([readFile(path.join(pub, "fonts/Poppins-Bold.ttf")), readFile(path.join(pub, "fonts/Poppins-Medium.ttf"))]);
  const logo = matriz ? `data:image/png;base64,${(await readFile(path.join(pub, "brand/scala-logo-dark.png")).catch(() => Buffer.alloc(0))).toString("base64")}` : "";
  const t = clean(s.t), b = clean(s.b), k = clean(s.k);
  const size = s.kind === "hook" ? (t.length > 40 ? 96 : 116) : t.length > 40 ? 80 : 96;
  const img = new ImageResponse(
    (
      <div style={{ width: 1080, height: 1920, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 80px", fontFamily: "Poppins", color: "#fff", background: s.kind === "hook" ? "linear-gradient(180deg, rgba(0,0,0,0) 30%, rgba(5,6,20,.78) 100%)" : "rgba(5,6,20,.62)" }}>
        <div style={{ display: "flex", flexDirection: "column", marginTop: s.kind === "hook" ? 560 : 0 }}>
          <div style={{ display: "flex", alignSelf: "flex-start", padding: "12px 28px", borderRadius: 999, background: s.kind === "cta" ? "rgba(16,185,129,.85)" : "rgba(109,76,224,.9)", fontSize: 34, fontWeight: 500, letterSpacing: 3 }}>{k.toUpperCase()}</div>
          {s.kind === "tip" && <div style={{ display: "flex", marginTop: 30, fontSize: 180, fontWeight: 700, lineHeight: 1, color: "rgba(196,181,253,.55)" }}>{String(s.n ?? 1).padStart(2, "0")}</div>}
          <div style={{ display: "flex", marginTop: s.kind === "tip" ? 6 : 36, fontSize: size, fontWeight: 700, lineHeight: 1.08, textShadow: "0 6px 30px rgba(0,0,0,.6)" }}>{t}</div>
          <div style={{ display: "flex", width: 150, height: 12, borderRadius: 12, marginTop: 40, background: "linear-gradient(90deg,#8b5cf6,#38bdf8)" }} />
          {b && <div style={{ display: "flex", marginTop: 40, fontSize: 50, fontWeight: 500, lineHeight: 1.38, color: "rgba(255,255,255,.92)", textShadow: "0 4px 20px rgba(0,0,0,.6)" }}>{b}</div>}
          {s.kind === "cta" && <div style={{ display: "flex", alignSelf: "flex-start", marginTop: 60, padding: "26px 50px", borderRadius: 28, background: "linear-gradient(90deg,#10b981,#16a34a)", fontSize: 46, fontWeight: 700 }}>Link na bio</div>}
        </div>
        <div style={{ position: "absolute", bottom: 150, left: 80, display: "flex" }}>{logo ? <img src={logo} alt="" width={250} /> : <div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: "#c4b5fd" }}>{clean(s.brand)}</div>}</div>
      </div>
    ),
    { width: 1080, height: 1920, fonts: [{ name: "Poppins", data: bold, weight: 700, style: "normal" }, { name: "Poppins", data: medium, weight: 500, style: "normal" }] },
  );
  return Buffer.from(await img.arrayBuffer());
}
