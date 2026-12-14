"use client";
// Escritório Virtual top-down em pixel-art (arte própria, desenhada em código): salas, móveis, árvores e avatares que andam.
// Setas/WASD ou clique para andar. Cada membro aparece na sua mesa; quem anda pelo mapa aparece onde está.

/* eslint-disable @typescript-eslint/no-explicit-any */
export type OfficeMember = { id: string; name: string; sector: "diretoria" | "comercial" | "contabilidade"; role: string; status: "online" | "atendimento" | "offline"; x?: number | null; y?: number | null; talking?: boolean; ai?: boolean; home?: string; photo?: string; face?: string };

const T = 32; // tamanho do tile
const P = 3; // tamanho do "pixel" dos personagens
const COLS = 64;
const ROWS = 30;
export const MAP_W = COLS * T;
export const MAP_H = ROWS * T;

type Ctx = CanvasRenderingContext2D;
const px = (c: Ctx, x: number, y: number, w: number, h: number, color: string) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };
const rnd = (i: number) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };

// ---------- modelos de escritório (mesmo estilo, visual diferente) ----------
export type OfficeTheme = {
  id: string; name: string; desc: string;
  floor: [string, string, string]; // corredor: base, juntas, brilho
  wall: [string, string, string, string]; // topo, brilho, frente, sombra
  grass: [string, string]; sky: [string, string];
  rooms: Record<string, (c: Ctx, x: number, y: number) => void>;
  palms?: boolean; brick?: boolean;
};
const carpetC = (a: string, b: string) => (c: Ctx, x: number, y: number) => carpet(c, x, y, a, b);
const tilesC = (a: string, b: string) => (c: Ctx, x: number, y: number) => tiles(c, x, y, a, b);
const stripesC = (a: string, b: string) => (c: Ctx, x: number, y: number) => stripes(c, x, y, a, b);
export const OFFICE_THEMES: OfficeTheme[] = [
  { id: "moderno", name: "Moderno", desc: "Claro, colorido e com jardim", floor: ["#f2e2cc", "#e4cfb2", "#f7ebd9"], wall: ["#a7abd0", "#c3c6e6", "#62668f", "#474b70"], grass: ["#cfe8cf", "#b9dcb9"], sky: ["#bfe3f5", "#e7f4ec"],
    rooms: { diretoria: carpetC("#8e93d9", "#9ca1e3"), reuniao: tilesC("#eef0f8", "#e1e4f2"), copa: carpetC("#a7acb8", "#9aa0ad"), comercial: carpetC("#a9adb6", "#9ea2ac"), lounge: tilesC("#f4f6fd", "#e3e8f8"), lazer: stripesC("#8e93d9", "#9ca1e3"), contabilidade: carpetC("#a9adb6", "#9ea2ac"), jogos: carpetC("#3f3a6b", "#4a447c"), ceo: carpetC("#7a5c45", "#86664d") } },
  { id: "tech", name: "Tech Dark", desc: "Escuro, com tons neon de empresa de tecnologia", floor: ["#2a2f3d", "#232733", "#343a4b"], wall: ["#1f2433", "#2e3549", "#151926", "#0b0e16"], grass: ["#1f3b2e", "#25463a"], sky: ["#0b1020", "#1b2440"],
    rooms: { diretoria: carpetC("#1e293b", "#23314a"), reuniao: tilesC("#334155", "#3b4a63"), copa: carpetC("#27303f", "#2d3747"), comercial: carpetC("#1f2a37", "#243142"), lounge: tilesC("#312e81", "#3730a3"), lazer: stripesC("#0f766e", "#0d9488"), contabilidade: carpetC("#1f2a37", "#243142"), jogos: carpetC("#4c1d95", "#5b21b6"), ceo: carpetC("#111827", "#1f2937") } },
  { id: "classico", name: "Corporativo Clássico", desc: "Mármore, madeira escura e tons sóbrios", floor: ["#ece8e1", "#dcd6cc", "#f6f3ee"], wall: ["#d6c7b0", "#e8dcc9", "#7a5c45", "#5a412f"], grass: ["#c8e0bf", "#b3d1a8"], sky: ["#dbe8f2", "#f2efe6"],
    rooms: { diretoria: carpetC("#7f1d1d", "#8b2424"), reuniao: tilesC("#f5f0e6", "#e7dfd0"), copa: tilesC("#e9e4da", "#dcd4c6"), comercial: carpetC("#475569", "#4f5d73"), lounge: carpetC("#9a7b5f", "#a58669"), lazer: carpetC("#14532d", "#166534"), contabilidade: carpetC("#475569", "#4f5d73"), jogos: carpetC("#14532d", "#166534"), ceo: carpetC("#5b3a29", "#674330") } },
  { id: "praia", name: "Coworking Praia", desc: "Madeira clara, plantas e coqueiros", floor: ["#f6e7c8", "#e9d6ae", "#fbf1dc"], wall: ["#f1f5f9", "#ffffff", "#94a3b8", "#64748b"], grass: ["#f3e3b5", "#e8d39a"], sky: ["#a5e4f7", "#fff4d6"], palms: true,
    rooms: { diretoria: tilesC("#e0f2fe", "#cdeafc"), reuniao: tilesC("#ecfeff", "#d5f8fb"), copa: tilesC("#fef3c7", "#fde8a5"), comercial: carpetC("#cbd5e1", "#c2ccd8"), lounge: stripesC("#99f6e4", "#a7f3d0"), lazer: stripesC("#fde68a", "#fcd34d"), contabilidade: carpetC("#cbd5e1", "#c2ccd8"), jogos: carpetC("#0e7490", "#0f8199"), ceo: tilesC("#e0f2fe", "#cdeafc") } },
  { id: "industrial", name: "Loft Industrial", desc: "Concreto, tijolinho e metal", floor: ["#a8a29e", "#9c958f", "#b8b2ad"], wall: ["#9a3412", "#b4532a", "#7c2d12", "#5a200d"], grass: ["#a3b899", "#94ab8a"], sky: ["#cfd8dc", "#eceff1"], brick: true,
    rooms: { diretoria: carpetC("#44403c", "#4d4843"), reuniao: tilesC("#d6d3d1", "#c9c5c2"), copa: tilesC("#e7e5e4", "#d6d3d1"), comercial: carpetC("#57534e", "#605b56"), lounge: carpetC("#78716c", "#837c76"), lazer: stripesC("#365314", "#3f6212"), contabilidade: carpetC("#57534e", "#605b56"), jogos: carpetC("#1c1917", "#292524"), ceo: carpetC("#292524", "#36302d") } },
];
let TH: OfficeTheme = OFFICE_THEMES[0];
export const themeById = (id?: string | null) => OFFICE_THEMES.find((t) => t.id === id) ?? OFFICE_THEMES[0];

