import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { withSystem } from "@/lib/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Tela de Story (1080x1920, JPEG) da sequência em carrossel da Bia: gancho → dicas → chamada final.
type Slide = { k: string; t: string; b: string; n: number; total: number; brand: string; cta?: boolean };
const clean = (s: string) => String(s || "").replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{2B00}-\u{2BFF}]/gu, "").trim();

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const post = await withSystem(() => prisma.igPost.findUnique({ where: { id }, select: { caption: true, mediaType: true, organizationId: true } }));
  if (!post || post.mediaType !== "STORY") return new Response("Não encontrada", { status: 404 });
  let s: Slide;
  try { s = JSON.parse(post.caption); } catch { return new Response("Inválida", { status: 400 }); }
  const t = clean(s.t), b = clean(s.b), k = clean(s.k);
  const size = t.length > 60 ? 76 : t.length > 34 ? 92 : 112;
  const pub = path.join(process.cwd(), "public");
  const [bold, medium] = await Promise.all([readFile(path.join(pub, "fonts/Poppins-Bold.ttf")), readFile(path.join(pub, "fonts/Poppins-Medium.ttf"))]);
  const logo = post.organizationId === "org_matriz" ? `data:image/png;base64,${(await readFile(path.join(pub, "brand/scala-logo-dark.png")).catch(() => Buffer.alloc(0))).toString("base64")}` : "";
  const first = s.n === 1;
  const img = new ImageResponse(
    (
      <div style={{ width: 1080, height: 1920, display: "flex", flexDirection: "column", background: "linear-gradient(165deg,#070b1f 0%,#160f3d 55%,#070b1f 100%)", position: "relative", fontFamily: "Poppins", color: "#fff" }}>
        <div style={{ position: "absolute", top: -280, right: -280, width: 900, height: 900, borderRadius: 9999, background: "radial-gradient(circle, rgba(109,76,224,.55) 0%, rgba(109,76,224,0) 70%)", display: "flex" }} />
        <div style={{ position: "absolute", bottom: -320, left: -320, width: 1000, height: 1000, borderRadius: 9999, background: "radial-gradient(circle, rgba(59,130,246,.4) 0%, rgba(59,130,246,0) 70%)", display: "flex" }} />
        {/* progresso da sequência */}
        <div style={{ display: "flex", gap: 12, padding: "200px 90px 0" }}>
          {Array.from({ length: s.total }).map((_, i) => <div key={i} style={{ display: "flex", flex: 1, height: 10, borderRadius: 10, background: i < s.n ? "#a78bfa" : "rgba(255,255,255,.18)" }} />)}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", padding: "0 90px" }}>
          <div style={{ display: "flex", alignSelf: "flex-start", padding: "14px 30px", borderRadius: 999, background: s.cta ? "rgba(16,185,129,.18)" : "rgba(255,255,255,.08)", border: `2px solid ${s.cta ? "rgba(52,211,153,.5)" : "rgba(255,255,255,.18)"}`, color: s.cta ? "#6ee7b7" : "#c4b5fd", fontSize: 34, fontWeight: 500, letterSpacing: 3 }}>{k.toUpperCase()}</div>
          {!first && !s.cta && <div style={{ display: "flex", marginTop: 40, fontSize: 200, fontWeight: 700, lineHeight: 1, color: "rgba(167,139,250,.35)" }}>{String(s.n - 1).padStart(2, "0")}</div>}
          <div style={{ display: "flex", marginTop: first || s.cta ? 50 : 10, fontSize: size, fontWeight: 700, lineHeight: 1.1 }}>{t}</div>
          <div style={{ display: "flex", width: 140, height: 10, borderRadius: 10, marginTop: 44, background: "linear-gradient(90deg,#8b5cf6,#38bdf8)" }} />
          <div style={{ display: "flex", marginTop: 44, fontSize: 48, fontWeight: 500, lineHeight: 1.4, color: "rgba(255,255,255,.85)" }}>{b}</div>
          {s.cta && <div style={{ display: "flex", alignSelf: "flex-start", marginTop: 70, padding: "28px 54px", borderRadius: 30, background: "linear-gradient(90deg,#10b981,#16a34a)", fontSize: 46, fontWeight: 700 }}>Responda esta mensagem</div>}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 90px 230px" }}>
          {logo ? <img src={logo} alt="" width={260} /> : <div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: "#c4b5fd" }}>{clean(s.brand)}</div>}
          <div style={{ display: "flex", fontSize: 34, fontWeight: 500, color: "rgba(255,255,255,.55)" }}>{s.n}/{s.total}{s.n < s.total ? "  ›" : ""}</div>
        </div>
      </div>
    ),
    { width: 1080, height: 1920, fonts: [{ name: "Poppins", data: bold, weight: 700, style: "normal" }, { name: "Poppins", data: medium, weight: 500, style: "normal" }] },
  );
  const png = Buffer.from(await img.arrayBuffer());
  let out: Buffer = png, mime = "image/png";
  try { const sharp = (await import("sharp")).default; out = await sharp(png).jpeg({ quality: 90 }).toBuffer(); mime = "image/jpeg"; } catch { /* PNG */ }
  return new Response(new Uint8Array(out), { headers: { "Content-Type": mime, "Content-Length": String(out.length), "Cache-Control": "public, max-age=86400" } });
}
