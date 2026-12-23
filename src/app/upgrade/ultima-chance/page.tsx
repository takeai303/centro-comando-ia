import type { Metadata } from "next";
import { SitePixel } from "@/components/SitePixel";
import { CHECKOUT_LINKS, perDay, brlDay } from "@/lib/modules";
import { PlanCard } from "@/components/PlanCard";
import { savingTotal, money0 } from "@/lib/plan-savings";
import { OfferShell, Guarantee, TEXT_GRAD } from "@/components/offer/OfferShell";

export const metadata: Metadata = { title: "Última chance · Scala AI", robots: { index: false } };

// Downsell (recusou o upsell): Pequena e Média Empresa por R$ 497
export default function UltimaChance() {
  const href = CHECKOUT_LINKS.negocio ?? "/oferta";
  return (
    <OfferShell step={2}>
      <SitePixel event="ViewContent" data={{ content_name: "Downsell PME R$ 497" }} />
      <section className="mx-auto max-w-5xl px-4 py-12 text-center md:py-16">
        <p className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-black uppercase tracking-widest text-amber-700">Espera! Última chance</p>
        <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-black leading-tight md:text-5xl">Entendo, o plano completo pode ser demais agora. <span className={TEXT_GRAD}>Então leve o mais escolhido.</span></h1>
        <p className="mx-auto mt-4 max-w-2xl text-slate-600 md:text-lg">É o plano que clínicas, salões e lojas usam para <b className="text-[#0b2342]">dobrar o atendimento</b>: 2 WhatsApps com IA, Instagram e Messenger respondendo sozinhos, disparos em massa e o financeiro organizado com nota fiscal. Uma estrutura que custaria {money0(savingTotal("negocio"))} por mês em pessoas e ferramentas.</p>
        <div className="mx-auto mt-8 max-w-2xl rounded-3xl border-2 border-amber-300 bg-amber-50 p-6 text-amber-950">
          <p className="text-sm font-black uppercase tracking-widest text-amber-700">Faça a conta por dia</p>
          <p className="mt-1 text-4xl font-black md:text-6xl">🍔 {brlDay(perDay(497))}<span className="text-lg md:text-2xl"> por dia</span></p>
          <p className="mt-2 font-semibold">São {brlDay(perDay(797) - perDay(497))} a menos por dia que o plano completo, e você ainda leva 2 vendedores de IA: {brlDay(perDay(497 / 2))} por dia cada um.</p>
          <p className="mt-2 text-xs text-amber-900/80">Cobrado por mês: {money0(497)}. Valor por dia calculado em um mês de 30 dias.</p>
        </div>
        <div className="mx-auto mt-10 max-w-md">
          <PlanCard tier="negocio" price={497} oldPrice={797} href={href} cta="Sim! Quero o Pequena e Média Empresa" badge="⭐ Mais escolhido" />
        </div>
        <p className="mx-auto mt-4 max-w-md text-xs text-slate-500">Mesmo login e mesmo WhatsApp. O plano sobe na hora em que o pagamento é aprovado.</p>
        <Guarantee />
        <a href="/mentoria?de=funil" className="mt-8 inline-block text-sm text-slate-400 underline hover:text-slate-600">Não, obrigado. Quero continuar só no Autônomo</a>
      </section>
    </OfferShell>
  );
}