// ---------- pisos ----------
function wood(c: Ctx, tx: number, ty: number) {
  const x = tx * T, y = ty * T;
  px(c, x, y, T, T, TH.floor[0]);
  for (let r = 0; r < 4; r++) {
    px(c, x, y + r * 8 + 7, T, 1, TH.floor[1]);
    const off = (r + ty * 4) % 2 ? 0 : 8;
    for (let k = off; k < T; k += 16) px(c, x + k, y + r * 8, 1, 7, TH.floor[1]);
    if ((tx + r + ty) % 5 === 0) px(c, x + 3, y + r * 8 + 2, 6, 2, TH.floor[2]);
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
  px(c, x, y, T, T, TH.grass[0]);
  for (let i = 0; i < 6; i++) { const r = rnd(tx * 97 + ty * 31 + i); px(c, x + Math.floor(r * 28), y + Math.floor(rnd(r * 99) * 28), 2, 2, TH.grass[1]); }
}

// ---------- paredes ----------
function wallTop(c: Ctx, x: number, y: number, w: number) {
  px(c, x, y, w, 12, TH.wall[0]); px(c, x, y, w, 3, TH.wall[1]); px(c, x, y + 12, w, 20, TH.wall[2]); px(c, x, y + 30, w, 2, TH.wall[3]);
  if (TH.brick) for (let j = 0; j < 3; j++) for (let i = (j % 2) * 8; i < w; i += 16) px(c, x + i, y + 13 + j * 6, 1, 5, TH.wall[3]);
}
function windowOn(c: Ctx, x: number, y: number, w: number) {
  px(c, x, y + 6, w, 22, "#3a3f63");
  for (let i = 0; i < w / 18; i++) { px(c, x + 3 + i * 18, y + 9, 14, 16, "#8fe3ef"); px(c, x + 4 + i * 18, y + 10, 5, 3, "#d6f8fc"); }
}
function wallSide(c: Ctx, x: number, y: number, h: number) { px(c, x - 2, y, 10, h, TH.wall[0]); px(c, x - 2, y, 2, h, TH.wall[1]); px(c, x + 8, y, 3, h, TH.wall[2]); }
function palm(c: Ctx, x: number, y: number) {
  c.fillStyle = "rgba(0,0,0,.12)"; c.beginPath(); c.ellipse(x + 40, y + 92, 26, 6, 0, 0, Math.PI * 2); c.fill();
  for (let i = 0; i < 9; i++) px(c, x + 36 + Math.round(Math.sin(i / 3) * 3), y + 20 + i * 8, 9, 8, i % 2 ? "#a16207" : "#b8792a");
  const leaf = (dx: number, dy: number, w: number, h: number) => { c.fillStyle = "#15803d"; c.beginPath(); c.ellipse(x + 40 + dx, y + 18 + dy, w, h, dx / 40, 0, Math.PI * 2); c.fill(); };
  leaf(-20, 2, 22, 6); leaf(20, 2, 22, 6); leaf(-12, -8, 18, 5); leaf(12, -8, 18, 5); leaf(0, -12, 6, 14);
  c.fillStyle = "#713f12"; c.beginPath(); c.arc(x + 38, y + 22, 3, 0, Math.PI * 2); c.arc(x + 44, y + 23, 3, 0, Math.PI * 2); c.fill();
}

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


// ---------- sala de jogos, sala do CEO e jardim ----------
function poolTable(c: Ctx, x: number, y: number) {
  c.fillStyle = "rgba(0,0,0,.18)"; c.fillRect(x + 6, y + 70, 124, 8);
  px(c, x, y, 136, 72, "#5b3a1e"); px(c, x + 2, y + 2, 132, 4, "#7a4f2a");
  px(c, x + 8, y + 8, 120, 56, "#1f8f4e"); px(c, x + 8, y + 8, 120, 3, "#27a85d");
  for (const [hx, hy] of [[8, 8], [64, 6], [120, 8], [8, 58], [64, 60], [120, 58]]) { c.fillStyle = "#111"; c.beginPath(); c.arc(x + hx + 3, y + hy + 3, 4, 0, Math.PI * 2); c.fill(); }
  const balls = ["#facc15", "#ef4444", "#3b82f6", "#a855f7", "#f97316", "#111827", "#22c55e"];
  balls.forEach((b, i) => { c.fillStyle = b; c.beginPath(); c.arc(x + 86 + (i % 3) * 7, y + 28 + Math.floor(i / 3) * 7 + (i % 3) * 3, 3.2, 0, Math.PI * 2); c.fill(); });
  c.fillStyle = "#fff"; c.beginPath(); c.arc(x + 40, y + 36, 3.4, 0, Math.PI * 2); c.fill();
  px(c, x + 12, y + 44, 40, 2, "#d9b38c"); px(c, x + 12, y + 44, 8, 2, "#f5f5f5");
  for (const lx of [x + 4, x + 124]) { px(c, lx, y + 72, 8, 6, "#3f2814"); }
}
function tvGame(c: Ctx, x: number, y: number) {
  px(c, x, y + 30, 96, 18, "#3a2a1f"); px(c, x, y + 30, 96, 3, "#5a4030");
  px(c, x + 4, y - 14, 88, 46, "#111827"); px(c, x + 7, y - 11, 82, 38, "#1d4ed8");
  px(c, x + 10, y - 8, 76, 18, "#60a5fa"); px(c, x + 14, y + 12, 12, 8, "#22c55e"); px(c, x + 60, y + 8, 14, 12, "#ef4444"); px(c, x + 36, y + 16, 24, 4, "#fde047");
  px(c, x + 10, y + 36, 20, 8, "#e5e7eb"); px(c, x + 66, y + 36, 14, 9, "#111827"); px(c, x + 68, y + 38, 3, 3, "#22d3ee");
}
function gamerChair(c: Ctx, x: number, y: number, color: string) { px(c, x + 4, y, 16, 12, shade(color, -15)); px(c, x + 6, y + 2, 12, 3, "#111"); px(c, x + 2, y + 12, 20, 12, color); px(c, x, y + 14, 3, 8, "#111"); px(c, x + 21, y + 14, 3, 8, "#111"); px(c, x + 10, y + 24, 4, 4, "#222"); }
function vending(c: Ctx, x: number, y: number) {
  px(c, x, y, 40, 60, "#dc2626"); px(c, x + 4, y + 4, 24, 44, "#1f2937");
  for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) px(c, x + 6 + k * 7, y + 6 + r * 10, 5, 7, ["#60a5fa", "#fbbf24", "#34d399", "#f472b6"][(r + k) % 4]);
  px(c, x + 30, y + 10, 6, 12, "#111827"); px(c, x + 31, y + 12, 4, 2, "#22c55e"); px(c, x + 6, y + 50, 20, 6, "#111827");
}
function dartboard(c: Ctx, x: number, y: number) { for (const [r, col] of [[12, "#111"], [9, "#ef4444"], [6, "#f5f5dc"], [3, "#16a34a"], [1.5, "#ef4444"]] as [number, string][]) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); } }
function ceoDesk(c: Ctx, x: number, y: number) {
  c.fillStyle = "rgba(0,0,0,.18)"; c.fillRect(x + 4, y + 44, 150, 8);
  px(c, x, y, 156, 40, "#5c3a21"); px(c, x, y, 156, 5, "#7b5232"); px(c, x, y + 40, 156, 6, "#40281a");
  px(c, x + 116, y + 40, 40, 34, "#5c3a21"); px(c, x + 116, y + 74, 40, 5, "#40281a"); // retorno em L
  // monitor grande (all-in-one) + segundo monitor
  px(c, x + 50, y - 26, 54, 32, "#d1d5db"); px(c, x + 53, y - 23, 48, 24, "#0ea5e9"); px(c, x + 56, y - 20, 18, 3, "#e0f2fe"); px(c, x + 56, y - 14, 30, 2, "#bae6fd"); px(c, x + 56, y - 10, 24, 2, "#bae6fd"); px(c, x + 74, y + 6, 6, 6, "#9ca3af");
  px(c, x + 108, y - 18, 34, 22, "#1f2937"); px(c, x + 110, y - 16, 30, 17, "#22c55e"); px(c, x + 112, y - 6, 4, 6, "#bbf7d0"); px(c, x + 118, y - 10, 4, 10, "#bbf7d0"); px(c, x + 124, y - 13, 4, 13, "#bbf7d0");
  px(c, x + 58, y + 14, 36, 8, "#e5e7eb"); px(c, x + 98, y + 15, 8, 6, "#e5e7eb");
  px(c, x + 12, y + 8, 26, 18, "#9ca3af"); px(c, x + 14, y + 10, 22, 13, "#334155"); // notebook
  px(c, x + 128, y + 50, 14, 10, "#fef3c7"); px(c, x + 130, y + 46, 10, 5, "#92400e"); // café
  px(c, x + 8, y - 10, 10, 12, "#a16207"); px(c, x + 5, y - 20, 16, 12, "#16a34a"); // planta na mesa
}
function leatherChair(c: Ctx, x: number, y: number) { px(c, x + 2, y, 28, 18, "#1c1917"); px(c, x + 4, y + 2, 24, 4, "#44403c"); px(c, x, y + 18, 32, 16, "#292524"); px(c, x - 3, y + 20, 5, 12, "#1c1917"); px(c, x + 30, y + 20, 5, 12, "#1c1917"); px(c, x + 13, y + 34, 6, 6, "#57534e"); }
function safeBox(c: Ctx, x: number, y: number) { px(c, x, y, 30, 32, "#4b5563"); px(c, x + 3, y + 3, 24, 26, "#6b7280"); c.fillStyle = "#d1d5db"; c.beginPath(); c.arc(x + 15, y + 16, 5, 0, Math.PI * 2); c.fill(); }
function award(c: Ctx, x: number, y: number) { px(c, x, y, 44, 30, "#1f2937"); px(c, x + 3, y + 3, 38, 24, "#fbbf24"); px(c, x + 10, y + 8, 24, 3, "#92400e"); px(c, x + 14, y + 14, 16, 8, "#fde68a"); }
function flowerBed(c: Ctx, x: number, y: number, w: number) {
  px(c, x, y, w, 22, "#8b5a2b"); px(c, x + 2, y + 2, w - 4, 16, "#4d7c0f");
  const cols = ["#f43f5e", "#facc15", "#a855f7", "#fb923c", "#f472b6", "#ffffff"];
  for (let i = 0; i < w / 7; i++) { px(c, x + 4 + i * 7, y + 4 + (i % 2) * 6, 4, 4, cols[i % cols.length]); px(c, x + 5 + i * 7, y + 9 + (i % 2) * 4, 2, 3, "#166534"); }
}
function fountain(c: Ctx, x: number, y: number) {
  c.fillStyle = "rgba(0,0,0,.15)"; c.beginPath(); c.ellipse(x, y + 28, 46, 12, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#cbd5e1"; c.beginPath(); c.ellipse(x, y + 18, 44, 20, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#38bdf8"; c.beginPath(); c.ellipse(x, y + 16, 36, 15, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#bae6fd"; c.beginPath(); c.ellipse(x - 10, y + 12, 10, 4, 0, 0, Math.PI * 2); c.fill();
  px(c, x - 5, y - 18, 10, 32, "#94a3b8"); c.fillStyle = "#e2e8f0"; c.beginPath(); c.ellipse(x, y - 18, 16, 6, 0, 0, Math.PI * 2); c.fill();
  px(c, x - 1, y - 34, 2, 16, "#7dd3fc"); px(c, x - 8, y - 26, 2, 8, "#7dd3fc"); px(c, x + 6, y - 26, 2, 8, "#7dd3fc");
}
function bench(c: Ctx, x: number, y: number) { px(c, x, y, 64, 8, "#a16207"); px(c, x, y + 10, 64, 6, "#854d0e"); px(c, x + 4, y + 16, 4, 8, "#374151"); px(c, x + 56, y + 16, 4, 8, "#374151"); }
function bush(c: Ctx, x: number, y: number) { c.fillStyle = "#15803d"; c.beginPath(); c.arc(x, y, 14, 0, Math.PI * 2); c.fill(); c.fillStyle = "#22c55e"; c.beginPath(); c.arc(x - 5, y - 5, 8, 0, Math.PI * 2); c.fill(); px(c, x + 2, y - 4, 3, 3, "#f472b6"); px(c, x - 6, y + 3, 3, 3, "#facc15"); }
function streetLamp(c: Ctx, x: number, y: number) { px(c, x, y, 4, 50, "#1f2937"); px(c, x - 6, y - 8, 16, 10, "#111827"); px(c, x - 4, y - 6, 12, 6, "#fde68a"); }
function path(c: Ctx, x: number, y: number, w: number, h: number) { px(c, x, y, w, h, "#e7dcc8"); for (let i = 0; i < w; i += 16) for (let j = 0; j < h; j += 16) px(c, x + i + ((j / 16) % 2) * 8, y + j, 14, 14, "#efe6d6"); }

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
  jogos: { r: [47, 1, 11, 13] as Rect, label: "Sala de Jogos" },
  ceo: { r: [47, 16, 11, 12] as Rect, label: "Sala do CEO" },
  jardim: { r: [58, 1, 6, 28] as Rect, label: "Jardim" },
};

