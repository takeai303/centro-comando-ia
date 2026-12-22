"use client";
// Centro de Comando ao vivo: onda de leads e vendas, rosca de origens, barras por plano, ranking e
// mapa do Brasil em tempo real (leads, atendimentos ao vivo, vendas, prospecção, clientes e afiliados por estado).
import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
type St = { leads: number; live: number; sales: number; revenue: number; prospects: number; clients: number; affiliates: number };
type Data = {
  totals: { leads: number; live: number; sales: number; revenue: number };
  days: { day: string; leads: number; revenue: number }[];
  states: Record<string, St>;
  live: { id: string; name: string; uf: string; channel: string }[];
  recentSales: { uf: string; value: number; name: string; at: string }[];
  sources: { name: string; value: number }[];
  plans: { name: string; value: number }[];
  ranking: { name: string; value: number }[];
  master: boolean;
  points?: Record<string, { lat: number; lng: number; w: number; label?: string; maps?: string }[]>;
};

const PAL = ["#8b5cf6", "#3b82f6", "#22d3ee", "#f97316", "#facc15", "#ec4899", "#22c55e", "#a855f7"];
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: v >= 1000 ? 0 : 2 });

const NAME: Record<string, string> = { AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins" };

const LAYERS = [
  { id: "leads", label: "Leads", color: "#8b5cf6" },
  { id: "live", label: "Ao vivo", color: "#ef4444" },
  { id: "revenue", label: "Vendas", color: "#22c55e" },
  { id: "prospects", label: "Prospecção", color: "#22d3ee" },
  { id: "affiliates", label: "Afiliados", color: "#f97316" },
  { id: "clients", label: "Clientes", color: "#facc15" },
] as const;
type Layer = (typeof LAYERS)[number]["id"];

function Panel({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-white/10 bg-gradient-to-b from-[#121a33] to-[#0c1226] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,.05)] ${className}`}>
      <div className="mb-2 text-[11px] font-bold uppercase tracking-[.14em] text-slate-400">{title}</div>
      {children}
    </div>
  );
}

// Onda suave (leads e faturamento por dia), com gradiente roxo → laranja → amarelo
function Wave({ days }: { days: Data["days"] }) {
  const W = 640, H = 300, P = 8;
  const path = (vals: number[]) => {
    const max = Math.max(1, ...vals);
    const pts = vals.map((v, i) => [P + (i * (W - 2 * P)) / Math.max(1, vals.length - 1), H - P - (v / max) * (H - 2 * P - 10)]);
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; const cx = (x0 + x1) / 2; d += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`; }
    return { line: d, area: `${d} L ${W - P} ${H - P} L ${P} ${H - P} Z` };
  };
  const leads = path(days.map((d) => d.leads));
  const rev = path(days.map((d) => d.revenue));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[300px] w-full">
      <defs>
        <linearGradient id="cmA" x1="0" x2="1"><stop offset="0" stopColor="#7c3aed" /><stop offset=".5" stopColor="#3b82f6" /><stop offset="1" stopColor="#22d3ee" /></linearGradient>
        <linearGradient id="cmB" x1="0" x2="1"><stop offset="0" stopColor="#a855f7" /><stop offset=".55" stopColor="#f97316" /><stop offset="1" stopColor="#facc15" /></linearGradient>
        <linearGradient id="cmFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id="cmMask"><rect width={W} height={H} fill="url(#cmFade)" /></mask>
      </defs>
      {[0.25, 0.5, 0.75].map((f) => <line key={f} x1={P} x2={W - P} y1={H * f} y2={H * f} stroke="rgba(255,255,255,.06)" />)}
      <path d={leads.area} fill="url(#cmA)" mask="url(#cmMask)" />
      <path d={rev.area} fill="url(#cmB)" mask="url(#cmMask)" opacity=".85" />
      <path d={leads.line} fill="none" stroke="url(#cmA)" strokeWidth="2.5" />
      <path d={rev.line} fill="none" stroke="url(#cmB)" strokeWidth="2.5" />
    </svg>
  );
}

function Donut({ items }: { items: { name: string; value: number }[] }) {
  const total = items.reduce((t, x) => t + x.value, 0);
  let acc = 0;
  const stops = total ? items.map((x, i) => { const a = (acc / total) * 360; acc += x.value; return `${PAL[i % PAL.length]} ${a}deg ${(acc / total) * 360}deg`; }).join(", ") : "#1e293b 0deg 360deg";
  return (
    <div className="flex items-center gap-4">
      <div className="relative h-32 w-32 shrink-0 rounded-full" style={{ background: `conic-gradient(${stops})`, boxShadow: "0 0 30px rgba(139,92,246,.25)" }}>
        <div className="absolute inset-[18%] flex flex-col items-center justify-center rounded-full bg-[#0f1630]"><b className="text-xl text-white">{total}</b><span className="text-[10px] text-slate-400">leads</span></div>
      </div>
      <ul className="min-w-0 space-y-1 text-xs">
        {items.slice(0, 6).map((x, i) => <li key={x.name} className="flex items-center gap-1.5 text-slate-300"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: PAL[i % PAL.length] }} />{x.name} <b className="text-white">{x.value}</b></li>)}
        {!items.length && <li className="text-slate-500">Sem leads ainda</li>}
      </ul>
    </div>
  );
}

function Bars({ items, money }: { items: { name: string; value: number }[]; money?: boolean }) {
  const max = Math.max(1, ...items.map((x) => x.value));
  if (!items.length) return <p className="py-8 text-center text-xs text-slate-500">Sem vendas nos últimos 30 dias</p>;
  return (
    <div className="flex h-36 items-end gap-2">
      {items.slice(0, 8).map((x, i) => (
        <div key={x.name} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${x.name}: ${money ? brl(x.value) : x.value}`}>
          <span className="text-[10px] font-bold text-white">{money ? brl(x.value) : x.value}</span>
          <div className="w-full rounded-t-md" style={{ height: `${Math.max(6, (x.value / max) * 100)}px`, background: `linear-gradient(180deg, ${PAL[(i + 2) % PAL.length]}, ${PAL[(i + 3) % PAL.length]}55)`, boxShadow: `0 0 14px ${PAL[(i + 2) % PAL.length]}55` }} />
          <span className="w-full truncate text-center text-[10px] text-slate-400">{x.name}</span>
        </div>
      ))}
    </div>
  );
}

