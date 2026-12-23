// Valor por dia em destaque (oferta, upsell, downsell e planos). Regra: o preço cheio aparece sempre junto, no mesmo bloco.
import { brlDay, perDay, PROMO, type PlanTier } from "@/lib/modules";

const LINE: Partial<Record<PlanTier, string>> = {
  essencial: "Menos que um hambúrguer por dia, para ter 1 vendedor de IA 24h.",
  negocio: "Mais ou menos um hambúrguer por dia, para ter 2 vendedores de IA 24h.",
  agencia: "Mais ou menos um lanche por dia, para ter um time comercial inteiro.",
};

export function DayValue({ tier, price, promo = false }: { tier: PlanTier; price: number; promo?: boolean }) {
  return (
    <div className="mt-3 rounded-2xl bg-gradient-to-r from-[#f6f4ff] to-[#eef6ff] p-3.5 text-left text-[#0b1530] ring-1 ring-[#6d4ce0]/15">
      <div>
        <div className="bg-gradient-to-r from-[#5b21b6] via-[#6d4ce0] to-[#0ea5e9] bg-clip-text text-2xl font-black leading-none text-transparent">{brlDay(perDay(price))}<span className="text-sm font-bold"> por dia</span></div>
        {LINE[tier] && <div className="mt-1 text-xs font-semibold text-slate-700">{LINE[tier]}</div>}
        <div className="mt-1 text-[11px] text-slate-500">{promo ? `No 1º mês, ${brlDay(perDay(PROMO.first))} por dia. ` : ""}Cobrado por mês: {promo ? `${brlDay(PROMO.first)} no 1º e ${brlDay(price)} depois` : brlDay(price)}.</div>
      </div>
    </div>
  );
}