// Mesas (lugar onde cada membro senta) por setor
export const SEATS: Record<OfficeMember["sector"], { x: number; y: number }[]> = {
  diretoria: [{ x: 7.4, y: 7.6 }, { x: 10.0, y: 7.6 }, { x: 12.6, y: 7.6 }],
  comercial: [0, 1, 2, 3].flatMap((i) => [{ x: 19.2 + i * 3.2, y: 9.3 }, { x: 19.2 + i * 3.2, y: 14.6 }]),
  contabilidade: [0, 1].flatMap((i) => [{ x: 36.3 + i * 4.2, y: 21.0 }, { x: 36.3 + i * 4.2, y: 25.6 }]),
};

// ---------- montagem do mapa (planta + objetos em 3D isométrico) ----------
export type IsoBox = { x: number; y: number; w: number; d: number; z: number }; // tiles, altura em px
export type IsoBill = { cv: HTMLCanvasElement; ax: number; ay: number }; // sprite em pé, base em px do mapa
export type Built = { canvas: HTMLCanvasElement; blocked: boolean[][]; boxes: IsoBox[]; bills: IsoBill[]; windows: [number, number][] };

export function buildMap(themeId?: string | null): Built {
  TH = themeById(themeId);
  const cv = document.createElement("canvas");
  cv.width = MAP_W; cv.height = MAP_H;
  const c = cv.getContext("2d")!;
  c.imageSmoothingEnabled = false;
  const blocked: boolean[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  const boxes: IsoBox[] = [], bills: IsoBill[] = [], windows: [number, number][] = [];
  const block = (x: number, y: number, w: number, h: number) => { for (let j = Math.floor(y); j < Math.ceil(y + h); j++) for (let i = Math.floor(x); i < Math.ceil(x + w); i++) if (blocked[j]) blocked[j][i] = true; };
  const B = (x: number, y: number, w: number, h: number, z = 16) => { block(x, y, w, h); boxes.push({ x, y, w, d: h, z }); }; // móvel em 3D
  // objeto em pé (planta, árvore, estante, máquina…): desenhado numa folha própria e colocado de pé no mapa
  const bill = (fn: (c: Ctx, x: number, y: number) => void, x: number, y: number, w: number, h: number, ox = 0, oy = 0, coll?: [number, number, number, number]) => {
    const o = document.createElement("canvas"); o.width = Math.ceil(w); o.height = Math.ceil(h);
    const oc = o.getContext("2d")!; oc.imageSmoothingEnabled = false; fn(oc, ox, oy);
    bills.push({ cv: o, ax: x - ox + w / 2, ay: y - oy + h });
    if (coll) block(...coll);
  };

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) (x < 4 || x >= 58 || y === 0 ? grass : wood)(c, x, y);
  const fill = (r: Rect, f: (c: Ctx, x: number, y: number) => void) => { for (let y = r[1]; y < r[1] + r[3]; y++) for (let x = r[0]; x < r[0] + r[2]; x++) f(c, x, y); };
  for (const k of Object.keys(TH.rooms)) fill(AREAS[k as keyof typeof AREAS].r, TH.rooms[k]);
  path(c, 59.6 * T, 0, 1.6 * T, MAP_H);

  // paredes (em 3D, baixas para ver dentro das salas)
  const W = 40;
  wallTop(c, 4 * T, 0, 54 * T); B(4, 0, 54, 0.6, W);
  windows.push([6, 12], [29.5, 36], [38, 44], [49, 56]);
  wallSide(c, 4 * T - 4, 0, MAP_H); B(3.8, 0, 0.3, ROWS, W);
  wallTop(c, 5 * T, 10 * T, 10 * T); B(5, 10, 10, 0.4, W);
  wallTop(c, 5 * T, 19 * T, 10 * T); B(5, 19, 10, 0.4, W);
  for (const [y, h] of [[1, 3], [6, 9], [16, 9], [27, 2]]) { wallSide(c, 15 * T, y * T, h * T); B(15, y, 0.3, h, W); }
  for (const [y, h] of [[1, 4], [8, 9], [20, 9]]) { wallSide(c, 46.6 * T, y * T, h * T); B(46.6, y, 0.3, h, W); }
  wallTop(c, 47 * T, 14.4 * T, 11 * T); B(47, 14.4, 11, 0.4, W);
  for (const [y, h] of [[1, 10], [14, 4], [21, 9]]) { wallSide(c, 58 * T, y * T, h * T); B(58, y, 0.3, h, W); }

  // jardim esquerdo
  [[-0.6, 1, false], [-0.4, 6, true], [-0.8, 11, false], [-0.4, 16, false], [-0.6, 21, true], [-0.3, 25, false]].forEach(([x, y, pine]) => bill((c, a, b) => (TH.palms ? palm(c, a, b) : tree(c, a, b, pine as boolean)), (x as number) * T, (y as number) * T, 80, 96));

  // Diretoria
  bigTable(c, 7 * T, 2 * T, 6 * T, 2 * T); B(7, 2, 6, 2.2, 18);
  for (let i = 0; i < 4; i++) seatChair(c, (7.3 + i * 1.5) * T, 4.4 * T);
  for (let i = 0; i < 3; i++) { desk(c, (6.6 + i * 2.6) * T, 6.3 * T, 52, i + 1); B(6.6 + i * 2.6, 6.2, 1.6, 1, 16); }
  bill((c, a, b) => plant(c, a, b, true), 5.2 * T, 1.2 * T, 33, 42); bill((c, a, b) => plant(c, a, b), 13.6 * T, 1.2 * T, 22, 28); bill(lamp, 14.2 * T, 5 * T, 16, 30);

  // Sala de reunião
  roundTable(c, 10 * T, 14.5 * T, 40, "#cfd3e6"); B(8.8, 13.6, 2.4, 1.6, 16);
  [[7.6, 13.8], [11.8, 13.8], [9.4, 12.3], [9.4, 16.2]].forEach(([x, y]) => seatChair(c, x * T, y * T, "#e2b07a"));
  bill((c, a, b) => plant(c, a, b), 5.3 * T, 11.3 * T, 22, 28);

  // Copa & biblioteca
  bill((c, a, b) => bookshelf(c, a, b, 4 * T), 5.4 * T, 20.3 * T, 4 * T, 52, 0, 0, [5.4, 20.3, 4, 1.7]);
  counter(c, 10.2 * T, 20.6 * T, 4.4 * T); B(10.2, 20.4, 4.4, 1.2, 20);
  roundTable(c, 9.8 * T, 25 * T, 24, "#d9dce6"); B(9.2, 24.6, 1.2, 0.8, 14);
  [[8, 24.4], [11, 24.4], [9.3, 26.4]].forEach(([x, y]) => seatChair(c, x * T, y * T, "#3b82f6"));
  bill(fridge, 5.5 * T, 26 * T, 30, 54, 0, 0, [5.5, 26, 1, 1.8]); bill(cooler, 13.8 * T, 26.4 * T, 22, 40, 0, 0, [13.8, 26.4, 0.8, 1.3]);

  // corredor superior e recepção
  aquarium(c, 17.4 * T, 1.4 * T); B(17.4, 1.4, 2.4, 1.3, 22);
  receptionDesk(c, 21.6 * T, 3.1 * T, 4 * T); B(21.6, 3, 4, 1.1, 20);
  bill((c, a, b) => plant(c, a, b, true), 20.3 * T, 2.6 * T, 33, 42, 0, 0, [20.4, 3, 0.8, 0.8]); bill((c, a, b) => plant(c, a, b, true), 26.2 * T, 2.6 * T, 33, 42, 0, 0, [26.3, 3, 0.8, 0.8]);
  counter(c, 29 * T, 1.6 * T, 4.6 * T); B(29, 1.4, 4.6, 1.2, 20);
  bill((c, a, b) => plant(c, a, b, true), 35 * T, 1.4 * T, 33, 42); bill((c, a, b) => plant(c, a, b, true), 43.6 * T, 1.4 * T, 33, 42); bill(cooler, 40 * T, 1.6 * T, 22, 40, 0, 0, [40, 1.6, 0.8, 1.3]);

  // Time Comercial
  for (let i = 0; i < 4; i++) {
    desk(c, (18.6 + i * 3.2) * T, 7.2 * T, 80, i); B(18.6 + i * 3.2, 7, 2.5, 1.1, 16);
    desk(c, (18.6 + i * 3.2) * T, 12.5 * T, 80, i + 2); B(18.6 + i * 3.2, 12.3, 2.5, 1.1, 16);
  }
  bill((c, a, b) => plant(c, a, b), 17.2 * T, 6.2 * T, 22, 28); bill((c, a, b) => plant(c, a, b), 30.6 * T, 6.2 * T, 22, 28); bill((c, a, b) => plant(c, a, b), 30.6 * T, 14.6 * T, 22, 28);

  // Lounge
  bill((c, a, b) => bookshelf(c, a, b, 2.4 * T), 34.4 * T, 6.3 * T, 2.4 * T, 52, 0, 0, [34.4, 6.3, 2.4, 1.7]); bill((c, a, b) => bookshelf(c, a, b, 2.4 * T), 42.3 * T, 6.3 * T, 2.4 * T, 52, 0, 0, [42.3, 6.3, 2.4, 1.7]);
  sofa(c, 37.4 * T, 8 * T, 4.4 * T); B(37.4, 8, 4.4, 0.9, 14);
  roundTable(c, 39.6 * T, 10.8 * T, 30); B(38.8, 10.3, 1.8, 1, 12);
  sofa(c, 37.4 * T, 13 * T, 4.4 * T); B(37.4, 13, 4.4, 0.9, 14);
  beanbag(c, 35.5 * T, 10.6 * T, "#3b82f6"); beanbag(c, 43.6 * T, 10 * T, "#a855f7"); beanbag(c, 43.4 * T, 12.4 * T, "#3b82f6"); beanbag(c, 35.6 * T, 12.6 * T, "#ec4899");
  bill((c, a, b) => plant(c, a, b, true), 34.4 * T, 13.4 * T, 33, 42);

  // Área de descanso
  pingpong(c, 18 * T, 21.6 * T); B(18, 21.6, 2.2, 2.1, 16);
  rug(c, 23 * T, 20.6 * T, 6 * T, 4 * T);
  sofa(c, 24 * T, 19.2 * T, 3.4 * T, "#f2c08a"); B(24, 19.2, 3.4, 0.9, 14);
  sofa(c, 24.6 * T, 24.6 * T, 3.6 * T, "#f2c08a"); B(24.6, 24.6, 3.6, 0.9, 14);
  seatChair(c, 22.6 * T, 22 * T, "#f97316"); seatChair(c, 28.6 * T, 22 * T, "#f97316");
  bill(lamp, 22.6 * T, 19.2 * T, 16, 30); bill(arcade, 30.2 * T, 19 * T, 34, 50, 0, 0, [30.2, 19, 1.1, 1.6]);
  bill((c, a, b) => plant(c, a, b, true), 17.4 * T, 18.4 * T, 33, 42); bill((c, a, b) => plant(c, a, b), 30.4 * T, 24.8 * T, 22, 28); bill((c, a, b) => plant(c, a, b), 21.4 * T, 25.2 * T, 22, 28);

  // Contabilidade
  for (let i = 0; i < 2; i++) {
    desk(c, (35.6 + i * 4.2) * T, 19 * T, 80, i + 1); B(35.6 + i * 4.2, 18.8, 2.5, 1.1, 16);
    desk(c, (35.6 + i * 4.2) * T, 23.6 * T, 80, i + 3); B(35.6 + i * 4.2, 23.4, 2.5, 1.1, 16);
  }
  bill(cabinet, 43.2 * T, 17.4 * T, 40, 40, 0, 0, [43.2, 17.4, 1.3, 1.3]); bill((c, a, b) => plant(c, a, b, true), 43.4 * T, 25 * T, 33, 42);

  // Sala de Jogos
  poolTable(c, 48.5 * T, 2.4 * T); B(48.5, 2.4, 4.3, 2.4, 22);
  for (const ax of [54.2, 55.6, 57]) bill(arcade, ax * T - (ax === 57 ? 6 : 0), 1.4 * T, 34, 50);
  block(54.2, 1.4, 3.6, 1.6);
  tvGame(c, 48.2 * T, 9.6 * T); B(48.2, 9.6, 3, 0.8, 30);
  rug(c, 48 * T, 11.2 * T, 4 * T, 2.4 * T);
  bill((c, a, b) => gamerChair(c, a, b, "#ef4444"), 48.6 * T, 11.6 * T, 24, 28); bill((c, a, b) => gamerChair(c, a, b, "#3b82f6"), 50.4 * T, 11.6 * T, 24, 28);
  beanbag(c, 53.6 * T, 12.3 * T, "#f97316"); beanbag(c, 55.2 * T, 12.6 * T, "#22c55e");
  bill(vending, 56 * T, 7.6 * T, 40, 60, 0, 0, [56, 7.6, 1.3, 1.9]); bill(cooler, 54.4 * T, 8.2 * T, 22, 40, 0, 0, [54.4, 8.2, 0.8, 1.3]);
  bill((c, a, b) => plant(c, a, b, true), 47.2 * T, 6.4 * T, 33, 42);

  // Sala do CEO
  ceoDesk(c, 49 * T, 19.4 * T); B(49, 19.2, 4.9, 1.5, 20); B(52.6, 20.6, 1.3, 1.1, 20);
  bill(leatherChair, 51 * T, 21.2 * T, 36, 42, 3, 0); seatChair(c, 50 * T, 17.6 * T, "#a16207"); seatChair(c, 52 * T, 17.6 * T, "#a16207");
  bill((c, a, b) => bookshelf(c, a, b, 2.2 * T), 55.6 * T, 17.2 * T, 2.2 * T, 52, 0, 0, [55.6, 17.2, 2.2, 1.7]);
  sofa(c, 48.2 * T, 25.4 * T, 4 * T, "#44403c"); B(48.2, 25.4, 4, 0.9, 14); roundTable(c, 50.2 * T, 24.2 * T, 18, "#d6b48a");
  bill(safeBox, 56.6 * T, 22.4 * T, 30, 32, 0, 0, [56.6, 22.4, 1, 1]); bill(cooler, 56.6 * T, 25.2 * T, 22, 40, 0, 0, [56.6, 25.2, 0.8, 1.3]);
  aquarium(c, 53.4 * T, 26 * T); B(53.4, 26, 2.4, 1.3, 22); bill((c, a, b) => plant(c, a, b, true), 47.2 * T, 16.6 * T, 33, 42); bill(lamp, 47.4 * T, 22.6 * T, 16, 30);

  // Jardim direito
  bill(fountain, 61 * T, 13.4 * T, 96, 76, 48, 36, [59.6, 12.2, 2.8, 2.2]);
  flowerBed(c, 58.4 * T, 4.4 * T, 1.2 * T); flowerBed(c, 62.2 * T, 4.4 * T, 1.6 * T); flowerBed(c, 62.2 * T, 20 * T, 1.6 * T); flowerBed(c, 58.4 * T, 24 * T, 1.2 * T);
  bill(bench, 62 * T, 9 * T, 64, 24); bill(bench, 62 * T, 17 * T, 64, 24); bill(bench, 58.3 * T, 18.4 * T - 4, 64, 24);
  [[62.6, 2], [58.8, 8], [63, 23.4], [58.9, 27.6], [62.8, 27.8]].forEach(([x, y]) => bill(bush, x * T, y * T, 32, 32, 16, 18));
  bill(streetLamp, 61.8 * T, 5.4 * T, 18, 60, 7, 9); bill(streetLamp, 61.8 * T, 22.4 * T, 18, 60, 7, 9);
  bill((c, a, b) => (TH.palms ? palm(c, a, b) : tree(c, a, b)), 60.6 * T, -0.6 * T, 80, 96); bill((c, a, b) => (TH.palms ? palm(c, a, b) : tree(c, a, b, true)), 60.4 * T, 24.8 * T, 80, 96);
  block(58.3, 0, 5.7, 1);

  // bebedouros nos corredores
  bill(cooler, 16.2 * T, 16.4 * T, 22, 40, 0, 0, [16.2, 16.4, 0.8, 1.3]); bill(cooler, 32.6 * T, 26.6 * T, 22, 40, 0, 0, [32.6, 26.6, 0.8, 1.3]);

  // cadeiras das mesas
  for (const list of Object.values(SEATS)) for (const s of list) chair(c, s.x * T - 12, s.y * T - 10);

  return { canvas: cv, blocked, boxes, bills, windows };
}

