"use client";
// Preço "girando" (efeito de rolo/odômetro): começa num valor maior e os números rodam até o preço de verdade
// quando a pessoa chega na oferta. Respeita quem desligou animações no celular.
import { useEffect, useRef, useState } from "react";

const DIG = "0123456789";
const fmtInt = (n: number) => Math.floor(n).toString();
const cents = (n: number) => Math.round((n - Math.floor(n)) * 100).toString().padStart(2, "0");

// Um rolo de dígito: 3 voltas de 0 a 9 + uma casa vazia (para os dígitos que somem, ex.: 3.997 → 29)
function Reel({ from, to, delay, run, cls = "" }: { from: string; to: string; delay: number; run: boolean; cls?: string }) {
  const cells = [...DIG, ...DIG, ...DIG, " "];
  const idx = (c: string, turn: number) => (c === " " ? 30 : turn * 10 + Number(c));
  const pos = run ? idx(to, 2) : idx(from, 0);
  const blank = to === " ";
  return (
    <span className="relative inline-block overflow-hidden align-top" style={{ height: "1em", lineHeight: "1em", width: run && blank ? 0 : "0.62em", transition: `width .4s ease ${delay + 1.6}s` }}>
      <span className="absolute left-0 top-0 flex flex-col items-center" style={{ transform: `translateY(${-pos}em)`, transition: run ? `transform 1.6s cubic-bezier(.2,.9,.25,1) ${delay}s` : "none", width: "0.62em" }}>
        {cells.map((c, i) => <span key={i} className={cls} style={{ height: "1em", display: "block" }}>{c === " " ? "\u00a0" : c}</span>)}
      </span>
    </span>
  );
}

export function RollingPrice({ from, to, prefix = "R$", className = "", centsClassName = "", prefixClassName = "", showCents = true, digitClassName = "" }: { from: number; to: number; prefix?: string; className?: string; centsClassName?: string; prefixClassName?: string; showCents?: boolean; digitClassName?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [run, setRun] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setRun(true); setDone(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setTimeout(() => setRun(true), 150); setTimeout(() => setDone(true), 2300); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(el); return () => io.disconnect();
  }, []);
  const fi = fmtInt(from), ti = fmtInt(to);
  const n = Math.max(fi.length, ti.length);
  const F = fi.padStart(n, " "), T = ti.padStart(n, " ");
  const fc = cents(from), tc = cents(to);
  // ponto de milhar: aparece enquanto o valor maior roda e some se o preço final não tiver milhar
  const dotAt = n > 3 ? n - 3 : -1;
  const finalHasDot = ti.length > 3;
  const label = `${prefix} ${to.toLocaleString("pt-BR", { minimumFractionDigits: showCents ? 2 : 0, maximumFractionDigits: 2 })}`;
  return (
    <span ref={ref} aria-label={label} className={`relative inline-flex items-start whitespace-nowrap ${className}`}>
      {prefix && <span aria-hidden className={`mr-1 ${digitClassName} ${prefixClassName}`}>{prefix}</span>}
      <span aria-hidden className="inline-flex">
        {T.split("").map((c, i) => (
          <span key={i} className="inline-flex">
            {i === dotAt && <span className={`inline-block overflow-hidden ${digitClassName}`} style={{ width: run && !finalHasDot ? 0 : "0.3em", transition: "width .4s ease 1.7s" }}>.</span>}
            <Reel from={F[i] === " " ? "0" : F[i]} to={c} delay={i * 0.12} run={run} cls={digitClassName} />
          </span>
        ))}
      </span>
      {showCents && <span aria-hidden className={`inline-flex ${centsClassName}`}><span className={digitClassName}>,</span><Reel from={fc[0]} to={tc[0]} delay={0.5} run={run} cls={digitClassName} /><Reel from={fc[1]} to={tc[1]} delay={0.6} run={run} cls={digitClassName} /></span>}
      <span aria-hidden className="pointer-events-none absolute -inset-x-4 -inset-y-2 rounded-[50%] border-2 border-current opacity-0" style={done ? { animation: "rpGlow 1.2s ease-out 1" } : undefined} />
      <style>{`@keyframes rpGlow{0%{opacity:.0;transform:scale(.8)}30%{opacity:.6}100%{opacity:0;transform:scale(1.25)}}`}</style>
    </span>
  );
}
