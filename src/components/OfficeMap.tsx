"use client";
// Escritório Virtual top-down em pixel-art (arte própria, desenhada em código): salas, móveis, árvores e avatares que andam.
// Setas/WASD ou clique para andar. Cada membro aparece na sua mesa; quem anda pelo mapa aparece onde está.

/* eslint-disable @typescript-eslint/no-explicit-any */
export type OfficeMember = { id: string; name: string; sector: "diretoria" | "comercial" | "contabilidade"; role: string; status: "online" | "atendimento" | "offline"; x?: number | null; y?: number | null; talking?: boolean };

const T = 32; // tamanho do tile
const P = 3; // tamanho do "pixel" dos personagens
const COLS = 46;
const ROWS = 30;
export const MAP_W = COLS * T;
export const MAP_H = ROWS * T;

type Ctx = CanvasRenderingContext2D;
const px = (c: Ctx, x: number, y: number, w: number, h: number, color: string) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };
const rnd = (i: number) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };

// ---------- pisos ----------
function wood(c: Ctx, tx: number, ty: number) {
  const x = tx * T, y = ty * T;
  px(c, x, y, T, T, "#f2e2cc");
  for (let r = 0; r < 4; r++) {
    px(c, x, y + r * 8 + 7, T, 1, "#e4cfb2");
    const off = (r + ty * 4) % 2 ? 0 : 8;
    for (let k = off; k < T; k += 16) px(c, x + k, y + r * 8, 1, 7, "#e4cfb2");
    if ((tx + r + ty) % 5 === 0) px(c, x + 3, y + r * 8 + 2, 6, 2, "#f7ebd9");
  }
}
function carpet(c: Ctx, tx: number, ty: number, a: string, b: string) {
  const x = tx * T, y = ty * T;
  px(c, x, y, T, T, a);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j + tx + ty) % 2 === 0) px(c, x + i * 8 + 2, y + j * 8 + 2, 4, 4, b);
}
function stripes(c: Ctx, tx: number, ty: number, a: string, b: string) {
  const x = tx * T, y = ty * T;
  px(c, x, y, T, T, a);
  px(c, x, y, 10, T, b);
}
function tiles(c: Ctx, tx: number, ty: number, a: string, b: string) {
  const x = tx * T, y = ty * T;
  px(c, x, y, T, T, a);
  px(c, x + 14, y + 4, 4, 24, b); px(c, x + 4, y + 14, 24, 4, b);
  px(c, x, y, T, 1, b); px(c, x, y, 1, T, b);
}
function grass(c: Ctx, tx: number, ty: number) {
  const x = tx * T, y = ty * T;
  px(c, x, y, T, T, "#cfe8cf");
  for (let i = 0; i < 6; i++) { const r = rnd(tx * 97 + ty * 31 + i); px(c, x + Math.floor(r * 28), y + Math.floor(rnd(r * 99) * 28), 2, 2, "#b9dcb9"); }
}

// ---------- paredes ----------
function wallTop(c: Ctx, x: number, y: number, w: number) {
  px(c, x, y, w, 12, "#a7abd0"); px(c, x, y, w, 3, "#c3c6e6"); px(c, x, y + 12, w, 20, "#62668f"); px(c, x, y + 12, w, 2, "#7d82ad"); px(c, x, y + 30, w, 2, "#474b70");
  for (let i = 8; i < w; i += 64) px(c, x + i, y + 16, 2, 12, "#575b83");
}
function windowOn(c: Ctx, x: number, y: number, w: number) {
  px(c, x, y + 6, w, 22, "#3a3f63");
  for (let i = 0; i < w / 18; i++) { px(c, x + 3 + i * 18, y + 9, 14, 16, "#8fe3ef"); px(c, x + 4 + i * 18, y + 10, 5, 3, "#d6f8fc"); }
}
function wallSide(c: Ctx, x: number, y: number, h: number) { px(c, x - 2, y, 10, h, "#a7abd0"); px(c, x - 2, y, 2, h, "#c3c6e6"); px(c, x + 8, y, 3, h, "#6d7199"); }