// ---------- projeção isométrica ----------
export const ISO_K = 0.72;
const ISO_TOP = 150;
export const ISO_W = Math.ceil((MAP_W + MAP_H) * ISO_K) + 40;
export const ISO_H = Math.ceil(((MAP_W + MAP_H) * ISO_K) / 2) + ISO_TOP + 40;
const OX = MAP_H * ISO_K + 20, OY = ISO_TOP;
export const iso = (x: number, y: number, z = 0) => ({ x: (x - y) * ISO_K + OX, y: (x + y) * ISO_K * 0.5 + OY - z * ISO_K });
export const unIso = (sx: number, sy: number) => { const a = (sx - OX) / ISO_K, b = ((sy - OY) / ISO_K) * 2; return { x: (a + b) / 2, y: (b - a) / 2 }; };

const avgColor = (src: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
  const d = src.getImageData(Math.max(0, Math.floor(x)), Math.max(0, Math.floor(y)), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h))).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 16) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  return [r / n, g / n, b / n];
};
const rgb = (c: number[], f: number) => `rgb(${Math.round(c[0] * f)},${Math.round(c[1] * f)},${Math.round(c[2] * f)})`;

// Desenha a cena isométrica: piso, móveis em 3D (tampo com o desenho do móvel) e objetos em pé, do fundo para a frente
export function renderIso(m: Built, sign: HTMLCanvasElement | null): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = ISO_W; out.height = ISO_H;
  const o = out.getContext("2d")!;
  o.imageSmoothingEnabled = false;
  const src = m.canvas.getContext("2d")!;
  // céu/fundo
  const g = o.createLinearGradient(0, 0, 0, ISO_H); g.addColorStop(0, TH.sky[0]); g.addColorStop(1, TH.sky[1]);
  o.fillStyle = g; o.fillRect(0, 0, ISO_W, ISO_H);
  // base (espessura do terreno)
  const L = iso(0, MAP_H), F = iso(MAP_W, MAP_H), R = iso(MAP_W, 0);
  o.fillStyle = "#7c5a3a"; o.beginPath(); o.moveTo(L.x, L.y); o.lineTo(F.x, F.y); o.lineTo(F.x, F.y + 22); o.lineTo(L.x, L.y + 22); o.fill();
  o.fillStyle = "#64472d"; o.beginPath(); o.moveTo(F.x, F.y); o.lineTo(R.x, R.y); o.lineTo(R.x, R.y + 22); o.lineTo(F.x, F.y + 22); o.fill();
  // piso
  o.save(); o.setTransform(ISO_K, ISO_K / 2, -ISO_K, ISO_K / 2, OX, OY); o.drawImage(m.canvas, 0, 0); o.restore();
  // sombra suave sob cada móvel
  type Item = { key: number; draw: () => void };
  const items: Item[] = [];
  for (const b of m.boxes) {
    // divide em células de no máximo 1 tile para a ordem de desenho ficar certa
    for (let j = b.y; j < b.y + b.d - 1e-6; j = Math.min(b.y + b.d, Math.floor(j) + 1)) {
      const j2 = Math.min(b.y + b.d, Math.floor(j) + 1);
      for (let i = b.x; i < b.x + b.w - 1e-6; i = Math.min(b.x + b.w, Math.floor(i) + 1)) {
        const i2 = Math.min(b.x + b.w, Math.floor(i) + 1);
        const x0 = i * T, y0 = j * T, x1 = i2 * T, y1 = j2 * T, z = b.z;
        const col = avgColor(src, x0, y0, x1 - x0, y1 - y0);
        items.push({
          key: (x0 + x1) / 2 + (y0 + y1) / 2 + z * 0.01,
          draw: () => {
            const p = (x: number, y: number, zz: number) => iso(x, y, zz);
            // face sul (+y)
            let a = p(x0, y1, 0), bq = p(x1, y1, 0), c2 = p(x1, y1, z), d = p(x0, y1, z);
            o.fillStyle = rgb(col, 0.78); o.beginPath(); o.moveTo(a.x, a.y); o.lineTo(bq.x, bq.y); o.lineTo(c2.x, c2.y); o.lineTo(d.x, d.y); o.fill();
            // face leste (+x)
            a = p(x1, y0, 0); bq = p(x1, y1, 0); c2 = p(x1, y1, z); d = p(x1, y0, z);
            o.fillStyle = rgb(col, 0.62); o.beginPath(); o.moveTo(a.x, a.y); o.lineTo(bq.x, bq.y); o.lineTo(c2.x, c2.y); o.lineTo(d.x, d.y); o.fill();
            // tampo com o desenho do móvel
            o.save(); o.setTransform(ISO_K, ISO_K / 2, -ISO_K, ISO_K / 2, OX, OY - z * ISO_K);
            o.drawImage(m.canvas, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); o.restore();
          },
        });
      }
    }
  }
  // janelas e letreiro na parede do fundo (desenhados logo depois do trecho de parede onde ficam)
  const onWall = (fn: () => void) => { o.save(); o.setTransform(ISO_K, ISO_K / 2, 0, ISO_K, OX - 0.6 * T * ISO_K, OY + 0.6 * T * ISO_K * 0.5 - 40 * ISO_K); fn(); o.restore(); };
  for (const [wa, wb] of m.windows) items.push({ key: wb * T + 0.6 * T + 1, draw: () => onWall(() => { for (let x = wa * T + 6; x < wb * T - 20; x += 34) { o.fillStyle = "#3a3f63"; o.fillRect(x, 6, 28, 26); o.fillStyle = "#9fe6f2"; o.fillRect(x + 3, 9, 22, 20); o.fillStyle = "#dff9fc"; o.fillRect(x + 4, 10, 8, 4); } }) });
  if (sign) items.push({ key: 28 * T + 0.6 * T + 2, draw: () => onWall(() => { const h = Math.round((7 * T) / (sign.width / sign.height)); o.fillStyle = "rgba(0,0,0,.25)"; o.fillRect(20.4 * T + 4, -52 + 4, 7 * T, h); o.drawImage(sign, 20.4 * T, -52, 7 * T, h); }) });
  for (const b of m.bills) {
    items.push({
      key: b.ax + b.ay + 4,
      draw: () => {
        const p = iso(b.ax, b.ay);
        const s = ISO_K * 1.15, w = b.cv.width * s, h = b.cv.height * s;
        o.drawImage(b.cv, Math.round(p.x - w / 2), Math.round(p.y - h), Math.round(w), Math.round(h));
      },
    });
  }
  items.sort((a, b) => a.key - b.key);
  for (const it of items) it.draw();
  return out;
}

// Letreiro com logo e nome da empresa (para a parede do fundo)
export function makeCompanySign(logo: HTMLImageElement | null, name: string) {
  const cv = document.createElement("canvas"); cv.width = MAP_W; cv.height = 3 * T;
  drawCompanySign(cv, logo, name);
  const out = document.createElement("canvas"); out.width = 7 * T; out.height = Math.round(2.45 * T);
  out.getContext("2d")!.drawImage(cv, 20.4 * T, 0.15 * T, 7 * T, 2.45 * T, 0, 0, 7 * T, 2.45 * T);
  return out;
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
