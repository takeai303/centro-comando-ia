// Páginas depois da compra (upsell, downsell e obrigado): mesmo visual premium da página de oferta
import { Check, ShieldCheck } from "lucide-react";

export const GRAD = "bg-gradient-to-r from-[#6d4ce0] to-[#38bdf8]";
export const TEXT_GRAD = "bg-gradient-to-r from-[#5b21b6] via-[#6d4ce0] to-[#0ea5e9] bg-clip-text text-transparent";
export const TEXT_GRAD_DARK = "bg-gradient-to-r from-[#c4b5fd] to-[#7dd3fc] bg-clip-text text-transparent";
export const CTA = "inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 font-black text-white shadow-[0_18px_40px_-12px_rgba(16,185,129,.7)] transition hover:-translate-y-0.5";

export function OfferShell({ step, children }: { step: 1 | 2 | 3; children: React.ReactNode }) {
  const steps = ["Compra aprovada", "Oferta especial", "Acesso liberado"];
  return (
    <main className="min-h-screen bg-[#f6f4ff] text-[#0b1530] antialiased" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      <div className="bg-gradient-to-r from-emerald-500 to-green-600 px-4 py-2.5 text-center text-sm font-bold text-white">
        {step === 3 ? "🎉 Tudo certo! Seu acesso está liberado" : "✅ Pagamento aprovado! Não feche esta página: o seu pedido ainda não terminou"}
      </div>
      <header className="bg-[#070b1f]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <img src="/brand/scala-logo-dark.png" alt="Scala AI" className="h-11 w-auto" />
          <ol className="hidden items-center gap-2 text-xs font-semibold sm:flex">
            {steps.map((s, i) => (
              <li key={s} className="flex items-center gap-2">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black ${i + 1 <= step ? `${GRAD} text-white` : "bg-white/10 text-white/40"}`}>{i + 1 < step ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
                <span className={i + 1 <= step ? "text-white" : "text-white/40"}>{s}</span>
                {i < 2 && <span className="h-px w-6 bg-white/15" />}
              </li>
            ))}
          </ol>
        </div>
      </header>
      {children}
      <footer className="bg-[#050816] py-8 text-center text-xs text-white/40">Scala AI · Pagamento processado com segurança</footer>
    </main>
  );
}

// Topo escuro com brilhos suaves (sem grade nem riscos)
export function DarkHero({ children }: { children: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-[#070b1f] text-white">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-[#6d4ce0]/35 blur-[120px]" />
      <div className="pointer-events-none absolute -right-40 top-1/3 h-[480px] w-[480px] rounded-full bg-[#3b82f6]/25 blur-[120px]" />
      <div className="relative mx-auto max-w-5xl px-4 pb-16 pt-12 text-center md:pb-20 md:pt-16">{children}</div>
    </section>
  );
}

export function Pill({ children, tone = "violet" }: { children: React.ReactNode; tone?: "violet" | "red" | "amber" }) {
  const c = tone === "red" ? "bg-red-500/15 text-red-300 ring-red-400/30" : tone === "amber" ? "bg-amber-400/15 text-amber-200 ring-amber-300/30" : "bg-white/10 text-[#c4b5fd] ring-white/15";
  return <span className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.18em] ring-1 ${c}`}>{children}</span>;
}

// Valor por dia em destaque, no topo escuro
export function DayCard({ value, text, note }: { value: string; text: React.ReactNode; note: string }) {
  return (
    <div className="mx-auto mt-10 max-w-2xl rounded-[28px] bg-white/[0.06] p-7 text-center ring-1 ring-white/10 backdrop-blur">
      <p className="text-[11px] font-black uppercase tracking-[0.2em] text-white/60">Faça a conta por dia</p>
      <p className={`mt-2 text-5xl font-black md:text-6xl ${TEXT_GRAD_DARK}`}>{value}<span className="text-xl md:text-2xl"> por dia</span></p>
      <p className="mx-auto mt-3 max-w-lg font-semibold text-white/85">{text}</p>
      <p className="mt-2 text-xs text-white/45">{note}</p>
    </div>
  );
}

export function Guarantee() {
  return (
    <div className="mx-auto mt-12 flex max-w-3xl flex-col items-center gap-6 rounded-[28px] bg-white p-7 text-center shadow-[0_30px_80px_-35px_rgba(109,76,224,.5)] ring-1 ring-[#6d4ce0]/15 md:flex-row md:text-left">
      <img src="/brand/garantia-7-dias.jpg" alt="7 dias de garantia" className="w-44 shrink-0" />
      <div>
        <h3 className="flex items-center justify-center gap-2 text-xl font-black md:justify-start"><ShieldCheck className="h-6 w-6 text-[#6d4ce0]" /> Risco zero: 7 dias de garantia</h3>
        <p className="mt-2 text-sm text-slate-600">Use o plano por 7 dias. Se não fizer sentido para você, pede o reembolso e devolvemos 100% do valor, sem perguntas e sem burocracia.</p>
      </div>
    </div>
  );
}
