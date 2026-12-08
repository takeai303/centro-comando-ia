"use client";
// Gráfico de faturamento (12 meses): cartão azul-marinho, barras em degradê azul-petróleo → verde e linha de tendência com seta
import { useId } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { brl } from "@/lib/format";
import { useHideValues } from "@/components/Money";

type Point = { key: string; label: string; value: number };

const short = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(".", ",")} mi` : v >= 1e3 ? `${(v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(".", ",")} mil` : v.toFixed(0)).replace(",0 ", " ");

export function RevenueGrowth({ data, title = "Faturamento", compact }: { data: Point[]; title?: string; compact?: boolean }) {
  const id = useId().replace(/:/g, "");
  const [hidden] = useHideValues();
  const pts = data.length ? data : [];
  const total = pts.reduce((s, p) => s + p.value, 0);
  const cur = pts[pts.length - 1]?.value ?? 0;
  const prev = pts[pts.length - 2]?.value ?? 0;
  const growth = prev > 0 ? ((cur - prev) / prev) * 100 : cur > 0 ? 100 : 0;
  const best = Math.max(...pts.map((p) => p.value), 0);

  const W = 640, H = compact ? 230 : 280, L = 46, R = 16, T = 24, B = 30;
  // Escala "redonda" (ex.: 0, 2 mil, 4 mil, 6 mil, 8 mil)
  const raw = Math.max(best, 1) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag;
  const top = step * Math.max(4, Math.ceil((best * 1.12) / step));
  const max = top;
  const cw = (W - L - R) / Math.max(pts.length, 1);
  const bw = Math.min(30, cw * 0.58);
  const x = (i: number) => L + cw * i + cw / 2;
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const line = pts.map((p, i) => [x(i), y(p.value) - 8] as const);
  const path = line.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(1)},${b.toFixed(1)}`).join(" ");
  const [ax, ay] = line[line.length - 1] ?? [0, 0];
  const [bx, by] = line[line.length - 2] ?? [ax - 10, ay];
  const ang = Math.atan2(ay - by, ax - bx);
  const head = (d: number, o: number) => `${(ax + Math.cos(ang + o) * d).toFixed(1)},${(ay + Math.sin(ang + o) * d).toFixed(1)}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#1b3a5c] bg-[radial-gradient(120%_100%_at_0%_0%,#0f2a4a_0%,#0a1a30_55%,#07121f_100%)] p-4 text-white shadow-[0_20px_50px_-20px_rgba(14,143,168,.45)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-[#7fd6e6]">{title} · 12 meses</div>
          <div className="mt-1 text-2xl font-black">{hidden ? "R$ •••••" : brl(total)}</div>
          <div className="text-[11px] text-white/55">Este mês: {hidden ? "R$ •••" : brl(cur)} · melhor mês: {hidden ? "R$ •••" : brl(best)}</div>
        </div>
        <span className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${growth >= 0 ? "bg-[#22e58f]/15 text-[#2bff88]" : "bg-red-500/15 text-red-300"}`}>
          {growth >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
          {growth >= 0 ? "+" : ""}{growth.toFixed(0)}% vs mês anterior
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={`${title} dos últimos 12 meses`}>
        <defs>
          <linearGradient id={`bar${id}`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#0b4f6c" /><stop offset=".55" stopColor="#0e8fa8" /><stop offset="1" stopColor="#22e58f" /></linearGradient>
          <linearGradient id={`ln${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0e8fa8" /><stop offset="1" stopColor="#2bff88" /></linearGradient>
          <filter id={`gl${id}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {Array.from({ length: Math.round(top / step) + 1 }, (_, k) => k / Math.round(top / step)).map((f) => {
          const v = top * f;
          return (
            <g key={f}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#ffffff" strokeOpacity=".07" strokeDasharray="3 5" />
              <text x={L - 6} y={y(v) + 3} textAnchor="end" fontSize="10" fill="#ffffff" fillOpacity=".45">{hidden ? "•••" : short(v)}</text>
            </g>
          );
        })}
        {pts.map((p, i) => {
          const h = Math.max(2, H - B - y(p.value));
          return (
            <g key={p.key}>
              <rect x={x(i) - bw / 2} y={H - B - h} width={bw} height={h} rx="5" fill={`url(#bar${id})`} opacity={i === pts.length - 1 ? 1 : 0.85}>
                <title>{`${p.label}: ${hidden ? "oculto" : brl(p.value)}`}</title>
              </rect>
              <text x={x(i)} y={H - 10} textAnchor="middle" fontSize="10.5" fill="#ffffff" fillOpacity={i === pts.length - 1 ? 0.95 : 0.55} fontWeight={i === pts.length - 1 ? 700 : 400}>{p.label}</text>
            </g>
          );
        })}
        {pts.length > 1 && (
          <g filter={`url(#gl${id})`}>
            <path d={path} fill="none" stroke={`url(#ln${id})`} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
            <polygon points={`${(ax + Math.cos(ang) * 7).toFixed(1)},${(ay + Math.sin(ang) * 7).toFixed(1)} ${head(9, 2.5)} ${head(9, -2.5)}`} fill="#2bff88" />
            {line.map(([a, b], i) => <circle key={i} cx={a} cy={b} r={i === line.length - 1 ? 4 : 2.5} fill={i === line.length - 1 ? "#2bff88" : "#7fe9c0"} />)}
          </g>
        )}
      </svg>
      {!total && <p className="-mt-1 text-center text-[11px] text-white/50">Os pagamentos recebidos no Asaas aparecem aqui mês a mês.</p>}
    </div>
  );
}
