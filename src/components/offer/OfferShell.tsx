// Páginas depois da compra (upsell, downsell e obrigado) no mesmo visual do site oficial
import { Check, ShieldCheck } from "lucide-react";
import { ScalaLogo } from "@/components/Brand";

export const GRAD = "bg-gradient-to-r from-[#22c55e] to-[#38bdf8]";
export const TEXT_GRAD = "bg-gradient-to-r from-[#16a34a] via-[#22c55e] to-[#0ea5e9] bg-clip-text text-transparent";

export function OfferShell({ step, children }: { step: 1 | 2 | 3; children: React.ReactNode }) {
  const steps = ["Compra aprovada", "Oferta especial", "Acesso liberado"];
  return (
    <main className="min-h-screen bg-white text-[#0b2342]" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      <div className={`${GRAD} px-4 py-2.5 text-center text-sm font-bold text-white`}>
        {step === 3 ? "🎉 Tudo certo! Seu acesso está liberado" : "✅ Pagamento aprovado! Não feche esta página: o seu pedido ainda não terminou"}
      </div>
      <header className="border-b border-slate-100">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <ScalaLogo className="h-12" variant="light" />
          <ol className="hidden items-center gap-2 text-xs font-semibold sm:flex">
            {steps.map((s, i) => (
              <li key={s} className="flex items-center gap-2">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black ${i + 1 <= step ? `${GRAD} text-white` : "bg-slate-100 text-slate-400"}`}>{i + 1 < step ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
                <span className={i + 1 <= step ? "text-[#0b2342]" : "text-slate-400"}>{s}</span>
                {i < 2 && <span className="h-px w-6 bg-slate-200" />}
              </li>
            ))}
          </ol>
        </div>
      </header>
      <div className="bg-gradient-to-b from-emerald-50 via-white to-white">{children}</div>
      <footer className="border-t border-slate-100 py-6 text-center text-xs text-slate-400">Scala AI · Pagamento processado com segurança pela PerfectPay</footer>
    </main>
  );
}

export function Guarantee() {
  return (
    <div className="mx-auto mt-12 flex max-w-3xl flex-col items-center gap-6 rounded-3xl border-2 border-[#22c55e]/40 bg-white p-6 text-center shadow-[0_20px_60px_rgba(22,163,74,0.12)] md:flex-row md:text-left">
      <img src="/brand/garantia-7-dias.jpg" alt="7 dias de garantia" className="w-48 shrink-0" />
      <div>
        <h3 className="flex items-center justify-center gap-2 text-xl font-black md:justify-start"><ShieldCheck className="h-6 w-6 text-[#16a34a]" /> Risco zero: 7 dias de garantia</h3>
        <p className="mt-2 text-sm text-slate-600">Use o plano completo por 7 dias. Se não fizer sentido para você, pede o reembolso e devolvemos 100% do valor, sem perguntas e sem burocracia.</p>
      </div>
    </div>
  );
}
