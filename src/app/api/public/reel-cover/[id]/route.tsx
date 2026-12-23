import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { withSystem } from "@/lib/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Capa do Reel (1080x1920, JPEG) gerada pelo painel: o Instagram baixa daqui em vez de usar o 1º quadro (que costuma ser preto).
// Fundo escuro com brilho, chamada grande no centro (área que aparece no perfil) e a marca da empresa embaixo.
const clean = (s: string) => s
  .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{2B00}-\u{2BFF}]/gu, "")
  .replace(/#\S+/g, "").replace(/\s+/g, " ").trim();

function hookOf(title: string, caption: string) {
  const first = clean((caption || "").split("\n").find((l) => clean(l).length >= 8) ?? "");
  let t = first && first.length <= 90 ? first : clean(title) || first;
  if (t.length > 90) t = t.slice(0, 87).replace(/\s\S*$/, "") + "…";
  return t || "Assista até o final";
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const post = await withSystem(() => prisma.igPost.findUnique({ where: { id }, select: { title: true, caption: true, organizationId: true } }));
  if (!post) return new Response("Não encontrada", { status: 404 });
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: post.organizationId }, select: { name: true } })).catch(() => null);
  const isMatriz = post.organizationId === "org_matriz";
  const brand = isMatriz ? "Scala AI" : (org?.name || "");
  const hook = hookOf(post.title, post.caption);
  const words = hook.split(" ");
  const cut = Math.max(1, words.length - Math.min(2, Math.ceil(words.length / 3)));
  const head = words.slice(0, cut).join(" "), tail = words.slice(cut).join(" ");
  const size = hook.length > 60 ? 84 : hook.length > 35 ? 100 : 120;
  const pub = path.join(process.cwd(), "public");
  const [bold, medium] = await Promise.all([readFile(path.join(pub, "fonts/Poppins-Bold.ttf")), readFile(path.join(pub, "fonts/Poppins-Medium.ttf"))]);
  const logo = isMatriz ? `data:image/png;base64,${(await readFile(path.join(pub, "brand/scala-logo-dark.png")).catch(() => Buffer.alloc(0))).toString("base64")}` : "";

  const img = new ImageResponse(
    (
      <div style={{ width: 1080, height: 1920, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "linear-gradient(160deg,#070b1f 0%,#140f3a 55%,#070b1f 100%)", position: "relative", fontFamily: "Poppins" }}>
        <div style={{ position: "absolute", top: -260, left: -260, width: 900, height: 900, borderRadius: 9999, background: "radial-gradient(circle, rgba(109,76,224,.55) 0%, rgba(109,76,224,0) 70%)", display: "flex" }} />
        <div style={{ position: "absolute", bottom: -300, right: -300, width: 1000, height: 1000, borderRadius: 9999, background: "radial-gradient(circle, rgba(59,130,246,.45) 0%, rgba(59,130,246,0) 70%)", display: "flex" }} />
        {brand && <div style={{ position: "absolute", top: 300, display: "flex", padding: "14px 34px", borderRadius: 999, background: "rgba(255,255,255,.08)", border: "2px solid rgba(255,255,255,.18)", color: "#c4b5fd", fontSize: 34, fontWeight: 500, letterSpacing: 4 }}>{brand.toUpperCase()}</div>}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "0 90px", textAlign: "center" }}>
          <div style={{ display: "flex", color: "#ffffff", fontSize: size, fontWeight: 700, lineHeight: 1.08, textAlign: "center", justifyContent: "center" }}>{head}</div>
          {tail && <div style={{ display: "flex", marginTop: 26, padding: "10px 34px", borderRadius: 26, background: "linear-gradient(90deg,#10b981,#16a34a)", color: "#ffffff", fontSize: size, fontWeight: 700, lineHeight: 1.08 }}>{tail}</div>}
        </div>
        <div style={{ position: "absolute", bottom: 330, display: "flex", alignItems: "center", gap: 18, padding: "20px 44px", borderRadius: 999, background: "#ffffff", color: "#0b1530", fontSize: 40, fontWeight: 700 }}>
          <svg width="34" height="38" viewBox="0 0 34 38"><path d="M2 2 L32 19 L2 36 Z" fill="#6d4ce0" /></svg>
          Assista até o final
        </div>
        {logo && <img src={logo} alt="" width={300} style={{ position: "absolute", bottom: 90 }} />}
      </div>
    ),
    { width: 1080, height: 1920, fonts: [{ name: "Poppins", data: bold, weight: 700, style: "normal" }, { name: "Poppins", data: medium, weight: 500, style: "normal" }] },
  );
  const png = Buffer.from(await img.arrayBuffer());
  let out: Buffer = png, mime = "image/png";
  try { const sharp = (await import("sharp")).default; out = await sharp(png).jpeg({ quality: 90 }).toBuffer(); mime = "image/jpeg"; } catch { /* sem conversor: PNG */ }
  return new Response(new Uint8Array(out), { headers: { "Content-Type": mime, "Content-Length": String(out.length), "Cache-Control": "public, max-age=86400" } });
}