// ---------- móveis ----------
function shadow(c: Ctx, x: number, y: number, w: number) { c.fillStyle = "rgba(0,0,0,.12)"; c.fillRect(x + 2, y, w - 4, 4); }
function desk(c: Ctx, x: number, y: number, w = 64, kind = 0) {
  shadow(c, x, y + 30, w);
  px(c, x, y, w, 26, "#f7f7f9"); px(c, x, y + 26, w, 4, "#cfd2dc"); px(c, x + 2, y + 30, 4, 4, "#6b6f84"); px(c, x + w - 6, y + 30, 4, 4, "#6b6f84");
  // monitores
  const mon = (mx: number, color: string) => {
    px(c, mx + 7, y + 4, 8, 4, "#22263a"); px(c, mx + 9, y + 2, 4, 4, "#2b2f45");
    px(c, mx - 1, y - 13, 24, 17, "#1d2134"); px(c, mx + 1, y - 11, 20, 12, color);
    px(c, mx + 2, y - 10, 7, 2, "rgba(255,255,255,.5)"); px(c, mx + 3, y - 6, 12, 1, "rgba(255,255,255,.25)"); px(c, mx + 3, y - 4, 9, 1, "rgba(255,255,255,.25)");
  };
  const screens = ["#58b4ff", "#ff7ab6", "#7ee0a5", "#ffd36b"];
  mon(x + 8, screens[kind % 4]);
  if (w >= 64) mon(x + 34, screens[(kind + 1) % 4]);
  px(c, x + 10, y + 14, 26, 6, "#3d4256"); for (let i = 0; i < 6; i++) px(c, x + 12 + i * 4, y + 15, 2, 2, "#8a90a8");
  px(c, x + w - 14, y + 15, 6, 5, "#3d4256");
  if (kind % 3 === 1) { px(c, x + w - 12, y + 2, 6, 7, "#c0603a"); px(c, x + w - 13, y - 4, 8, 6, "#4caf50"); }
  if (kind % 3 === 2) { px(c, x + w - 12, y + 3, 6, 6, "#ffffff"); px(c, x + w - 11, y + 4, 4, 2, "#8a5a3c"); }
}
function chair(c: Ctx, x: number, y: number, color = "#3b3f55") {
  c.fillStyle = "rgba(0,0,0,.15)"; c.beginPath(); c.ellipse(x + 12, y + 24, 12, 4, 0, 0, Math.PI * 2); c.fill();
  px(c, x + 2, y + 20, 4, 4, "#1f2130"); px(c, x + 18, y + 20, 4, 4, "#1f2130"); px(c, x + 10, y + 22, 4, 3, "#1f2130");
  px(c, x + 3, y + 8, 18, 12, color); px(c, x + 3, y + 8, 18, 3, shade(color, 25));
  px(c, x + 5, y, 14, 9, shade(color, -12)); px(c, x + 6, y + 1, 12, 2, shade(color, 18));
  px(c, x, y + 10, 3, 8, shade(color, -20)); px(c, x + 21, y + 10, 3, 8, shade(color, -20));
}
function plant(c: Ctx, x: number, y: number, big = false) {
  const s = big ? 1.5 : 1;
  shadow(c, x, y + 26 * s, 22 * s);
  px(c, x + 5 * s, y + 16 * s, 12 * s, 11 * s, "#b5643a"); px(c, x + 5 * s, y + 16 * s, 12 * s, 3 * s, "#d07a4a");
  const leaf = (lx: number, ly: number, w: number, h: number, col: string) => px(c, x + lx * s, y + ly * s, w * s, h * s, col);
  leaf(2, 4, 8, 12, "#3f9b4f"); leaf(12, 2, 8, 14, "#4fb860"); leaf(7, 0, 8, 10, "#62cc73"); leaf(0, 10, 6, 6, "#2f8a40"); leaf(16, 8, 6, 8, "#2f8a40");
}
function tree(c: Ctx, x: number, y: number, pine = false) {
  c.fillStyle = "rgba(0,0,0,.12)"; c.beginPath(); c.ellipse(x + 40, y + 92, 30, 7, 0, 0, Math.PI * 2); c.fill();
  px(c, x + 34, y + 62, 12, 30, "#7a4b2a"); px(c, x + 34, y + 62, 4, 30, "#8f5d36");
  if (pine) {
    for (let i = 0; i < 5; i++) px(c, x + 40 - (8 + i * 6), y + 4 + i * 12, (8 + i * 6) * 2, 14, i % 2 ? "#3c8f4e" : "#47a35a");
  } else {
    const blob = (bx: number, by: number, r: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(x + bx, y + by, r, 0, Math.PI * 2); c.fill(); };
    blob(40, 38, 32, "#3f9b4f"); blob(24, 44, 20, "#47a35a"); blob(56, 44, 20, "#47a35a"); blob(40, 24, 22, "#5cbf6c"); blob(32, 20, 10, "#7ed58b");
  }
}
function sofa(c: Ctx, x: number, y: number, w: number, color = "#f0a874") {
  shadow(c, x, y + 26, w);
  px(c, x, y, w, 26, color); px(c, x, y, w, 8, shade(color, -18)); px(c, x - 4, y + 4, 6, 22, shade(color, -28)); px(c, x + w - 2, y + 4, 6, 22, shade(color, -28));
  for (let i = 1; i < w / 24; i++) px(c, x + i * 24, y + 10, 1, 14, shade(color, -25));
}
function shade(hex: string, d: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, v + d));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("")}`;
}
function roundTable(c: Ctx, x: number, y: number, r = 26, color = "#e8b26a") {
  c.fillStyle = "rgba(0,0,0,.12)"; c.beginPath(); c.ellipse(x, y + r * 0.7, r, r * 0.35, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = shade(color, -30); c.beginPath(); c.ellipse(x, y + 4, r, r * 0.55, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2); c.fill();
}
function bigTable(c: Ctx, x: number, y: number, w: number, h: number) {
  shadow(c, x, y + h + 4, w);
  px(c, x, y, w, h, "#d8935b"); px(c, x, y + h, w, 6, "#b06e3c"); px(c, x + 4, y + 4, w - 8, 2, "#e8ad78");
  px(c, x + w / 2 - 10, y + h / 2 - 8, 20, 14, "#c9ccd6"); px(c, x + w / 2 - 8, y + h / 2 - 6, 16, 9, "#ffffff");
}
function seatChair(c: Ctx, x: number, y: number, color = "#e3925a") { px(c, x, y, 22, 20, color); px(c, x, y, 22, 6, shade(color, 18)); px(c, x + 2, y + 20, 18, 4, shade(color, -30)); }
function bookshelf(c: Ctx, x: number, y: number, w: number) {
  px(c, x, y, w, 52, "#3a3d52"); px(c, x + 2, y + 2, w - 4, 48, "#2c2f40");
  const cols = ["#e0524f", "#4f8fe0", "#f2c14e", "#5cc27a", "#b06de0", "#ef8a4a"];
  for (let r = 0; r < 3; r++) for (let i = 0; i < (w - 8) / 5; i++) px(c, x + 4 + i * 5, y + 4 + r * 16, 4, 12, cols[(i + r * 2) % cols.length]);
}
function aquarium(c: Ctx, x: number, y: number) {
  px(c, x, y, 76, 40, "#2f3347"); px(c, x + 4, y + 4, 68, 24, "#62d3e6"); px(c, x + 4, y + 22, 68, 6, "#e6c97a");
  px(c, x + 14, y + 12, 6, 3, "#ff8a3d"); px(c, x + 44, y + 16, 6, 3, "#ffd23d"); px(c, x + 30, y + 8, 2, 14, "#3da35a");
}
function counter(c: Ctx, x: number, y: number, w: number) {
  px(c, x, y, w, 30, "#d9dce6"); px(c, x, y, w, 6, "#f4f5f8"); px(c, x, y + 30, w, 4, "#9aa0b4");
  px(c, x + 10, y - 10, 18, 16, "#2f3347"); px(c, x + 13, y - 7, 12, 4, "#8a5a3c");
  px(c, x + w - 22, y + 6, 8, 8, "#a855f7"); px(c, x + w - 36, y + 6, 8, 8, "#a855f7");
}
function cooler(c: Ctx, x: number, y: number) { px(c, x + 2, y, 18, 18, "#64b5f6"); px(c, x + 4, y + 2, 6, 6, "#bbdefb"); px(c, x, y + 18, 22, 22, "#e8eaf0"); px(c, x + 6, y + 24, 4, 4, "#e53935"); px(c, x + 12, y + 24, 4, 4, "#1e88e5"); }
function fridge(c: Ctx, x: number, y: number) { px(c, x, y, 30, 54, "#3a3d52"); px(c, x, y + 22, 30, 2, "#2a2c3c"); px(c, x + 24, y + 6, 2, 10, "#9aa0b4"); px(c, x + 24, y + 30, 2, 14, "#9aa0b4"); }
function painting(c: Ctx, x: number, y: number) { px(c, x, y, 40, 28, "#2f3347"); px(c, x + 3, y + 3, 34, 22, "#fff7e8"); px(c, x + 6, y + 12, 14, 10, "#f59e0b"); c.fillStyle = "#2b2f45"; c.beginPath(); c.arc(x + 28, y + 10, 4, 0, Math.PI * 2); c.fill(); }
function pingpong(c: Ctx, x: number, y: number) {
  shadow(c, x, y + 66, 70);
  px(c, x, y, 70, 64, "#2e9e5b"); px(c, x + 2, y + 2, 66, 60, "#3cb371"); px(c, x + 34, y + 2, 2, 60, "#ffffff"); px(c, x, y + 30, 70, 4, "#e8eaf0"); px(c, x - 3, y + 31, 76, 2, "#4a4e64");
}
function beanbag(c: Ctx, x: number, y: number, color: string) { c.fillStyle = shade(color, -30); c.beginPath(); c.ellipse(x, y + 4, 13, 11, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = color; c.beginPath(); c.ellipse(x, y, 13, 11, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = shade(color, 30); c.fillRect(x - 6, y - 6, 5, 3); }
function arcade(c: Ctx, x: number, y: number) { px(c, x, y, 34, 50, "#7c3aed"); px(c, x + 4, y + 4, 26, 18, "#1e1b2e"); px(c, x + 6, y + 6, 22, 14, "#22d3ee"); px(c, x + 8, y + 28, 6, 6, "#ef4444"); px(c, x + 18, y + 30, 4, 4, "#facc15"); px(c, x + 22, y + 30, 4, 4, "#22c55e"); }
function lamp(c: Ctx, x: number, y: number) { px(c, x + 6, y + 14, 4, 16, "#4a4e64"); px(c, x, y, 16, 14, "#f5b041"); px(c, x + 2, y + 2, 12, 4, "#fbd38d"); }
function rug(c: Ctx, x: number, y: number, w: number, h: number) { px(c, x, y, w, h, "#9fb5ff"); px(c, x + 4, y + 4, w - 8, h - 8, "#7c97f2"); for (let i = 8; i < w - 8; i += 12) px(c, x + i, y + 8, 6, h - 16, "#93a9f6"); }
function receptionDesk(c: Ctx, x: number, y: number, w: number) {
  shadow(c, x, y + 30, w);
  px(c, x, y, w, 28, "#2f3347"); px(c, x, y, w, 6, "#4a4f6a"); px(c, x + 4, y + 8, w - 8, 16, "#3a3f58");
  px(c, x + w / 2 - 12, y - 8, 24, 12, "#2b2f45"); px(c, x + w / 2 - 10, y - 6, 20, 7, "#58b4ff");
  px(c, x + 10, y - 2, 8, 6, "#ffffff"); px(c, x + w - 20, y - 4, 10, 8, "#f5b041");
}

// Letreiro da empresa na parede da recepção: logo e nome em pixel-art (desenhados em baixa resolução e ampliados)
export function drawCompanySign(map: HTMLCanvasElement, logo: HTMLImageElement | null, name: string) {
  const c = map.getContext("2d")!;
  const X = 20.4 * T, Y = 0.15 * T, W = 7 * T, H = 2.45 * T;
  const s = 2; // escala do "pixel" do letreiro
  const off = document.createElement("canvas");
  off.width = W / s; off.height = H / s;
  const o = off.getContext("2d")!;
  o.imageSmoothingEnabled = true;
  const w = off.width, h = off.height;
  // moldura de madeira escura + painel claro
  o.fillStyle = "#3b2a20"; o.fillRect(0, 0, w, h);
  o.fillStyle = "#5a4030"; o.fillRect(1, 1, w - 2, 2);
  o.fillStyle = "#f7f4ee"; o.fillRect(3, 3, w - 6, h - 6);
  o.fillStyle = "#ebe5da"; o.fillRect(3, h - 6, w - 6, 3);
  // parafusos
  o.fillStyle = "#b9a27a"; [[5, 5], [w - 6, 5], [5, h - 7], [w - 6, h - 7]].forEach(([a, b]) => o.fillRect(a, b, 1, 1));
  let tx = 8;
  if (logo && logo.naturalWidth) {
    const lh = h - 14, lw = Math.min(w * 0.42, (logo.naturalWidth / logo.naturalHeight) * lh);
    o.drawImage(logo, 8, (h - lh) / 2 - 1, lw, lh);
    tx = 8 + lw + 6;
  }
  // nome da empresa (quebra em até 2 linhas)
  o.fillStyle = "#1f2433";
  let size = 11;
  o.font = `800 ${size}px Inter, ui-sans-serif, system-ui`;
  const maxW = w - tx - 7;
  const words = name.trim().split(/\s+/);
  let lines = [name.trim()];
  if (o.measureText(name).width > maxW && words.length > 1) { const mid = Math.ceil(words.length / 2); lines = [words.slice(0, mid).join(" "), words.slice(mid).join(" ")]; }
  while (size > 6 && lines.some((l) => o.measureText(l).width > maxW)) { size--; o.font = `800 ${size}px Inter, ui-sans-serif, system-ui`; }
  const lh2 = size + 2, top = h / 2 - (lines.length * lh2) / 2 + size - 2;
  lines.forEach((l, i) => o.fillText(l, tx, top + i * lh2));
  o.fillStyle = "#8a8f9e"; o.fillRect(tx, top + (lines.length - 1) * lh2 + 4, Math.min(maxW, 26), 1);
  // amplia sem suavizar → mesmo estilo pixel-art do mapa
  c.save();
  c.imageSmoothingEnabled = false;
  c.fillStyle = "rgba(0,0,0,.22)"; c.fillRect(X + 4, Y + H, W - 8, 5);
  c.drawImage(off, X, Y, W, H);
  c.restore();
}

function cabinet(c: Ctx, x: number, y: number) { px(c, x, y, 40, 40, "#c9ccd6"); px(c, x, y + 20, 40, 2, "#9aa0b4"); px(c, x + 16, y + 8, 8, 2, "#6b6f84"); px(c, x + 16, y + 28, 8, 2, "#6b6f84"); }

// ---------- planta do escritório ----------
type Rect = [number, number, number, number]; // x, y, w, h em tiles
export const AREAS = {
  diretoria: { r: [5, 1, 10, 9] as Rect, label: "Diretoria" },
  reuniao: { r: [5, 11, 10, 8] as Rect, label: "Sala de Reunião" },
  copa: { r: [5, 20, 10, 9] as Rect, label: "Copa & Biblioteca" },
  comercial: { r: [17, 6, 15, 10] as Rect, label: "Time Comercial" },
  lounge: { r: [34, 6, 11, 9] as Rect, label: "Lounge" },
  lazer: { r: [17, 18, 15, 9] as Rect, label: "Área de Descanso" },
  contabilidade: { r: [34, 17, 11, 10] as Rect, label: "Contabilidade" },
};

// Mesas (lugar onde cada membro senta) por setor
export const SEATS: Record<OfficeMember["sector"], { x: number; y: number }[]> = {
  diretoria: [{ x: 7.4, y: 7.6 }, { x: 10.0, y: 7.6 }, { x: 12.6, y: 7.6 }],
  comercial: [0, 1, 2, 3].flatMap((i) => [{ x: 19.2 + i * 3.2, y: 9.3 }, { x: 19.2 + i * 3.2, y: 14.6 }]),
  contabilidade: [0, 1].flatMap((i) => [{ x: 36.3 + i * 4.2, y: 21.0 }, { x: 36.3 + i * 4.2, y: 25.6 }]),
};

export function buildMap(): { canvas: HTMLCanvasElement; blocked: boolean[][] } {
  const cv = document.createElement("canvas");
  cv.width = MAP_W; cv.height = MAP_H;
  const c = cv.getContext("2d")!;
  c.imageSmoothingEnabled = false;
  const blocked: boolean[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  const block = (x: number, y: number, w: number, h: number) => { for (let j = Math.floor(y); j < Math.ceil(y + h); j++) for (let i = Math.floor(x); i < Math.ceil(x + w); i++) if (blocked[j]) blocked[j][i] = true; };

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) (x < 4 || y === 0 ? grass : wood)(c, x, y);
  // pisos das salas
  const fill = (r: Rect, f: (c: Ctx, x: number, y: number) => void) => { for (let y = r[1]; y < r[1] + r[3]; y++) for (let x = r[0]; x < r[0] + r[2]; x++) f(c, x, y); };
  fill(AREAS.diretoria.r, (c, x, y) => carpet(c, x, y, "#8e93d9", "#9ca1e3"));
  fill(AREAS.reuniao.r, (c, x, y) => tiles(c, x, y, "#eef0f8", "#e1e4f2"));
  fill(AREAS.copa.r, (c, x, y) => carpet(c, x, y, "#a7acb8", "#9aa0ad"));
  fill(AREAS.comercial.r, (c, x, y) => carpet(c, x, y, "#a9adb6", "#9ea2ac"));
  fill(AREAS.lounge.r, (c, x, y) => tiles(c, x, y, "#f4f6fd", "#e3e8f8"));
  fill(AREAS.lazer.r, (c, x, y) => stripes(c, x, y, "#8e93d9", "#9ca1e3"));
  fill(AREAS.contabilidade.r, (c, x, y) => carpet(c, x, y, "#a9adb6", "#9ea2ac"));

  // paredes externas e internas
  wallTop(c, 4 * T, 0, (COLS - 4) * T); windowOn(c, 6 * T, 0, 6 * T); windowOn(c, 24 * T, 0, 5 * T); windowOn(c, 38 * T, 0, 6 * T);
  block(4, 0, COLS - 4, 1);
  wallSide(c, 4 * T - 4, 0, MAP_H); block(3.9, 0, 0.3, ROWS);
  // lado esquerdo (salas fechadas) com portas
  wallTop(c, 5 * T, 10 * T, 10 * T); block(5, 10, 10, 1);
  wallTop(c, 5 * T, 19 * T, 10 * T); block(5, 19, 10, 1);
  for (const [y, h] of [[1, 3], [6, 9], [16, 9], [27, 2]]) { wallSide(c, 15 * T, y * T, h * T); block(15, y, 0.3, h); }

  // árvores no jardim
  [[-0.6, 1, false], [-0.4, 6, true], [-0.8, 11, false], [-0.4, 16, false], [-0.6, 21, true], [-0.3, 25, false]].forEach(([x, y, pine]) => tree(c, (x as number) * T, (y as number) * T, pine as boolean));

  // Diretoria: mesa de reunião executiva + mesas dos diretores
  bigTable(c, 7 * T, 2 * T, 6 * T, 2 * T); block(7, 2, 6, 2.2);
  for (let i = 0; i < 4; i++) { seatChair(c, (7.3 + i * 1.5) * T, 4.4 * T); }
  for (let i = 0; i < 3; i++) { desk(c, (6.6 + i * 2.6) * T, 6.3 * T, 52, i + 1); block(6.6 + i * 2.6, 6.2, 1.6, 1); }
  plant(c, 5.2 * T, 1.2 * T, true); plant(c, 13.6 * T, 1.2 * T); lamp(c, 14.2 * T, 5 * T);

  // Sala de reunião
  roundTable(c, 10 * T, 14.5 * T, 40, "#cfd3e6"); block(8.8, 13.6, 2.4, 1.6);
  [[7.6, 13.8], [11.8, 13.8], [9.4, 12.3], [9.4, 16.2]].forEach(([x, y]) => seatChair(c, x * T, y * T, "#e2b07a"));
  plant(c, 5.3 * T, 11.3 * T); painting(c, 12 * T, 11.2 * T);

  // Copa & biblioteca
  bookshelf(c, 5.4 * T, 20.3 * T, 4 * T); block(5.4, 20.3, 4, 1.7);
  counter(c, 10.2 * T, 20.6 * T, 4.4 * T); block(10.2, 20.4, 4.4, 1.2);
  roundTable(c, 9.8 * T, 25 * T, 24, "#d9dce6"); block(9.2, 24.6, 1.2, 0.8);
  [[8, 24.4], [11, 24.4], [9.3, 26.4]].forEach(([x, y]) => seatChair(c, x * T, y * T, "#3b82f6"));
  fridge(c, 5.5 * T, 26 * T); block(5.5, 26, 1, 1.8); cooler(c, 13.8 * T, 26.4 * T); block(13.8, 26.4, 0.8, 1.3);

  // corredor superior (aquário, arte, café)
  aquarium(c, 17.4 * T, 1.4 * T); block(17.4, 1.4, 2.4, 1.3);
  // Recepção: balcão sob o letreiro da empresa (o letreiro é desenhado depois, com a logo)
  receptionDesk(c, 21.6 * T, 3.1 * T, 4 * T); block(21.6, 3, 4, 1.1);
  plant(c, 20.3 * T, 2.6 * T, true); plant(c, 26.2 * T, 2.6 * T, true); block(20.4, 3, 0.8, 0.8); block(26.3, 3, 0.8, 0.8);
  counter(c, 29 * T, 1.6 * T, 4.6 * T); block(29, 1.4, 4.6, 1.2);
  plant(c, 35 * T, 1.4 * T, true); plant(c, 43.6 * T, 1.4 * T, true); cooler(c, 40 * T, 1.6 * T); block(40, 1.6, 0.8, 1.3);

  // Time Comercial: 2 fileiras de mesas
  for (let i = 0; i < 4; i++) {
    desk(c, (18.6 + i * 3.2) * T, 7.2 * T, 80, i); block(18.6 + i * 3.2, 7, 2.5, 1.1);
    desk(c, (18.6 + i * 3.2) * T, 12.5 * T, 80, i + 2); block(18.6 + i * 3.2, 12.3, 2.5, 1.1);
  }
  plant(c, 17.2 * T, 6.2 * T); plant(c, 30.6 * T, 6.2 * T); plant(c, 30.6 * T, 14.6 * T);

  // Lounge
  bookshelf(c, 34.4 * T, 6.3 * T, 2.4 * T); bookshelf(c, 42.3 * T, 6.3 * T, 2.4 * T); block(34.4, 6.3, 2.4, 1.7); block(42.3, 6.3, 2.4, 1.7);
  sofa(c, 37.4 * T, 8 * T, 4.4 * T); block(37.4, 8, 4.4, 0.9);
  roundTable(c, 39.6 * T, 10.8 * T, 30); block(38.8, 10.3, 1.8, 1);
  sofa(c, 37.4 * T, 13 * T, 4.4 * T); block(37.4, 13, 4.4, 0.9);
  beanbag(c, 35.5 * T, 10.6 * T, "#3b82f6"); beanbag(c, 43.6 * T, 10 * T, "#a855f7"); beanbag(c, 43.4 * T, 12.4 * T, "#3b82f6"); beanbag(c, 35.6 * T, 12.6 * T, "#ec4899");
  plant(c, 34.4 * T, 13.4 * T, true);

  // Área de descanso: ping-pong, sofás, fliperama
  pingpong(c, 18 * T, 21.6 * T); block(18, 21.6, 2.2, 2.1);
  rug(c, 23 * T, 20.6 * T, 6 * T, 4 * T);
  sofa(c, 24 * T, 19.2 * T, 3.4 * T, "#f2c08a"); block(24, 19.2, 3.4, 0.9);
  sofa(c, 24.6 * T, 24.6 * T, 3.6 * T, "#f2c08a"); block(24.6, 24.6, 3.6, 0.9);
  seatChair(c, 22.6 * T, 22 * T, "#f97316"); seatChair(c, 28.6 * T, 22 * T, "#f97316");
  lamp(c, 22.6 * T, 19.2 * T); arcade(c, 30.2 * T, 19 * T); block(30.2, 19, 1.1, 1.6);
  plant(c, 17.4 * T, 18.4 * T, true); plant(c, 30.4 * T, 24.8 * T); plant(c, 21.4 * T, 25.2 * T);

  // Contabilidade
  for (let i = 0; i < 2; i++) {
    desk(c, (35.6 + i * 4.2) * T, 19 * T, 80, i + 1); block(35.6 + i * 4.2, 18.8, 2.5, 1.1);
    desk(c, (35.6 + i * 4.2) * T, 23.6 * T, 80, i + 3); block(35.6 + i * 4.2, 23.4, 2.5, 1.1);
  }
  cabinet(c, 43.2 * T, 17.4 * T); block(43.2, 17.4, 1.3, 1.3); plant(c, 43.4 * T, 25 * T, true);

  // cadeiras vazias das mesas
  for (const list of Object.values(SEATS)) for (const s of list) chair(c, s.x * T - 12, s.y * T - 10);

  return { canvas: cv, blocked };
}

// ---------- avatares ----------
const hash = (s: string) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
const HAIR = ["#2b1b12", "#5a3a22", "#0f0f14", "#c58a3b", "#8a2f1c", "#e8d08a", "#3b3b46", "#d9693b"];
const SKIN = ["#f2c9a0", "#e0ac7e", "#c68955", "#8d5a3b", "#f7d7b8"];
const SHIRT = ["#1e88e5", "#22c55e", "#ef4444", "#a855f7", "#f59e0b", "#14b8a6", "#ec4899", "#e5e7eb", "#334155"];
const PANTS = ["#1f2a44", "#3b3f55", "#4b3621", "#2d4a7a"];
const SPRITE = [
  "....HHHHHH....",
  "...HHHHHHHH...",
  "..HHHHHHHHHH..",
  "..HSSSSSSSSH..",
  "..SSESSSSESS..",
  "..SSSSSSSSSS..",
  "...SSSMMSSS...",
  "....SSSSSS....",
  "..CCCCCCCCCC..",
  ".CCCCCCCCCCCC.",
  ".SCCCCCCCCCCS.",
  ".SCCCCCCCCCCS.",
  "..CCCCCCCCCC..",
  "..PPPPPPPPPP..",
  "..PPPP..PPPP..",
  "..PPPP..PPPP..",
  "..BBBB..BBBB..",
];

export function drawAvatar(c: Ctx, name: string, cx: number, cy: number, opts: { faded?: boolean; step?: number } = {}) {
  const h = hash(name);
  const pal: Record<string, string> = { H: HAIR[h % HAIR.length], S: SKIN[(h >>> 3) % SKIN.length], C: SHIRT[(h >>> 6) % SHIRT.length], P: PANTS[(h >>> 9) % PANTS.length], E: "#1b1b1b", M: "#b4534a", B: "#222" };
  const w = SPRITE[0].length * P, hgt = SPRITE.length * P;
  const x0 = Math.round(cx - w / 2), y0 = Math.round(cy - hgt);
  c.save();
  if (opts.faded) c.globalAlpha = 0.45;
  c.fillStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.ellipse(cx, cy, 15, 5, 0, 0, Math.PI * 2); c.fill();
  const bob = opts.step ? Math.round(Math.sin(opts.step) * 1) : 0;
  SPRITE.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === ".") return;
    let dy = y < 13 ? bob : 0;
    if (opts.step && y >= 13) dy = (x < 7 ? 1 : -1) * Math.round(Math.sin(opts.step) * 2);
    c.fillStyle = opts.faded && ch !== "E" ? grey(pal[ch]) : pal[ch];
    c.fillRect(x0 + x * P, y0 + y * P + dy, P, P);
  }));
  c.restore();
}
const grey = (hex: string) => { const n = parseInt(hex.slice(1), 16); const g = Math.round(((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11); return `rgb(${g},${g},${g})`; };

export function drawTag(c: Ctx, cx: number, top: number, text: string, dot?: string, icon?: string) {
  c.font = "600 12px Inter, ui-sans-serif, system-ui";
  const label = `${icon ? icon + " " : ""}${text}`;
  const tw = c.measureText(label).width + (dot ? 18 : 0) + 18;
  const x = cx - tw / 2, y = top - 26;
  c.fillStyle = "rgba(24,26,38,.92)";
  c.beginPath(); (c as any).roundRect ? (c as any).roundRect(x, y, tw, 22, 8) : c.rect(x, y, tw, 22); c.fill();
  c.beginPath(); c.moveTo(cx - 5, y + 22); c.lineTo(cx + 5, y + 22); c.lineTo(cx, y + 27); c.fill();
  let tx = x + 9;
  if (dot) { c.fillStyle = dot; c.beginPath(); c.arc(tx + 4, y + 11, 4.5, 0, Math.PI * 2); c.fill(); tx += 14; }
  c.fillStyle = "#fff"; c.fillText(label, tx, y + 15);
}
export function drawBubble(c: Ctx, x: number, y: number) {
  c.fillStyle = "#fff"; c.strokeStyle = "#1b1b1b"; c.lineWidth = 2;
  c.beginPath(); c.ellipse(x, y, 14, 11, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = "#1b1b1b"; [-6, 0, 6].forEach((d) => { c.beginPath(); c.arc(x + d, y, 2, 0, Math.PI * 2); c.fill(); });
}
export function drawAreaLabel(c: Ctx, text: string, cx: number, cy: number) {
  c.font = "500 16px Inter, ui-sans-serif, system-ui";
  const w = c.measureText(text).width + 28;
  c.fillStyle = "rgba(255,255,255,.72)";
  c.beginPath(); (c as any).roundRect ? (c as any).roundRect(cx - w / 2, cy - 14, w, 28, 14) : c.rect(cx - w / 2, cy - 14, w, 28); c.fill();
  c.fillStyle = "#8a8f9e"; c.fillText(text, cx - w / 2 + 14, cy + 6);
}

export const TILE = T;
export const GRID = { COLS, ROWS };
