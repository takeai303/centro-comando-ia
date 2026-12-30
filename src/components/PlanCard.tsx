// Card de plano no mesmo modelo do site oficial (oferta, upsell e downsell)
import { RollingPrice } from "@/components/RollingPrice";
import { Check, Rocket } from "lucide-react";
import { PLAN_BY_ID, PROMO, type PlanTier } from "@/lib/modules";
import { DayValue } from "./DayValue";
import { PlanChannels } from "./BrandLogos";
import { PLAN_SAVINGS, savingTotal, money0 } from "@/lib/plan-savings";

const GRAD = "bg-gradient-to-r from-[#6d4ce0] to-[#38bdf8]";
const TEXT_GRAD = "bg-gradient-to-r from-[#5b21b6] via-[#6d4ce0] to-[#0ea5e9] bg-clip-text text-transparent";
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 2 });

export function PlanCard({ tier, price, oldPrice, href, cta, badge, top = true }: { tier: PlanTier; price: number; oldPrice?: number; href: string; cta: string; badge?: string; top?: boolean }) {
  const p = PLAN_BY_ID[tier];
  const promo = tier === PROMO.tier;
  const pays = promo ? PROMO.then : price;
  return (
    <div className={`relative flex flex-col rounded-3xl bg-white p-6 text-left text-[#0b1530] ${top ? "shadow-[0_24px_60px_rgba(109,76,224,0.25)] ring-2 ring-[#5b21b6]" : "border border-slate-200"}`}>
      {badge && <span className={`absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold text-white ${GRAD}`}>{badge}</span>}
      <div className={`text-sm font-black uppercase tracking-wider ${TEXT_GRAD}`}>{p.name}</div>
      <div className="text-xs text-slate-500">{p.tagline}</div>
      {oldPrice ? <div className="mt-3 text-sm font-bold text-slate-400 line-through decoration-red-400/70">{brl(oldPrice)}/mês</div> : null}
      {promo
        ? <><div className="mt-1 text-3xl font-black"><RollingPrice from={3997} to={PROMO.first} /><span className="text-sm font-semibold text-slate-400"> no 1º mês</span></div><div className="text-[11px] font-semibold text-[#5b21b6]">depois {brl(PROMO.then)}/mês · IA já ligada, sem configurar chave</div></>
        : <><div className="mt-1 text-3xl font-black">{brl(price)}<span className="text-sm font-semibold text-slate-400">/mês</span></div>{!p.keysOption && <div className="text-[11px] text-slate-400">usa a sua própria chave de IA</div>}</>}
      <DayValue tier={tier} price={pays} promo={promo} />
      <PlanChannels wa={p.wa} social={p.modules.includes("instagram")} />
      <div className="mt-3 rounded-2xl border border-[#6d4ce0]/30 bg-[#6d4ce0]/5 p-3">
        <div className="text-[11px] font-black uppercase tracking-wider text-[#4c1d95]">O que você deixa de pagar por mês</div>
        <ul className="mt-1.5 space-y-1 text-xs text-slate-600">{(PLAN_SAVINGS[tier]?.items ?? []).map(([t, val]) => <li key={t} className="flex justify-between gap-2"><span>{t}</span><b className="shrink-0 text-slate-500 line-through decoration-red-400/70">{money0(val)}</b></li>)}</ul>
        <div className="mt-2 flex items-end justify-between border-t border-[#6d4ce0]/30 pt-2"><span className="text-xs font-bold text-slate-700">Total que você economiza</span><b className="text-lg font-black text-[#4c1d95]">{money0(savingTotal(tier))}<span className="text-xs">/mês</span></b></div>
        <div className="mt-1 text-[11px] text-slate-500">Você paga {brl(pays)} e fica com <b className="text-[#4c1d95]">{money0(savingTotal(tier) - pays)}</b> a mais no caixa todo mês.</div>
      </div>
      <ul className="mt-4 space-y-1.5 text-sm">{p.highlights.map((h) => <li key={h} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#6d4ce0]" />{h}</li>)}</ul>
      <div className="mt-4 flex-1 rounded-2xl bg-slate-50 p-3">
        <div className="text-[11px] font-black uppercase tracking-wider text-[#5b21b6]">Ideal para</div>
        <ul className="mt-1 space-y-0.5 text-xs text-slate-600">{p.segments.map((x) => <li key={x}>• {x}</li>)}</ul>
      </div>
      <a href={href} className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 px-4 py-4 text-base font-black text-white shadow-[0_18px_40px_-12px_rgba(16,185,129,.7)]"><Rocket className="h-5 w-5" /> {cta}</a>
    </div>
  );
}
