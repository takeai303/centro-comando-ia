"use client";
// Mapa interativo do Escritório Virtual: anda com setas/WASD ou clique; posição sincronizada com a equipe
import { useEffect, useRef, useState } from "react";
import { ZoomIn, ZoomOut, Crosshair } from "lucide-react";
import { buildMap, drawAvatar, drawTag, drawBubble, drawAreaLabel, drawCompanySign, AREAS, SEATS, MAP_W, MAP_H, TILE, GRID, type OfficeMember } from "./OfficeMap";

// Caminho pelo mapa desviando de paredes e móveis (A* em grade, 8 direções)
function findPath(blocked: boolean[][], from: [number, number], to: [number, number]): [number, number][] | null {
  const W = GRID.COLS, H = GRID.ROWS;
  const ok = (x: number, y: number) => x >= 4 && y >= 1 && x < W && y < H && !blocked[y][x];
  if (!ok(to[0], to[1])) {
    // destino ocupado: vai para o tile livre mais próximo
    let best: [number, number] | null = null, bd = 1e9;
    for (let y = to[1] - 3; y <= to[1] + 3; y++) for (let x = to[0] - 3; x <= to[0] + 3; x++) if (ok(x, y)) { const d = Math.hypot(x - to[0], y - to[1]); if (d < bd) { bd = d; best = [x, y]; } }
    if (!best) return null;
    to = best;
  }
  const key = (x: number, y: number) => y * W + x;
  const g = new Map<number, number>(), came = new Map<number, number>();
  const open: { k: number; f: number }[] = [{ k: key(from[0], from[1]), f: 0 }];
  g.set(open[0].k, 0);
  const goal = key(to[0], to[1]);
  let guard = 0;
  while (open.length && guard++ < 6000) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift()!.k;
    if (cur === goal) break;
    const cx = cur % W, cy = Math.floor(cur / W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (!ok(nx, ny)) continue;
      if (dx && dy && (!ok(cx + dx, cy) || !ok(cx, cy + dy))) continue; // não corta quina
      const nk = key(nx, ny), ng = g.get(cur)! + (dx && dy ? 1.414 : 1);
      if (ng < (g.get(nk) ?? 1e9)) { g.set(nk, ng); came.set(nk, cur); open.push({ k: nk, f: ng + Math.hypot(nx - to[0], ny - to[1]) }); }
    }
  }
  if (!g.has(goal)) return null;
  const path: [number, number][] = [];
  for (let k: number | undefined = goal; k !== undefined && k !== key(from[0], from[1]); k = came.get(k)) path.unshift([k % W, Math.floor(k / W)]);
  return path;
}

// Nome completo (ou nome + sobrenome) no balão
const shortName = (n: string) => { const p = n.trim().split(/\s+/); const s = p.length > 2 ? `${p[0]} ${p[p.length - 1]}` : n.trim(); return s.length > 22 ? s.slice(0, 21) + "…" : s; };
const DOT = { online: "#22c55e", atendimento: "#eab308", offline: "#94a3b8" };

