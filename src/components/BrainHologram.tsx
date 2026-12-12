"use client";
// Alfred: cérebro holográfico verde (desenho próprio), girando e flutuando sobre um projetor, com chuva de dados.
// Pulsa e brilha mais quando o Alfred fala; acelera os dados quando está pensando.
import { useEffect, useRef } from "react";
import type { FaceLevels } from "./AiFace";

type P = { x: number; y: number; z: number; s: number };

// Silhueta lateral de um cérebro (frente à esquerda), em coordenadas normalizadas
const CONTOUR: [number, number][] = [
  [-0.95, 0.05], [-0.99, -0.16], [-0.9, -0.38], [-0.7, -0.55], [-0.42, -0.66], [-0.1, -0.7], [0.2, -0.67], [0.48, -0.57], [0.72, -0.39],
  [0.88, -0.17], [0.93, 0.05], [0.87, 0.21], [0.72, 0.28], [0.5, 0.27], [0.32, 0.3], [0.14, 0.35], [-0.04, 0.43], [-0.28, 0.44],
  [-0.47, 0.36], [-0.55, 0.23], [-0.63, 0.26], [-0.8, 0.23], [-0.92, 0.15],
];

function smooth(pts: [number, number][], per = 6, closed = true) {
  const out: [number, number][] = [];
  const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
    }
  }
  return out;
}

function inPoly(x: number, y: number, poly: [number, number][]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function buildBrain() {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // contorno com ondulações dos giros
  const base = smooth(CONTOUR, 8);
  const cortex: [number, number][] = base.map(([x, y], i) => {
    const w = 0.022 * Math.sin(i * 0.9) + 0.012 * Math.sin(i * 2.3);
    const cx = x, cy = y + 0.05;
    const len = Math.hypot(cx, cy) || 1;
    return [x + (cx / len) * w, y + (cy / len) * w];
  });
  const cbC: [number, number] = [0.6, 0.41];
  const inCb = (x: number, y: number) => ((x - cbC[0]) / 0.27) ** 2 + ((y - cbC[1]) / 0.15) ** 2 < 1;
  const inStem = (x: number, y: number) => y > 0.28 && y < 0.88 && Math.abs(x - (0.22 + (y - 0.28) * 0.15)) < 0.065;
  const depthAt = (x: number, y: number) => Math.sqrt(Math.max(0.05, 1 - (x / 1) ** 2 - ((y + 0.12) / 0.62) ** 2));
  const pts: P[] = [];
  let guard = 0;
  while (pts.length < 900 && guard++ < 50000) {
    const x = rnd() * 2 - 1, y = rnd() * 1.65 - 0.75;
    let d = 0;
    if (inPoly(x, y, cortex)) d = depthAt(x, y) * 0.7;
    else if (inCb(x, y)) d = 0.26;
    else if (inStem(x, y)) d = 0.07;
    else continue;
    pts.push({ x, y, z: (rnd() < 0.5 ? -1 : 1) * d * (0.5 + rnd() * 0.5), s: 0.55 + rnd() * 0.85 });
  }
  // giros e sulcos: caminhos sinuosos dentro do córtex
  const folds: P[][] = [];
  for (let k = 0; k < 22; k++) {
    let x = rnd() * 1.6 - 0.85, y = rnd() * 0.9 - 0.62;
    if (!inPoly(x, y, cortex)) continue;
    let dir = rnd() * Math.PI * 2;
    const line: P[] = [];
    for (let i = 0; i < 26; i++) {
      line.push({ x, y, z: depthAt(x, y) * 0.68, s: 1 });
      dir += (rnd() - 0.5) * 1.3;
      const nx = x + Math.cos(dir) * 0.045, ny = y + Math.sin(dir) * 0.045;
      if (!inPoly(nx, ny, cortex)) { dir += Math.PI * 0.8; continue; }
      x = nx; y = ny;
    }
    folds.push(line);
  }
  // sulco central e fissura lateral (marcantes)
  folds.push(smooth([[0.02, -0.69], [0.0, -0.45], [-0.08, -0.25], [-0.12, -0.02]], 6, false).map(([x, y]) => ({ x, y, z: depthAt(x, y) * 0.7, s: 1 })));
  folds.push(smooth([[-0.55, 0.2], [-0.35, 0.12], [-0.1, 0.06], [0.2, -0.02], [0.42, -0.04]], 6, false).map(([x, y]) => ({ x, y, z: depthAt(x, y) * 0.7, s: 1 })));
  const links: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    let c = 0;
    for (let j = i + 1; j < pts.length && c < 3; j++) {
      const dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y, dz = pts[i].z - pts[j].z;
      if (dx * dx + dy * dy + dz * dz < 0.008) { links.push([i, j]); c++; }
    }
  }
  const outline: P[][] = [];
  outline.push([...cortex, cortex[0]].map(([x, y]) => ({ x, y, z: 0, s: 1 })));
  const cb: P[] = [];
  for (let i = 0; i <= 60; i++) { const th = (i / 60) * Math.PI * 2; cb.push({ x: cbC[0] + Math.cos(th) * 0.27, y: cbC[1] + Math.sin(th) * 0.15, z: 0.05, s: 1 }); }
  outline.push(cb);
  for (let k = 1; k < 4; k++) { const l: P[] = []; for (let i = 0; i <= 24; i++) { const th = Math.PI * 0.05 + (i / 24) * Math.PI * 0.95; l.push({ x: cbC[0] + Math.cos(th) * 0.27 * (1 - k * 0.07), y: cbC[1] - 0.12 + k * 0.06 + Math.sin(th) * 0.03, z: 0.1, s: 1 }); } outline.push(l); }
  outline.push([{ x: 0.16, y: 0.33, z: 0, s: 1 }, { x: 0.19, y: 0.6, z: 0, s: 1 }, { x: 0.24, y: 0.88, z: 0, s: 1 }]);
  outline.push([{ x: 0.29, y: 0.31, z: 0, s: 1 }, { x: 0.32, y: 0.6, z: 0, s: 1 }, { x: 0.37, y: 0.88, z: 0, s: 1 }]);
  return { pts, folds, links, outline };
}

