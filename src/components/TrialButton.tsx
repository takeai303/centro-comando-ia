"use client";
// Botão "Teste 7 dias grátis": grande, pulsando e com brilho para chamar atenção (páginas de venda e de planos)
export function TrialButton({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <style>{`@keyframes trialPulse{0%,100%{transform:scale(1);box-shadow:0 0 0 0 rgba(16,185,129,.65)}50%{transform:scale(1.06);box-shadow:0 0 0 16px rgba(16,185,129,0)}}@keyframes trialShine{0%{left:-60%}60%,100%{left:130%}}`}</style>
      <a
        href="/teste-gratis"
        onClick={(e) => { const r = new URLSearchParams(window.location.search).get("ref"); if (r) { e.preventDefault(); window.location.href = `/teste-gratis?ref=${encodeURIComponent(r)}`; } }}
        style={{ animation: "trialPulse 1.6s ease-in-out infinite" }}
        className="relative inline-flex items-center gap-3 overflow-hidden rounded-full bg-gradient-to-r from-emerald-500 to-green-600 px-8 py-4 text-lg font-black uppercase tracking-wide text-white shadow-xl md:px-12 md:py-5 md:text-2xl"
      >
        <span aria-hidden className="pointer-events-none absolute top-0 h-full w-1/3 -skew-x-12 bg-white/35" style={{ animation: "trialShine 2.4s ease-in-out infinite" }} />
        <span className="relative text-2xl md:text-3xl">🎁</span>
        <span className="relative">Testar 7 dias grátis</span>
      </a>
      <p className="mt-3 text-center text-sm font-semibold text-slate-600">IA já ligada com a nossa chave: você só conecta seu WhatsApp. Nada é cobrado hoje.</p>
    </div>
  );
}
