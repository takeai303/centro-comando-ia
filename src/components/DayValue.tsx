// Valor por dia em destaque (oferta, upsell, downsell e planos). Regra: o preço cheio aparece sempre junto, no mesmo bloco.
import { brlDay, perDay, PROMO, type PlanTier } from "@/lib/modules";

const LINE: Partial<Record<PlanTier, string>> = {
  essencial: "Menos que um hambúrguer por dia, para ter 1 vendedor de IA 24h.",
  negocio: "Mais ou menos um hambúrguer por dia, para ter 2 vendedores de IA 24h.",
  agencia: "Mais ou menos um lanche por dia, para ter um time comercial inteiro.",
};

export function DayValue({ tier, price, promo = false }: { tier: PlanTier; price: number; promo?: boolean }) {
  return (
    <div className="mt-3 flex items-center gap-3 rounded-2xl bg-amber-50 p-3 text-left text-amber-950 ring-1 ring-amber-300">
      <span className="text-4xl" aria-hidden>🍔</span>
      <div>
        <div className="text-2xl font-black leading-none">{brlDay(perDay(price))}<span className="text-sm font-bold"> por dia</span></div>
        {LINE[tier] && <div className="mt-1 text-xs font-semibold">{LINE[tier]}</div>}
        <div className="mt-1 text-[11px] text-amber-900/80">{promo ? `No 1º mês, ${brlDay(perDay(PROMO.first))} por dia. ` : ""}Cobrado por mês: {promo ? `${brlDay(PROMO.first)} no 1º e ${brlDay(price)} depois` : brlDay(price)}.</div>
      </div>
    </div>
  );
}
