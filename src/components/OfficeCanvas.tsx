"use client";
// Mapa interativo do Escritório Virtual: anda com setas/WASD ou clique; posição sincronizada com a equipe
import { useEffect, useRef, useState } from "react";
import { ZoomIn, ZoomOut, Crosshair } from "lucide-react";
import { buildMap, drawAvatar, drawTag, drawBubble, drawAreaLabel, AREAS, SEATS, MAP_W, MAP_H, TILE, GRID, type OfficeMember } from "./OfficeMap";

const DOT = { online: "#22c55e", atendimento: "#eab308", offline: "#94a3b8" };

export function OfficeCanvas({ members, me }: { members: OfficeMember[]; me?: string }) {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const membersRef = useRef(members);
  const meRef = useRef(me);
  const [zoom, setZoom] = useState(0.8);
  const zoomRef = useRef(zoom);
  const st = useRef<{ map?: { canvas: HTMLCanvasElement; blocked: boolean[][] }; pos: Record<string, { x: number; y: number; walk: number }>; mine?: { x: number; y: number }; keys: Set<string>; target?: { x: number; y: number }; lastSent: number; dirty: boolean; centered: boolean }>({ pos: {}, keys: new Set(), lastSent: 0, dirty: false, centered: false });
  useEffect(() => { membersRef.current = members; }, [members]);
  useEffect(() => { meRef.current = me; }, [me]);
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);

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
        if (down) { s.keys.add(k); s.target = undefined; } else s.keys.delete(k);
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
        if (!dx && !dy && s.target) {
          const vx = s.target.x - s.mine.x, vy = s.target.y - s.mine.y, d = Math.hypot(vx, vy);
          if (d < 3) s.target = undefined; else { dx = vx / d; dy = vy / d; }
        }
        if (dx || dy) {
          const n = Math.hypot(dx, dy) || 1, sp = 2.8;
          const nx = s.mine.x + (dx / n) * sp, ny = s.mine.y + (dy / n) * sp;
          let moved = false;
          if (free(nx, s.mine.y)) { s.mine.x = nx; moved = true; }
          if (free(s.mine.x, ny)) { s.mine.y = ny; moved = true; }
          if (!moved) s.target = undefined;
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
        const top = p.y - 34;
        if (p.mine) drawTag(c, p.x, top, "Você", "#22c55e");
        else drawTag(c, p.x, top, p.m.name.split(" ")[0], DOT[p.m.status], p.m.status === "atendimento" ? "🎧" : undefined);
        if (p.m.talking && p.m.status !== "offline") drawBubble(c, p.x + 26, top - 30);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const click = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const z = r.width / MAP_W;
    st.current.target = { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z };
  };

  return (
    <div className="relative">
      <div ref={boxRef} className="h-[640px] overflow-auto rounded-2xl border-4 border-slate-800 bg-[#cfe8cf] shadow-2xl">
        <canvas ref={cvRef} width={MAP_W} height={MAP_H} onClick={click} style={{ width: MAP_W * zoom, height: MAP_H * zoom, imageRendering: "pixelated", cursor: "pointer" }} />
      </div>
      <div className="absolute right-3 top-3 flex flex-col gap-1">
        {[[ZoomIn, () => setZoom((z) => Math.min(1.4, +(z + 0.1).toFixed(1)))], [ZoomOut, () => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(1)))], [Crosshair, center]].map(([I, fn], i) => {
          const Icon = I as React.ElementType;
          return <button key={i} onClick={fn as () => void} className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900/85 text-white shadow-lg hover:bg-slate-900"><Icon className="h-4 w-4" /></button>;
        })}
      </div>
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl bg-slate-900/85 px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg">⌨️ Setas / WASD ou clique para andar</div>
    </div>
  );
}