type Pt = { lat: number; lng: number; w: number; label?: string; maps?: string };
// Carrega o Leaflet (mapa real, com zoom do mundo até a rua) e o plugin de mapa de calor, uma vez só
let leafletReady: Promise<any> | null = null;
function loadLeaflet(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject();
  if ((window as any).L?.heatLayer) return Promise.resolve((window as any).L);
  if (leafletReady) return leafletReady;
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(css);
  const js = (src: string) => new Promise<void>((ok, bad) => { const e = document.createElement("script"); e.src = src; e.onload = () => ok(); e.onerror = () => bad(new Error(src)); document.head.appendChild(e); });
  leafletReady = js("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js").then(() => js("https://cdn.jsdelivr.net/npm/leaflet.heat@0.2.0/dist/leaflet-heat.js")).then(() => (window as any).L);
  return leafletReady;
}
const TILES = {
  colorido: { url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", label: "Colorido", attribution: "&copy; OpenStreetMap", sub: "" },
  escuro: { url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", label: "Escuro", attribution: "&copy; Esri", sub: "" },
  satelite: { url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", label: "Satélite", attribution: "&copy; Esri", sub: "" },
} as const;

function LiveMap({ data, layer, style }: { data: Data; layer: Layer; style: keyof typeof TILES }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const tiles = useRef<any>(null);
  const over = useRef<any[]>([]);
  const [ok, setOk] = useState(true);
  useEffect(() => {
    let dead = false;
    loadLeaflet().then((L) => {
      if (dead || !box.current) return;
      if (!map.current) {
        map.current = L.map(box.current, { zoomControl: true, attributionControl: true, worldCopyJump: true, minZoom: 2 }).setView([-14.5, -52], 4);
      }
      if (tiles.current) map.current.removeLayer(tiles.current);
      tiles.current = L.tileLayer(TILES[style].url, { maxZoom: 18, attribution: TILES[style].attribution }).addTo(map.current);
      over.current.forEach((o) => map.current.removeLayer(o)); over.current = [];
      const pts: Pt[] = (data.points?.[layer] ?? []) as Pt[];
      const max = Math.max(1, ...pts.map((p) => p.w));
      if (pts.length) {
        const heat = L.heatLayer(pts.map((p) => [p.lat, p.lng, 0.35 + 0.65 * (p.w / max)]), { radius: 28, blur: 22, maxZoom: 9, minOpacity: 0.35, gradient: { 0.15: "#3b82f6", 0.35: "#22d3ee", 0.55: "#a855f7", 0.7: "#facc15", 0.85: "#f97316", 1: "#ef4444" } }).addTo(map.current);
        over.current.push(heat);
      }
      // Empresas da prospecção: clique abre o nome e o link para ver no Google Maps
      if (layer === "prospects") for (const p of pts.slice(0, 1500)) {
        const m = L.circleMarker([p.lat, p.lng], { radius: 4, color: "#0e7490", weight: 1, fillColor: "#22d3ee", fillOpacity: 0.9 }).addTo(map.current);
        m.bindPopup(`<b>${(p.label || "").replace(/</g, "&lt;")}</b><br/><a href="${p.maps}" target="_blank" rel="noreferrer">📍 Ver no Google Maps</a>`);
        over.current.push(m);
      }
      const pulse = (lat: number, lng: number, html: string, title: string) => { const m = L.marker([lat, lng], { icon: L.divIcon({ className: "", html, iconSize: [26, 26], iconAnchor: [13, 13] }), title }).addTo(map.current); m.bindPopup(title.replace(/</g, "&lt;")); over.current.push(m); };
      for (const p of (data.points?.live ?? []) as Pt[]) pulse(p.lat, p.lng, '<span class="cm-pulse"></span>', `🔴 Em atendimento: ${p.label ?? ""}`);
      for (const p of (data.points?.sales ?? []) as Pt[]) pulse(p.lat, p.lng, '<span class="cm-money">💰</span>', `💰 Venda: ${p.label ?? ""}`);
      setTimeout(() => map.current?.invalidateSize(), 50);
    }).catch(() => setOk(false));
    return () => { dead = true; };
  }, [data, layer, style]);
  useEffect(() => () => { map.current?.remove(); map.current = null; }, []);
  if (!ok) return <p className="py-16 text-center text-xs text-slate-500">Não consegui carregar o mapa agora.</p>;
  return (
    <>
      <style>{`.cm-pulse{display:block;width:14px;height:14px;margin:6px;border-radius:9999px;background:#ef4444;box-shadow:0 0 0 0 rgba(239,68,68,.7);animation:cmp 1.4s infinite}@keyframes cmp{0%{box-shadow:0 0 0 0 rgba(239,68,68,.7)}70%{box-shadow:0 0 0 16px rgba(239,68,68,0)}100%{box-shadow:0 0 0 0 rgba(239,68,68,0)}}.cm-money{font-size:20px;animation:cmm 1.2s infinite}@keyframes cmm{50%{opacity:.25}}`}</style>
      <div ref={box} className="h-[460px] w-full overflow-hidden rounded-xl border border-white/10" />
    </>
  );
}

export function CommandMap() {
  const [data, setData] = useState<Data | null>(null);
  const [layer, setLayer] = useState<Layer>("leads");
  const [sel, setSel] = useState("");
  // Automático: de dia (6h às 18h) o mapa fica claro, à noite fica escuro
  const [style, setStyle] = useState<keyof typeof TILES | "auto">("auto");
  const isDay = () => { const h = new Date().getHours(); return h >= 6 && h < 18; };
  const [day, setDay] = useState(isDay());
  useEffect(() => { const t = setInterval(() => setDay(isDay()), 60_000); return () => clearInterval(t); }, []);
  const tile: keyof typeof TILES = style === "auto" ? (day ? "colorido" : "escuro") : style;
  useEffect(() => {
    const load = () => apiFetch<Data>("/api/dashboard/live-map").then(setData).catch(() => {});
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);
  const layers = useMemo(() => LAYERS.filter((l) => l.id !== "clients" || data?.master), [data?.master]);
  if (!data) return <div className="h-64 animate-pulse rounded-3xl bg-[#0c1226]" />;
  const st = sel ? data.states[sel] : null;
  const conv = st && st.leads ? Math.round((st.sales / st.leads) * 100) : 0;
  return (
    <section className="rounded-3xl border border-white/10 bg-[radial-gradient(ellipse_at_top_left,#1b1f4b_0%,#0a0f22_55%,#070b18_100%)] p-4 text-slate-200 shadow-2xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-white"><span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" /></span>Ao vivo · últimos 30 dias</div>
        <div className="flex flex-wrap gap-4 text-xs">
          <span><b className="text-lg text-violet-300">{data.totals.leads}</b> leads</span>
          <span><b className="text-lg text-red-400">{data.totals.live}</b> em atendimento</span>
          <span><b className="text-lg text-emerald-400">{data.totals.sales}</b> vendas</span>
          <span><b className="text-lg text-amber-300">{brl(data.totals.revenue)}</b></span>
        </div>
      </div>
      <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Leads e faturamento por dia">
          <Wave days={data.days} />
          <div className="mt-1 flex gap-4 text-[11px] text-slate-400"><span className="flex items-center gap-1"><span className="h-2 w-4 rounded bg-gradient-to-r from-violet-600 to-cyan-400" />Leads</span><span className="flex items-center gap-1"><span className="h-2 w-4 rounded bg-gradient-to-r from-purple-500 via-orange-500 to-yellow-400" />Faturamento</span></div>
        </Panel>
        <div className="grid gap-3">
          <Panel title="De onde vêm os leads"><Donut items={data.sources} /></Panel>
          <Panel title="Vendas por plano"><Bars items={data.plans} money /></Panel>
        </div>
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Mapa em tempo real">
          <div className="mb-2 flex flex-wrap items-center gap-1">
            {layers.map((l) => <button key={l.id} onClick={() => setLayer(l.id)} className="rounded-full border px-2.5 py-1 text-[11px] font-semibold transition" style={layer === l.id ? { background: l.color, borderColor: l.color, color: "#0a0f22" } : { borderColor: "rgba(255,255,255,.12)", color: "#cbd5e1" }}>{l.label}</button>)}
            <span className="ml-auto flex gap-1">{(["auto", ...Object.keys(TILES)] as (keyof typeof TILES | "auto")[]).map((k) => <button key={k} onClick={() => setStyle(k)} className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${style === k ? "bg-white text-[#0a0f22]" : "text-slate-300"}`}>{k === "auto" ? `Automático ${day ? "☀️" : "🌙"}` : TILES[k].label}</button>)}</span>
          </div>
          <LiveMap data={data} layer={layer} style={tile} />
          <div className="mt-2 flex flex-wrap gap-1">
            {Object.entries(data.states).map(([uf, v]) => [uf, (v as any)[layer] as number] as const).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([uf, v]) => (
              <button key={uf} onClick={() => setSel(uf === sel ? "" : uf)} className={`rounded-lg border px-2 py-1 text-[11px] ${sel === uf ? "border-white bg-white/10 text-white" : "border-white/10 text-slate-300"}`}>{uf} · <b>{layer === "revenue" ? brl(v) : v}</b></button>
            ))}
          </div>
          <p className="mt-1 text-[10px] text-slate-500">Mapa de calor pela cidade do DDD (ou o endereço exato da empresa, quando veio do Google Maps). <span className="text-red-400">●</span> atendimento agora · 💰 venda nas últimas 6 h · na Prospecção, clique no ponto para abrir a empresa no Google Maps.</p>
        </Panel>
        <div className="grid gap-3">
          {st ? (
            <Panel title={`${NAME[sel]} (${sel})`}>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[["Leads", st.leads, "#a78bfa"], ["Ao vivo", st.live, "#f87171"], ["Vendas", st.sales, "#4ade80"], ["Faturamento", brl(st.revenue), "#fcd34d"], ["Prospecção", st.prospects, "#67e8f9"], ["Afiliados", st.affiliates, "#fb923c"], ...(data.master ? [["Clientes", st.clients, "#fde047"]] : []), ["Conversão", `${conv}%`, "#f0abfc"]].map(([l, v, c]) => (
                  <div key={String(l)} className="rounded-xl bg-white/5 p-2"><div className="text-[10px] uppercase text-slate-400">{l}</div><b className="text-base" style={{ color: String(c) }}>{v}</b></div>
                ))}
              </div>
            </Panel>
          ) : (
            <Panel title="Atendimentos agora">
              {!data.live.length ? <p className="text-xs text-slate-500">Ninguém conversando nos últimos 10 minutos.</p> : (
                <ul className="max-h-40 space-y-1 overflow-y-auto text-xs">{data.live.map((l) => <li key={l.id} className="flex items-center gap-2"><span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-red-500" /><span className="truncate text-white">{l.name}</span><span className="ml-auto shrink-0 text-slate-400">{l.uf || "—"} · {l.channel}</span></li>)}</ul>
              )}
            </Panel>
          )}
          <Panel title="Ranking de vendas (30 dias)">
            {!data.ranking.length ? <p className="text-xs text-slate-500">Sem vendas ainda.</p> : (
              <ul className="space-y-2">
                {data.ranking.map((r, i) => { const max = data.ranking[0].value || 1; return (
                  <li key={r.name} className="text-xs">
                    <div className="mb-0.5 flex justify-between"><span className="truncate text-slate-300">{r.name}</span><b className="text-white">{brl(r.value)}</b></div>
                    <div className="h-2 rounded-full bg-white/5"><div className="h-2 rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: `linear-gradient(90deg, ${PAL[i % PAL.length]}, ${PAL[(i + 1) % PAL.length]})` }} /></div>
                  </li>
                ); })}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </section>
  );
}
