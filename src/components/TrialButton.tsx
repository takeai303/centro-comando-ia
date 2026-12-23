"use client";
// Botão da oferta de entrada (R$ 29,90 no 1º mês): grande, pulsando e com brilho (páginas de venda e de planos)
import { PROMO, perDay } from "@/lib/modules";
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function TrialButton({ className = "", gw = "kiwify" }: { className?: string; gw?: "kiwify" | "ticto" }) {
  const path = gw === "ticto" ? `${PROMO.path}?gw=ticto` : PROMO.path;
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <style>{`@keyframes trialPulse{0%,100%{transform:scale(1);box-shadow:0 0 0 0 rgba(16,185,129,.65)}50%{transform:scale(1.06);box-shadow:0 0 0 16px rgba(16,185,129,0)}}@keyframes trialShine{0%{left:-60%}60%,100%{left:130%}}`}</style>
      <a
        href={path}
        onClick={(e) => { const q = new URLSearchParams(window.location.search); const keep = new URLSearchParams(); for (const k of ["ref", "setor", "utm_source", "utm_campaign"]) { const v = q.get(k); if (v) keep.set(k, v); } if (keep.size) { e.preventDefault(); if (gw === "ticto") keep.set("gw", "ticto"); window.location.href = `${PROMO.path}?${keep.toString()}`; } }}
        style={{ animation: "trialPulse 1.6s ease-in-out infinite" }}
        className="relative inline-flex items-center gap-3 overflow-hidden rounded-full bg-gradient-to-r from-emerald-500 to-green-600 px-8 py-4 text-lg font-black uppercase tracking-wide text-white shadow-xl md:px-12 md:py-5 md:text-2xl"
      >
        <span aria-hidden className="pointer-events-none absolute top-0 h-full w-1/3 -skew-x-12 bg-white/35" style={{ animation: "trialShine 2.4s ease-in-out infinite" }} />
        <span className="relative text-2xl md:text-3xl">🎁</span>
        <span className="relative">Comece por {brl(PROMO.first)} no 1º mês</span>
      </a>
      <p className="mt-3 text-center text-sm font-semibold text-slate-600">Plano Autônomo com a IA já ligada: você só conecta seu WhatsApp. Depois {brl(PROMO.then)}/mês, sem fidelidade.</p>
      <p className="mt-1 text-center text-base font-black text-[#5b21b6]">Dá {brl(perDay(PROMO.then))} por dia: menos que um hambúrguer</p>
    </div>
  );
}
