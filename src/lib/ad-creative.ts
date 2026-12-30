// Criativo de anúncio DE VERDADE (não só foto): foto do produto/público + headline grande com palavra em destaque,
// subtítulo, selo, botão de chamada e mockup do produto, nos formatos do feed (4:5) e do Stories/Reels (9:16).
import path from "path";
import { mkdirSync, writeFileSync, existsSync } from "fs";

// Fontes do próprio projeto (Poppins e Anton), para o texto sair igual em qualquer servidor
export function setupFonts() {
  try {
    const dir = path.join(process.cwd(), "assets", "fonts");
    const conf = path.join("/tmp", "scala-fonts", "fonts.conf");
    if (!existsSync(conf)) {
      mkdirSync(path.dirname(conf), { recursive: true });
      writeFileSync(conf, `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><dir>${dir}</dir><include ignore_missing="yes">/etc/fonts/fonts.conf</include><cachedir>/tmp/scala-fonts/cache</cachedir></fontconfig>`);
    }
    process.env.FONTCONFIG_FILE = conf;
  } catch { /* usa as fontes do sistema */ }
}
setupFonts();

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const hex = (c: string | undefined, d: string) => (/^#[0-9a-f]{6}$/i.test(String(c)) ? String(c) : d);

// Quebra o texto em linhas pelo tamanho aproximado das letras
function wrap(text: string, size: number, maxW: number, factor = 0.58) {
  const words = text.trim().split(/\s+/); const lines: string[] = []; let cur = "";
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (t.length * size * factor > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

export type AdSpec = { produto?: string; headline: string; destaque?: string; sub?: string; cta?: string; selo?: string; marca?: string; primary?: string; accent?: string; dark?: boolean };

export async function composeAd(photo: { base64: string }, spec: AdSpec, format: "feed" | "story", cover?: { base64: string }) {
  const sharp = (await import("sharp")).default;
  const W = 1080, H = format === "story" ? 1920 : 1350;
  const accent = hex(spec.accent, "#facc15"), primary = hex(spec.primary, "#6d28d9");
  const pad = 72, maxW = W - pad * 2;
  const head = spec.headline.toUpperCase();
  let hs = format === "story" ? 104 : 92;
  let lines = wrap(head, hs, maxW, 0.47);
  while (lines.length > 4 && hs > 60) { hs -= 8; lines = wrap(head, hs, maxW, 0.47); }
  const hl = (spec.destaque ?? "").toUpperCase().split(/\s+/).filter(Boolean);
  const subLines = spec.sub ? wrap(spec.sub, 40, maxW, 0.5).slice(0, 3) : [];
  const ctaY = H - (format === "story" ? 260 : 150);
  const subY = ctaY - 70 - subLines.length * 52;
  const headY = subY - 36 - (lines.length - 1) * hs * 1.02;
  const tspans = (line: string) => line.split(" ").map((w) => `<tspan fill="${hl.includes(w.replace(/[^\p{L}\p{N}]/gu, "")) || hl.includes(w) ? accent : "#ffffff"}">${esc(w)} </tspan>`).join("");
  const ctaText = (spec.cta || "Saiba mais").toUpperCase();
  const ctaW = Math.min(maxW, ctaText.length * 26 + 140);
  const seloText = (spec.selo || "").toUpperCase();
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
<defs>
  <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.15"/><stop offset="0.35" stop-color="#000" stop-opacity="0.05"/><stop offset="0.62" stop-color="${primary}" stop-opacity="0.55"/><stop offset="1" stop-color="#05060a" stop-opacity="0.96"/></linearGradient>
  <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000" flood-opacity="0.55"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#g)"/>
${seloText ? `<g filter="url(#sh)"><rect x="${pad}" y="${pad}" rx="28" ry="28" width="${seloText.length * 19 + 64}" height="56" fill="${accent}"/><text x="${pad + 32}" y="${pad + 38}" font-family="Poppins, DejaVu Sans, sans-serif" font-weight="700" font-size="28" fill="#111">${esc(seloText)}</text></g>` : ""}
${spec.marca ? `<text x="${W - pad}" y="${pad + 38}" text-anchor="end" font-family="Poppins, DejaVu Sans, sans-serif" font-weight="700" font-size="28" fill="#fff" opacity="0.9" filter="url(#sh)">${esc(spec.marca)}</text>` : ""}
<g filter="url(#sh)" font-family="Anton, Poppins, DejaVu Sans, sans-serif" font-size="${hs}" letter-spacing="1">
${lines.map((l, i) => `<text xml:space="preserve" x="${pad}" y="${Math.round(headY + i * hs * 1.02)}">${tspans(l).trim()}</text>`).join("\n")}
</g>
${subLines.map((l, i) => `<text x="${pad}" y="${subY + 30 + i * 52}" font-family="Poppins, DejaVu Sans, sans-serif" font-weight="700" font-size="38" fill="#fff" opacity="0.92" filter="url(#sh)">${esc(l)}</text>`).join("\n")}
<g filter="url(#sh)"><rect x="${pad}" y="${ctaY}" rx="44" ry="44" width="${ctaW}" height="88" fill="${accent}"/><text x="${pad + ctaW / 2}" y="${ctaY + 58}" text-anchor="middle" font-family="Poppins, DejaVu Sans, sans-serif" font-weight="700" font-size="36" fill="#111">${esc(ctaText)}  →</text></g>
</svg>`;
  const base = await sharp(Buffer.from(photo.base64, "base64")).resize(W, H, { fit: "cover", position: "attention" }).toBuffer();
  const layers: { input: Buffer; top: number; left: number }[] = [];
  if (cover) {
    // Mockup do produto (capa do e-book) inclinado, no canto de cima
    const cw = format === "story" ? 420 : 360;
    // (o sharp gira antes de aplicar a borda, então são 2 passos)
    const ch = Math.round(cw * 1.4);
    const tl = spec.produto ? wrap(spec.produto.toUpperCase(), 40, cw - 48, 0.5).slice(0, 4) : [];
    const coverSvg = `<svg width="${cw}" height="${ch}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${primary}" stop-opacity="0.92"/><stop offset="0.45" stop-color="${primary}" stop-opacity="0.35"/><stop offset="1" stop-color="#000" stop-opacity="0.2"/></linearGradient></defs><rect width="${cw}" height="${ch}" fill="url(#c)"/><rect x="0" y="0" width="14" height="${ch}" fill="#000" opacity="0.25"/>${tl.map((l, i) => `<text x="34" y="${70 + i * 46}" font-family="Poppins, DejaVu Sans, sans-serif" font-weight="700" font-size="40" fill="#fff">${esc(l)}</text>`).join("")}<rect x="34" y="${84 + tl.length * 46}" width="90" height="8" rx="4" fill="${accent}"/></svg>`;
    const titled = await sharp(Buffer.from(cover.base64, "base64")).resize(cw, ch, { fit: "cover" }).composite(spec.produto ? [{ input: Buffer.from(coverSvg), top: 0, left: 0 }] : []).png().toBuffer();
    const framed = await sharp(titled).extend({ top: 6, bottom: 6, left: 6, right: 6, background: { r: 255, g: 255, b: 255, alpha: 1 } }).png().toBuffer();
    const c = await sharp(framed).ensureAlpha().rotate(-6, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    layers.push({ input: c, top: format === "story" ? 220 : 150, left: W - cw - pad - 10 });
  }
  layers.push({ input: Buffer.from(svg), top: 0, left: 0 });
  const out = await sharp(base).composite(layers).jpeg({ quality: 90 }).toBuffer();
  return out.toString("base64");
}
