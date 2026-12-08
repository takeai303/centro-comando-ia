"use client";
// Faturamento: cartão compacto azul-marinho, barras em degradê azul-petróleo → verde, linha de tendência com seta
// e seletor de período (12 meses, cada ano, todo o período).
import { useEffect, useId, useRef, useState } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { brl } from "@/lib/format";
import { apiFetch } from "@/components/ui";
import { useHideValues } from "@/components/Money";

type Point = { key: string; label: string; value: number };

const short = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(".", ",")} mi` : v >= 1e3 ? `${(v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(".", ",")} mil` : v.toFixed(0)).replace(",0 ", " ");

export function RevenueGrowth({ data, title = "Faturamento" }: { data: Point[]; title?: string; compact?: boolean }) {
  const id = useId().replace(/:/g, "");
  const [hidden] = useHideValues();
  const [period, setPeriod] = useState("12m");
  const [pts, setPts] = useState<Point[]>(data);
  const [years, setYears] = useState<number[]>([new Date().getFullYear(), new Date().getFullYear() - 1]);
  const [loading, setLoading] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(600);

  useEffect(() => { if (period === "12m") setPts(data); }, [data, period]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  useEffect(() => { apiFetch<{ years: number[] }>("/api/finance/revenue?period=12m").then((r) => r.years?.length && setYears(r.years)).catch(() => null); }, []);
  async function choose(p: string) {
    setPeriod(p); setLoading(true);
    try { const r = await apiFetch<{ points: Point[]; years: number[] }>(`/api/finance/revenue?period=${encodeURIComponent(p)}`); setPts(r.points); if (r.years?.length) setYears(r.years); }
    catch { /* mantém o anterior */ } finally { setLoading(false); }
  }

  const total = pts.reduce((s, p) => s + p.value, 0);
  const cur = pts[pts.length - 1]?.value ?? 0;
  const prev = pts[pts.length - 2]?.value ?? 0;
  const growth = prev > 0 ? ((cur - prev) / prev) * 100 : null;
  const best = Math.max(...pts.map((p) => p.value), 0);
  const unit = period === "tudo" ? "ano" : "mês";

  const H = 150, L = 38, R = 10, T = 12, B = 20;
  const raw = Math.max(best, 1) / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag;
  const top = step * Math.max(3, Math.ceil((best * 1.1) / step));
  const n = Math.round(top / step);
  const cw = (W - L - R) / Math.max(pts.length, 1);
  const bw = Math.min(26, cw * 0.55);
  const x = (i: number) => L + cw * i + cw / 2;
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const line = pts.map((p, i) => [x(i), y(p.value)] as const);
  const path = line.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(1)},${b.toFixed(1)}`).join(" ");
  const [ax, ay] = line[line.length - 1] ?? [0, 0];
  const [bx, by] = line[line.length - 2] ?? [ax - 10, ay];
  const ang = Math.atan2(ay - by, ax - bx);
  const tip = (d: number, o: number) => `${(ax + Math.cos(ang + o) * d).toFixed(1)},${(ay + Math.sin(ang + o) * d).toFixed(1)}`;

  const chip = (p: string, label: string) => (
    <button key={p} onClick={() => choose(p)} className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${period === p ? "bg-[#22e58f] text-[#06231a]" : "bg-white/10 text-white/70 hover:bg-white/20"}`}>{label}</button>
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-[#1b3a5c] bg-[radial-gradient(120%_100%_at_0%_0%,#0f2a4a_0%,#0a1a30_55%,#07121f_100%)] p-4 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#7fd6e6]">{title}</div>
            <div className="text-xl font-black leading-tight">{hidden ? "R$ •••••" : brl(total)}</div>
          </div>
          {growth !== null && (
            <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${growth >= 0 ? "bg-[#22e58f]/15 text-[#2bff88]" : "bg-red-500/15 text-red-300"}`}>
              {growth >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}{growth >= 0 ? "+" : ""}{growth.toFixed(0)}% vs {unit} anterior
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          {chip("12m", "12 meses")}
          {years.slice(0, 4).map((yy) => chip(`ano:${yy}`, String(yy)))}
          {chip("tudo", "Todo o período")}
        </div>
      </div>
      <div ref={box} className={`mt-2 transition-opacity ${loading ? "opacity-40" : ""}`}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block max-w-full" role="img" aria-label={`${title}: gráfico do período`}>
          <defs>
            <linearGradient id={`bar${id}`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#0b4f6c" /><stop offset=".55" stopColor="#0e8fa8" /><stop offset="1" stopColor="#22e58f" /></linearGradient>
            <linearGradient id={`ln${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0e8fa8" /><stop offset="1" stopColor="#2bff88" /></linearGradient>
            <filter id={`gl${id}`} x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          {Array.from({ length: n + 1 }, (_, k) => top * (k / n)).map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#fff" strokeOpacity=".07" strokeDasharray="3 5" />
              <text x={L - 5} y={y(v) + 3} textAnchor="end" fontSize="9" fill="#fff" fillOpacity=".45">{hidden ? "•••" : short(v)}</text>
            </g>
          ))}
          {pts.map((p, i) => {
            const h = H - B - y(p.value);
            return (
              <g key={p.key}>
                {p.value > 0 && (
                  <rect x={x(i) - bw / 2} y={H - B - h} width={bw} height={h} rx="4" fill={`url(#bar${id})`} opacity={i === pts.length - 1 ? 1 : 0.85}>
                    <title>{`${p.label}: ${hidden ? "oculto" : brl(p.value)}`}</title>
                  </rect>
                )}
                <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="9.5" fill="#fff" fillOpacity={i === pts.length - 1 ? 0.95 : 0.5} fontWeight={i === pts.length - 1 ? 700 : 400}>{p.label}</text>
              </g>
            );
          })}
          {pts.length > 1 && total > 0 && (
            <g filter={`url(#gl${id})`}>
              <path d={path} fill="none" stroke={`url(#ln${id})`} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              <polygon points={`${tip(6, 0)} ${tip(7, 2.5)} ${tip(7, -2.5)}`} fill="#2bff88" />
              {line.map(([a, b], i) => <circle key={i} cx={a} cy={b} r={i === line.length - 1 ? 3 : 1.8} fill={i === line.length - 1 ? "#2bff88" : "#7fe9c0"} />)}
            </g>
          )}
        </svg>
      </div>
      {!total && !loading && <p className="text-center text-[11px] text-white/50">Nenhum pagamento recebido neste período.</p>}
    </div>
  );
}