export function OfficeCanvas({ members, me, logoUrl, orgName }: { members: OfficeMember[]; me?: string; logoUrl?: string | null; orgName: string }) {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const membersRef = useRef(members);
  const meRef = useRef(me);
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(zoom);
  const st = useRef<{ map?: { canvas: HTMLCanvasElement; blocked: boolean[][] }; pos: Record<string, { x: number; y: number; walk: number }>; mine?: { x: number; y: number }; keys: Set<string>; target?: { x: number; y: number }; path?: { x: number; y: number }[]; marker?: { x: number; y: number }; lastSent: number; dirty: boolean; centered: boolean }>({ pos: {}, keys: new Set(), lastSent: 0, dirty: false, centered: false });
  useEffect(() => { membersRef.current = members; }, [members]);
  useEffect(() => { meRef.current = me; }, [me]);
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  // Abre o mapa inteiro na largura da tela (celular e computador), sem precisar tirar zoom
  useEffect(() => {
    const w = boxRef.current?.clientWidth ?? 0;
    if (w) setZoom(Math.max(0.15, Math.min(1, +((w - 8) / MAP_W).toFixed(3))));
  }, []);

  const seatOf = (m: OfficeMember, list: OfficeMember[]) => {
    const same = list.filter((x) => x.sector === m.sector).sort((a, b) => a.name.localeCompare(b.name));
    const i = same.findIndex((x) => x.id === m.id);
    const seats = SEATS[m.sector];
    const s = seats[i % seats.length];
    const extra = Math.floor(i / seats.length);
    return { x: (s.x + extra * 1.1) * TILE, y: (s.y + 0.6 + extra * 0.4) * TILE };
  };

  const center = () => {
    const box = boxRef.current, m = st.current.mine;
    if (!box || !m) return;
    const z = zoomRef.current;
    box.scrollTo({ left: m.x * z - box.clientWidth / 2, top: m.y * z - box.clientHeight / 2, behavior: "smooth" });
  };

  useEffect(() => {
    const s = st.current;
    s.map = buildMap();
    // letreiro com a logo e o nome da empresa
    drawCompanySign(s.map.canvas, null, orgName);
    if (logoUrl) { const img = new Image(); img.onload = () => drawCompanySign(s.map!.canvas, img, orgName); img.src = logoUrl; }
    const cv = cvRef.current!;
    const c = cv.getContext("2d")!;
    c.imageSmoothingEnabled = false;
    const free = (x: number, y: number) => {
      const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
      if (tx < 4 || ty < 1 || tx >= GRID.COLS || ty >= GRID.ROWS) return false;
      return !s.map!.blocked[ty]?.[tx];
    };
    const onKey = (e: KeyboardEvent, down: boolean) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(k)) {
        e.preventDefault();
        if (down) { s.keys.add(k); s.path = undefined; s.marker = undefined; } else s.keys.delete(k);
      }
    };
    const kd = (e: KeyboardEvent) => onKey(e, true), ku = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    let raf = 0, t = 0;
    const loop = () => {
      t++;
      const list = membersRef.current;
      const myId = meRef.current;
      // minha posição inicial: onde parei (ou minha mesa)
      const meM = list.find((m) => m.id === myId);
      if (!s.mine && meM) {
        s.mine = meM.x != null && meM.y != null ? { x: meM.x * TILE, y: meM.y * TILE } : seatOf(meM, list);
        if (!s.centered) { s.centered = true; setTimeout(center, 50); }
      }
      // movimento
      let moving = false;
      if (s.mine) {
        let dx = 0, dy = 0;
        const k = s.keys;
        if (k.has("arrowleft") || k.has("a")) dx -= 1;
        if (k.has("arrowright") || k.has("d")) dx += 1;
        if (k.has("arrowup") || k.has("w")) dy -= 1;
        if (k.has("arrowdown") || k.has("s")) dy += 1;
        // segue o caminho do clique (ponto a ponto, desviando dos móveis)
        if (!dx && !dy && s.path?.length) {
          const wp = s.path[0];
          const vx = wp.x - s.mine.x, vy = wp.y - s.mine.y, d = Math.hypot(vx, vy);
          if (d < 3) { s.path.shift(); if (!s.path.length) { s.path = undefined; s.marker = undefined; } }
          else { dx = vx / d; dy = vy / d; }
        }
        if (dx || dy) {
          const n = Math.hypot(dx, dy) || 1, sp = 2.8;
          const nx = s.mine.x + (dx / n) * sp, ny = s.mine.y + (dy / n) * sp;
          let moved = false;
          if (free(nx, s.mine.y)) { s.mine.x = nx; moved = true; }
          if (free(s.mine.x, ny)) { s.mine.y = ny; moved = true; }
          if (!moved && s.path?.length) { s.mine.x = s.path[0].x; s.mine.y = s.path[0].y; moved = true; }
          moving = moved; if (moved) s.dirty = true;
        }
        const now = Date.now();
        if (s.dirty && now - s.lastSent > 1200) {
          s.dirty = false; s.lastSent = now;
          fetch("/api/team/presence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ x: +(s.mine.x / TILE).toFixed(2), y: +(s.mine.y / TILE).toFixed(2) }) }).catch(() => {});
        }
      }
      // desenho
      c.drawImage(s.map!.canvas, 0, 0);
      for (const a of Object.values(AREAS)) if (["comercial", "contabilidade", "lounge", "lazer"].some((k) => AREAS[k as keyof typeof AREAS] === a)) drawAreaLabel(c, a.label, (a.r[0] + a.r[2] / 2) * TILE, (a.r[1] - 0.45) * TILE + (a === AREAS.lazer ? 0 : 0));
      drawAreaLabel(c, AREAS.diretoria.label, (AREAS.diretoria.r[0] + 5) * TILE, 5.4 * TILE);
      drawAreaLabel(c, AREAS.reuniao.label, (AREAS.reuniao.r[0] + 5) * TILE, 17.8 * TILE);
      drawAreaLabel(c, AREAS.copa.label, (AREAS.copa.r[0] + 5) * TILE, 23 * TILE);
      drawAreaLabel(c, AREAS.jogos.label, 52.5 * TILE, 7.2 * TILE);
      drawAreaLabel(c, AREAS.ceo.label, 52.5 * TILE, 23.6 * TILE);
      drawAreaLabel(c, AREAS.jardim.label, 61 * TILE, 16.4 * TILE);
      if (s.marker) {
        const k = (t % 40) / 40;
        c.strokeStyle = `rgba(34,197,94,${1 - k})`; c.lineWidth = 2;
        c.beginPath(); c.ellipse(s.marker.x, s.marker.y, 6 + k * 10, 3 + k * 5, 0, 0, Math.PI * 2); c.stroke();
        c.fillStyle = "rgba(34,197,94,.85)"; c.beginPath(); c.ellipse(s.marker.x, s.marker.y, 4, 2, 0, 0, Math.PI * 2); c.fill();
      }
      const people: { m: OfficeMember; x: number; y: number; walk: number; mine: boolean }[] = [];
      for (const m of list) {
        if (m.id === myId && s.mine) { people.push({ m, x: s.mine.x, y: s.mine.y, walk: moving ? t / 4 : 0, mine: true }); continue; }
        const target = m.status !== "offline" && m.x != null && m.y != null ? { x: m.x * TILE, y: m.y * TILE } : seatOf(m, list);
        const p = s.pos[m.id] ?? (s.pos[m.id] = { ...target, walk: 0 });
        const vx = target.x - p.x, vy = target.y - p.y, d = Math.hypot(vx, vy);
        if (d > 1.5) { const sp = Math.min(2.4, d); p.x += (vx / d) * sp; p.y += (vy / d) * sp; p.walk += 0.25; } else p.walk = 0;
        people.push({ m, x: p.x, y: p.y, walk: p.walk, mine: false });
      }
      people.sort((a, b) => a.y - b.y);
      for (const p of people) drawAvatar(c, p.m.name, p.x, p.y, { faded: p.m.status === "offline", step: p.walk || undefined });
      for (const p of people) {
        const top = p.y - 50;
        if (p.mine) drawTag(c, p.x, top, `Você · ${shortName(p.m.name)}`, DOT[p.m.status === "offline" ? "online" : p.m.status]);
        else drawTag(c, p.x, top, shortName(p.m.name), DOT[p.m.status], p.m.status === "atendimento" ? "🎧" : undefined);
        if (p.m.talking && p.m.status !== "offline") drawBubble(c, p.x + 30, top - 30);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clique no mapa: anda até lá como em jogo (caminho calculado em volta dos móveis)
  const click = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const s = st.current;
    if (!s.mine || !s.map) return;
    const r = e.currentTarget.getBoundingClientRect();
    const z = r.width / MAP_W;
    const tx = (e.clientX - r.left) / z, ty = (e.clientY - r.top) / z;
    const path = findPath(s.map.blocked, [Math.floor(s.mine.x / TILE), Math.floor(s.mine.y / TILE)], [Math.floor(tx / TILE), Math.floor(ty / TILE)]);
    if (!path) return;
    const pts = path.map(([x, y]) => ({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 + 8 }));
    const last = path[path.length - 1];
    if (last && last[0] === Math.floor(tx / TILE) && last[1] === Math.floor(ty / TILE)) pts[pts.length - 1] = { x: tx, y: ty };
    s.path = pts;
    s.marker = pts[pts.length - 1] ?? { x: tx, y: ty };
  };

  return (
    <div className="relative">
      <div ref={boxRef} className="overflow-auto rounded-2xl border-4 border-slate-800 bg-[#cfe8cf] shadow-2xl" style={{ height: Math.min(640, Math.ceil(MAP_H * zoom) + 8) }}>
        <canvas ref={cvRef} width={MAP_W} height={MAP_H} onClick={click} style={{ width: MAP_W * zoom, height: MAP_H * zoom, maxWidth: "none", imageRendering: "pixelated", cursor: "pointer" }} />
      </div>
      <div className="absolute right-3 top-3 flex flex-col gap-1">
        {[[ZoomIn, () => setZoom((z) => Math.min(1.4, +(z + 0.1).toFixed(2)))], [ZoomOut, () => setZoom((z) => Math.max(0.15, +(z - 0.1).toFixed(2)))], [Crosshair, center]].map(([I, fn], i) => {
          const Icon = I as React.ElementType;
          return <button key={i} onClick={fn as () => void} className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900/85 text-white shadow-lg hover:bg-slate-900"><Icon className="h-4 w-4" /></button>;
        })}
      </div>
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl bg-slate-900/85 px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg">🖱️ Clique no mapa para andar · ⌨️ setas / WASD</div>
    </div>
  );
}
