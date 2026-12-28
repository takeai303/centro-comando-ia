"use client";
// Mapa interativo do Escritório Virtual: anda com setas/WASD ou clique; posição sincronizada com a equipe
import { useEffect, useRef, useState } from "react";
import { ZoomIn, ZoomOut, Crosshair } from "lucide-react";
import { buildMap, renderIso, makeCompanySign, iso, unIso, ISO_W, ISO_H, drawAvatar, drawTag, drawBubble, drawAreaLabel, AREAS, SEATS, TILE, GRID, type OfficeMember, type Built } from "./OfficeMap";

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
const AV = 0.7; // tamanho dos bonecos na vista de cima
const DOT = { online: "#22c55e", atendimento: "#eab308", offline: "#94a3b8" };

export function OfficeCanvas({ members, me, logoUrl, orgName, theme }: { members: OfficeMember[]; me?: string; logoUrl?: string | null; orgName: string; theme?: string | null }) {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const membersRef = useRef(members);
  const meRef = useRef(me);
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(zoom);
  const st = useRef<{ map?: Built; scene?: HTMLCanvasElement; pos: Record<string, { x: number; y: number; walk: number }>; mine?: { x: number; y: number }; keys: Set<string>; target?: { x: number; y: number }; path?: { x: number; y: number }[]; marker?: { x: number; y: number }; lastSent: number; dirty: boolean; centered: boolean }>({ pos: {}, keys: new Set(), lastSent: 0, dirty: false, centered: false });
  useEffect(() => { membersRef.current = members; }, [members]);
  useEffect(() => { meRef.current = me; }, [me]);
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  // Abre o mapa inteiro na largura da tela (celular e computador), sem precisar tirar zoom
  useEffect(() => {
    const w = boxRef.current?.clientWidth ?? 0;
    if (w) setZoom(Math.max(0.15, Math.min(2.2, +((w - 8) / ISO_W).toFixed(3)))); // ocupa a largura toda (aumenta em telas grandes)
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
    const q = iso(m.x, m.y);
    box.scrollTo({ left: q.x * z - box.clientWidth / 2, top: q.y * z - box.clientHeight / 2, behavior: "smooth" });
  };

  useEffect(() => {
    const s = st.current;
    s.map = buildMap(theme);
    // cena 3D isométrica com o letreiro (logo e nome da empresa) na parede do fundo
    s.scene = renderIso(s.map, makeCompanySign(null, orgName));
    if (logoUrl) { const img = new Image(); img.onload = () => { s.scene = renderIso(s.map!, makeCompanySign(img, orgName)); }; img.src = logoUrl; }
    // fotos dos vendedores (círculo sobre a cabeça do boneco)
    const photos: Record<string, HTMLImageElement> = {};
    const photoOf = (src?: string) => { if (!src || !/^(data:image|https?:|\/)/.test(src)) return null; if (!photos[src]) { const im = new Image(); im.src = src; photos[src] = im; } return photos[src].complete && photos[src].naturalWidth ? photos[src] : null; };
    // IAs e especialistas andam sozinhos dentro da sua sala
    const roam: Record<string, { x: number; y: number; wait: number }> = {};
    const pickSpot = (home?: string) => {
      const a = (AREAS as Record<string, { r: [number, number, number, number] }>)[home ?? "lounge"] ?? AREAS.lounge;
      for (let k = 0; k < 40; k++) {
        const x = (a.r[0] + 0.6 + Math.random() * (a.r[2] - 1.2)) * TILE, y = (a.r[1] + 0.8 + Math.random() * (a.r[3] - 1.4)) * TILE;
        if (free(x, y)) return { x, y };
      }
      return { x: (a.r[0] + a.r[2] / 2) * TILE, y: (a.r[1] + a.r[3] / 2) * TILE };
    };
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
      c.drawImage(s.scene!, 0, 0);
      const lbl = (text: string, x: number, y: number) => { const q = iso(x * TILE, y * TILE); drawAreaLabel(c, text, q.x, q.y); };
      for (const a of Object.values(AREAS)) lbl(a.label, a.r[0] + a.r[2] / 2, a.r[1] + a.r[3] / 2);
      if (s.marker) {
        const k = (t % 40) / 40, q = iso(s.marker.x, s.marker.y);
        c.strokeStyle = `rgba(34,197,94,${1 - k})`; c.lineWidth = 2;
        c.beginPath(); c.ellipse(q.x, q.y, 6 + k * 10, 3 + k * 5, 0, 0, Math.PI * 2); c.stroke();
        c.fillStyle = "rgba(34,197,94,.85)"; c.beginPath(); c.ellipse(q.x, q.y, 4, 2, 0, 0, Math.PI * 2); c.fill();
      }
      const people: { m: OfficeMember; x: number; y: number; walk: number; mine: boolean }[] = [];
      for (const m of list) {
        if (m.id === myId && s.mine) { people.push({ m, x: s.mine.x, y: s.mine.y, walk: moving ? t / 4 : 0, mine: true }); continue; }
        let target: { x: number; y: number };
        if (m.ai) {
          const r = roam[m.id] ?? (roam[m.id] = { ...pickSpot(m.home), wait: 60 + Math.random() * 200 });
          const p0 = s.pos[m.id];
          if (p0 && Math.hypot(r.x - p0.x, r.y - p0.y) < 2 && --r.wait <= 0) Object.assign(r, pickSpot(m.home), { wait: 120 + Math.random() * 360 });
          target = r;
        } else target = m.status !== "offline" && m.x != null && m.y != null ? { x: m.x * TILE, y: m.y * TILE } : seatOf(m, list);
        const p = s.pos[m.id] ?? (s.pos[m.id] = { ...target, walk: 0 });
        const vx = target.x - p.x, vy = target.y - p.y, d = Math.hypot(vx, vy);
        const spd = m.ai ? 1.1 : 2.4;
        if (d > 1.5) {
          const sp = Math.min(spd, d), nx = p.x + (vx / d) * sp, ny = p.y + (vy / d) * sp;
          if (!m.ai || free(nx, ny)) { p.x = nx; p.y = ny; } else if (roam[m.id]) Object.assign(roam[m.id], pickSpot(m.home)); // desvia de móvel: escolhe outro lugar
          p.walk += 0.25;
        } else p.walk = 0;
        people.push({ m, x: p.x, y: p.y, walk: p.walk, mine: false });
      }
      people.sort((a, b) => a.x + a.y - (b.x + b.y));
      for (const p of people) {
        const q = iso(p.x, p.y);
        c.save(); c.translate(q.x, q.y); c.scale(AV, AV); drawAvatar(c, p.m.name, 0, 0, { faded: p.m.status === "offline", step: p.walk || undefined }); c.restore();
        const ph = photoOf(p.m.photo);
        if (ph) { const hy = q.y - 44 * AV; c.save(); c.beginPath(); c.arc(q.x, hy, 11, 0, Math.PI * 2); c.closePath(); c.fillStyle = "#fff"; c.fill(); c.clip(); c.drawImage(ph, q.x - 11, hy - 11, 22, 22); c.restore(); c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.arc(q.x, hy, 11, 0, Math.PI * 2); c.stroke(); }
      }
      for (const p of people) {
        const q = iso(p.x, p.y), top = q.y - 52 * AV;
        if (p.mine) drawTag(c, q.x, top, `Você · ${shortName(p.m.name)}`, DOT[p.m.status === "offline" ? "online" : p.m.status]);
        else drawTag(c, q.x, top - (p.m.photo ? 12 : 0), shortName(p.m.name), p.m.ai ? "#a855f7" : DOT[p.m.status], p.m.ai ? "🤖" : p.m.status === "atendimento" ? "🎧" : undefined);
        if (p.m.talking && p.m.status !== "offline") drawBubble(c, q.x + 30, top - 30);
        // Ao vivo: com quem está falando agora
        if (p.m.live?.length) drawTag(c, q.x, top - (p.m.photo ? 12 : 0) - 26, `AO VIVO · ${shortName(p.m.live[0].with)}${p.m.live.length > 1 ? ` +${p.m.live.length - 1}` : ""}`, "#ef4444", p.m.live[0].channel === "Instagram" ? "📸" : "💬");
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
    const z = r.width / ISO_W;
    const w = unIso((e.clientX - r.left) / z, (e.clientY - r.top) / z);
    const tx = w.x, ty = w.y;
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
      <div ref={boxRef} className="overflow-auto rounded-2xl border-4 border-slate-800 bg-[#cfe8cf] shadow-2xl" style={{ height: `min(86vh, ${Math.ceil(ISO_H * zoom) + 8}px)` }}>
        <canvas ref={cvRef} width={ISO_W} height={ISO_H} onClick={click} style={{ width: ISO_W * zoom, height: ISO_H * zoom, maxWidth: "none", imageRendering: "pixelated", cursor: "pointer" }} />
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
