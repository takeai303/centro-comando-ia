import type { Metadata } from "next";
import { SitePixel } from "@/components/SitePixel";
import { TrendingUp, Users, Zap } from "lucide-react";
import { CHECKOUT_LINKS, perDay, brlDay } from "@/lib/modules";
import { PlanCard } from "@/components/PlanCard";
import { savingTotal, money0 } from "@/lib/plan-savings";
import { OfferShell, Guarantee, DarkHero, Pill, DayCard, GRAD, TEXT_GRAD_DARK } from "@/components/offer/OfferShell";

export const metadata: Metadata = { title: "Oferta especial · Scala AI", robots: { index: false } };

// Upsell (logo depois da compra de R$ 29,90): Grande Empresa & Agência por R$ 797
export default function Upgrade() {
  const href = CHECKOUT_LINKS.agencia ?? "/oferta";
  return (
    <OfferShell step={2}>
      <SitePixel event="ViewContent" data={{ content_name: "Upsell Agência R$ 797" }} />
      <DarkHero>
        <Pill tone="red">Oferta única · só aparece agora</Pill>
        <h1 className="mx-auto mt-6 max-w-4xl text-[32px] font-black leading-[1.08] tracking-tight md:text-6xl">Você acabou de contratar <span className={TEXT_GRAD_DARK}>1 vendedor de IA</span>. Que tal ter <span className={TEXT_GRAD_DARK}>um time comercial inteiro</span>?</h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-white/70">O Autônomo atende. O plano completo <b className="text-white">vai atrás do cliente</b>: prospecta empresas no Google, dispara no WhatsApp, cria anúncios, funis e sites, e coloca 4 vendedores de IA trabalhando ao mesmo tempo. Tudo o que uma equipe de {money0(savingTotal("agencia"))} por mês faria, por {money0(797)}.</p>
        <DayCard value={brlDay(perDay(797))} text={<>O valor de um lanche por dia. Só que o lanche acaba em 10 minutos, e o seu time comercial trabalha 24 horas. São 4 vendedores de IA por {brlDay(perDay(797 / 4))} por dia cada um.</>} note={`Cobrado por mês: ${money0(797)}. Valor por dia calculado em um mês de 30 dias.`} />
      </DarkHero>
      <section className="mx-auto max-w-5xl px-4 py-16 text-center">
        <div className="grid gap-4 text-left md:grid-cols-3">
          {[
            [Users, "4x mais atendimento", "4 WhatsApps com 4 vendedores de IA: nenhum cliente fica esperando, nem em dia de pico."],
            [TrendingUp, "Clientes novos todo dia", "A IA encontra empresas do seu segmento no Google e no LinkedIn e puxa conversa sozinha."],
            [Zap, "Marketing no piloto automático", "Copywriter, gestor de tráfego, social media e web designer de IA trabalhando para você."],
          ].map(([I, t, d]) => {
            const Ic = I as typeof Users;
            return <div key={t as string} className="rounded-3xl bg-white p-6 shadow-[0_20px_50px_-30px_rgba(15,23,42,.35)] ring-1 ring-slate-900/5"><span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white ${GRAD}`}><Ic className="h-6 w-6" /></span><h3 className="mt-4 text-lg font-black">{t as string}</h3><p className="mt-1 text-sm text-slate-600">{d as string}</p></div>;
          })}
        </div>
        <div className="mx-auto mt-14 max-w-md">
          <PlanCard tier="agencia" price={797} oldPrice={1497} href={href} cta="Sim! Quero o plano completo por R$ 797" badge="🔥 Desconto só nesta página" />
        </div>
        <p className="mx-auto mt-4 max-w-md text-xs text-slate-500">Mesmo login, mesmo WhatsApp, nada do que você já configurou se perde. O plano sobe na hora em que o pagamento é aprovado.</p>
        <Guarantee />
        <a href="/upgrade/ultima-chance" className="mt-8 inline-block text-sm text-slate-400 underline hover:text-slate-600">Não, obrigado. Prefiro continuar com 1 WhatsApp só</a>
      </section>
    </OfferShell>
  );
}