export function BrainHologram({ getLevels, width = 170, height = 210 }: { getLevels?: () => FaceLevels; width?: number; height?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const getRef = useRef(getLevels);
  getRef.current = getLevels;

  useEffect(() => {
    const canvas = ref.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * dpr; canvas.height = height * dpr;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(dpr, dpr);
    const W = width, H = height;
    const { pts, folds, links, outline } = buildBrain();
    const cols = Array.from({ length: 10 }, (_, i) => ({ x: W * 0.28 + (i / 13) * W * 0.44, y: Math.random() * H, v: 0.6 + Math.random() * 0.9, len: 3 + Math.floor(Math.random() * 5) }));
    let raf = 0, open = 0;
    const proj = new Array(pts.length);

    const draw = (now: number) => {
      const t = now / 1000;
      const L = getRef.current?.() ?? { state: "idle", mic: 0, out: 0, simulate: true };
      let target = 0;
      if (L.state === "speaking") target = L.simulate ? Math.max(0, 0.4 + 0.3 * Math.sin(t * 15) + 0.2 * Math.sin(t * 8.3)) : Math.min(1, L.out * 7);
      else if (L.state === "hearing") target = Math.min(0.7, L.mic * 8);
      open += (target - open) * 0.25;
      const thinking = L.state === "thinking";
      ctx.clearRect(0, 0, W, H);

      const cx = W / 2, baseY = H - 16;
      const float = Math.sin(t * 1.3) * 4;
      const cy = H * 0.38 + float;
      const scale = W * 0.42 * (1 + open * 0.06 + Math.sin(t * 2) * 0.008);
      const ang = Math.sin(t * 0.45) * 0.38;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const glow = 0.55 + open * 0.45;

      // no tema claro: aura escura suave atrás do holograma (sem moldura), para o verde aparecer
      const root = document.documentElement;
      if (root.dataset.theme !== "dark" && !root.dataset.black) {
        const R = Math.min(W, H) * 0.5;
        const au = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, R);
        au.addColorStop(0, "rgba(2,22,16,0.9)"); au.addColorStop(0.55, "rgba(2,22,16,0.6)"); au.addColorStop(1, "rgba(2,22,16,0)");
        ctx.fillStyle = au; ctx.beginPath(); ctx.arc(W / 2, H / 2, R, 0, Math.PI * 2); ctx.fill();
      }
      // feixe de luz do projetor
      const beam = ctx.createLinearGradient(0, baseY, 0, cy - scale * 0.9);
      beam.addColorStop(0, `rgba(34,229,143,${0.28 + open * 0.15})`); beam.addColorStop(1, "rgba(34,229,143,0)");
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(cx - W * 0.3, baseY); ctx.lineTo(cx + W * 0.3, baseY); ctx.lineTo(cx + W * 0.36, 0); ctx.lineTo(cx - W * 0.36, 0); ctx.closePath(); ctx.fill();

      // chuva de dados
      ctx.font = "7px monospace";
      for (const c of cols) {
        c.y += c.v * (thinking ? 3.2 : 1);
        if (c.y > baseY) { c.y = -20; c.v = 0.6 + Math.random() * 0.9; }
        for (let k = 0; k < c.len; k++) {
          const yy = c.y - k * 8;
          if (yy < 0 || yy > baseY) continue;
          ctx.fillStyle = `rgba(120,255,190,${(1 - k / c.len) * 0.35})`;
          ctx.fillText((((k + Math.floor(t * 6)) * 7 + Math.floor(c.x)) % 2) ? "1" : "0", c.x, yy);
        }
      }

      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const x = p.x * ca + p.z * sa, z = -p.x * sa + p.z * ca;
        const k = 1 / (1 + z * 0.35);
        proj[i] = { x: cx + x * scale * k, y: cy + p.y * scale * k, d: (z + 1) / 2 };
      }
      ctx.lineWidth = 0.5;
      for (const [a, b] of links) {
        const A = proj[a], B = proj[b];
        ctx.strokeStyle = `rgba(60,240,150,${(0.12 + (1 - (A.d + B.d) / 2) * 0.22) * glow})`;
        ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
      }
      ctx.lineWidth = 0.9;
      for (const f of folds) {
        ctx.strokeStyle = `rgba(150,255,200,${0.35 * glow})`;
        ctx.beginPath();
        f.forEach((p, i) => {
          const x = p.x * ca + p.z * sa, z = -p.x * sa + p.z * ca, k = 1 / (1 + z * 0.35);
          const X = cx + x * scale * k, Y = cy + p.y * scale * k;
          if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
        });
        ctx.stroke();
      }
      // contorno do cérebro (córtex, cerebelo e tronco)
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = `rgba(140,255,195,${0.75 * glow})`;
      for (const shape of outline) {
        ctx.beginPath();
        shape.forEach((p, i) => {
          const x = p.x * ca + p.z * sa, z = -p.x * sa + p.z * ca, k = 1 / (1 + z * 0.35);
          const X = cx + x * scale * k, Y = cy + p.y * scale * k;
          if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
        });
        ctx.stroke();
      }
      for (let i = 0; i < pts.length; i++) {
        const q = proj[i], p = pts[i];
        const tw = 0.6 + 0.4 * Math.sin(t * 3 + i);
        ctx.fillStyle = `rgba(${170 + open * 60},255,${200 + open * 40},${(0.35 + (1 - q.d) * 0.55) * tw * glow})`;
        ctx.beginPath(); ctx.arc(q.x, q.y, p.s * (0.7 + (1 - q.d) * 0.6), 0, Math.PI * 2); ctx.fill();
      }
      // impulsos elétricos percorrendo a rede
      for (let n = 0; n < 6 + Math.round(open * 10); n++) {
        const [a, b] = links[(Math.floor(t * 9) * 37 + n * 131) % links.length];
        const A = proj[a], B = proj[b], f = (t * 3 + n * 0.17) % 1;
        ctx.fillStyle = "rgba(220,255,235,0.9)";
        ctx.beginPath(); ctx.arc(A.x + (B.x - A.x) * f, A.y + (B.y - A.y) * f, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";

      // plataforma do projetor
      const rings = [[W * 0.34, 9, 0.55], [W * 0.26, 6.5, 0.8], [W * 0.17, 4.2, 0.95]] as const;
      const pg = ctx.createRadialGradient(cx, baseY, 0, cx, baseY, W * 0.36);
      pg.addColorStop(0, `rgba(170,255,210,${0.55 + open * 0.3})`); pg.addColorStop(0.5, "rgba(34,229,143,0.25)"); pg.addColorStop(1, "rgba(34,229,143,0)");
      ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(cx, baseY, W * 0.36, 11, 0, 0, Math.PI * 2); ctx.fill();
      rings.forEach(([rx, ry, a], i) => {
        ctx.strokeStyle = `rgba(120,255,190,${a})`; ctx.lineWidth = i === 0 ? 0.8 : 1.2;
        ctx.setLineDash(i === 0 ? [3, 4] : []);
        ctx.lineDashOffset = -t * 20;
        ctx.beginPath(); ctx.ellipse(cx, baseY, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.setLineDash([]);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [width, height]);

  return <canvas ref={ref} style={{ width, height }} className="alfred-brain block" />;
}
