import type { Metadata } from "next";
import { SitePixel } from "@/components/SitePixel";
import { CHECKOUT_LINKS, perDay, brlDay } from "@/lib/modules";
import { PlanCard } from "@/components/PlanCard";
import { savingTotal, money0 } from "@/lib/plan-savings";
import { OfferShell, Guarantee, DarkHero, Pill, DayCard, TEXT_GRAD_DARK } from "@/components/offer/OfferShell";

export const metadata: Metadata = { title: "Última chance · Scala AI", robots: { index: false } };

// Downsell (recusou o upsell): Pequena e Média Empresa por R$ 497
export default function UltimaChance() {
  const href = CHECKOUT_LINKS.negocio ?? "/oferta";
  return (
    <OfferShell step={2}>
      <SitePixel event="ViewContent" data={{ content_name: "Downsell PME R$ 497" }} />
      <DarkHero>
        <Pill tone="amber">Espera! Última chance</Pill>
        <h1 className="mx-auto mt-6 max-w-4xl text-[32px] font-black leading-[1.08] tracking-tight md:text-6xl">Entendo, o plano completo pode ser demais agora. <span className={TEXT_GRAD_DARK}>Então leve o mais escolhido.</span></h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-white/70">É o plano que clínicas, salões e lojas usam para <b className="text-white">dobrar o atendimento</b>: 2 WhatsApps com IA, Instagram e Messenger respondendo sozinhos, disparos em massa e o financeiro organizado com nota fiscal. Uma estrutura que custaria {money0(savingTotal("negocio"))} por mês em pessoas e ferramentas.</p>
        <DayCard value={brlDay(perDay(497))} text={<>São {brlDay(perDay(797) - perDay(497))} a menos por dia que o plano completo, e você ainda leva 2 vendedores de IA: {brlDay(perDay(497 / 2))} por dia cada um.</>} note={`Cobrado por mês: ${money0(497)}. Valor por dia calculado em um mês de 30 dias.`} />
      </DarkHero>
      <section className="mx-auto max-w-5xl px-4 py-16 text-center">
        <div className="mx-auto max-w-md">
          <PlanCard tier="negocio" price={497} oldPrice={797} href={href} cta="Sim! Quero o Pequena e Média Empresa" badge="⭐ Mais escolhido" />
        </div>
        <p className="mx-auto mt-4 max-w-md text-xs text-slate-500">Mesmo login e mesmo WhatsApp. O plano sobe na hora em que o pagamento é aprovado.</p>
        <Guarantee />
        <a href="/mentoria?de=funil" className="mt-8 inline-block text-sm text-slate-400 underline hover:text-slate-600">Não, obrigado. Quero continuar só no Autônomo</a>
      </section>
    </OfferShell>
  );
}
