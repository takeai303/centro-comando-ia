"use client";
// Centro de Comando ao vivo: onda de leads e vendas, rosca de origens, barras por plano, ranking e
// mapa do Brasil em tempo real (leads, atendimentos ao vivo, vendas, prospecção, clientes e afiliados por estado).
import { useEffect, useMemo, useState } from "react";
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
};

const PAL = ["#8b5cf6", "#3b82f6", "#22d3ee", "#f97316", "#facc15", "#ec4899", "#22c55e", "#a855f7"];
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: v >= 1000 ? 0 : 2 });

// Posição de cada estado no mapa em colmeia (aproximação da geografia do Brasil)
const HEX: Record<string, [number, number]> = {
  RR: [3, 0], AP: [5, 0],
  AM: [2, 1], PA: [4, 1], MA: [6, 1], CE: [7, 1], RN: [8, 1],
  AC: [1, 2], RO: [2, 2], MT: [3, 2], TO: [5, 2], PI: [6, 2], PE: [7, 2], PB: [8, 2],
  MS: [3, 3], GO: [4, 3], DF: [5, 3], BA: [6, 3], SE: [7, 3], AL: [8, 3],
  PR: [3, 4], SP: [4, 4], MG: [5, 4], ES: [6, 4],
  SC: [3, 5], RJ: [5, 5],
  RS: [3, 6],
};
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

function BrazilMap({ data, layer, sel, onSel }: { data: Data; layer: Layer; sel: string; onSel: (uf: string) => void }) {
  const color = LAYERS.find((l) => l.id === layer)!.color;
  const val = (uf: string) => (data.states[uf]?.[layer] as number) ?? 0;
  const max = Math.max(1, ...Object.keys(HEX).map(val));
  const R = 26, w = R * Math.sqrt(3), h = R * 1.5;
  const pos = (uf: string) => { const [c, r] = HEX[uf]; return [w / 2 + 8 + c * w + (r % 2 ? w / 2 : 0), R + 8 + r * h]; };
  const hex = (x: number, y: number) => Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 180) * (60 * i - 30); return `${x + (R - 2) * Math.cos(a)},${y + (R - 2) * Math.sin(a)}`; }).join(" ");
  const sales = new Set(data.recentSales.map((s) => s.uf));
  return (
    <svg viewBox={`0 0 ${w * 9.6 + 16} ${h * 6 + 2 * R + 16}`} className="mx-auto w-full max-w-[560px]">
      <defs><filter id="cmGlow"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
      {Object.keys(HEX).map((uf) => {
        const [x, y] = pos(uf); const v = val(uf); const t = v / max;
        return (
          <g key={uf} onClick={() => onSel(uf)} className="cursor-pointer">
            <polygon points={hex(x, y)} fill={v ? color : "#1a2342"} fillOpacity={v ? 0.25 + t * 0.75 : 1} stroke={sel === uf ? "#fff" : v ? color : "#26304f"} strokeWidth={sel === uf ? 2.5 : 1.2} filter={v && t > 0.5 ? "url(#cmGlow)" : undefined} />
            <text x={x} y={y - 2} textAnchor="middle" className="select-none" fontSize="11" fontWeight="800" fill={v ? "#fff" : "#64748b"}>{uf}</text>
            <text x={x} y={y + 11} textAnchor="middle" className="select-none" fontSize="9" fill={v ? "#e2e8f0" : "#475569"}>{layer === "revenue" ? (v ? brl(v).replace(/,\d+$/, "") : "") : v || ""}</text>
            {data.states[uf]?.live > 0 && <circle cx={x + R * 0.55} cy={y - R * 0.55} r="4" fill="#ef4444"><animate attributeName="r" values="3;7;3" dur="1.4s" repeatCount="indefinite" /><animate attributeName="opacity" values="1;.35;1" dur="1.4s" repeatCount="indefinite" /></circle>}
            {sales.has(uf) && <text x={x - R * 0.55} y={y - R * 0.4} fontSize="12">💰<animate attributeName="opacity" values="1;.2;1" dur="1.2s" repeatCount="indefinite" /></text>}
          </g>
        );
      })}
    </svg>
  );
}

export function CommandMap() {
  const [data, setData] = useState<Data | null>(null);
  const [layer, setLayer] = useState<Layer>("leads");
  const [sel, setSel] = useState("");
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
        <Panel title="Mapa do Brasil em tempo real">
          <div className="mb-2 flex flex-wrap gap-1">
            {layers.map((l) => <button key={l.id} onClick={() => setLayer(l.id)} className="rounded-full border px-2.5 py-1 text-[11px] font-semibold transition" style={layer === l.id ? { background: l.color, borderColor: l.color, color: "#0a0f22" } : { borderColor: "rgba(255,255,255,.12)", color: "#cbd5e1" }}>{l.label}</button>)}
          </div>
          <BrazilMap data={data} layer={layer} sel={sel} onSel={(uf) => setSel(uf === sel ? "" : uf)} />
          <p className="mt-1 text-center text-[10px] text-slate-500">Pelo DDD do telefone. <span className="text-red-400">●</span> atendimento agora · 💰 venda nas últimas 6 h · clique num estado</p>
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
