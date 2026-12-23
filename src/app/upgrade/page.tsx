import type { Metadata } from "next";
import { SitePixel } from "@/components/SitePixel";
import { TrendingUp, Users, Zap } from "lucide-react";
import { CHECKOUT_LINKS, perDay, brlDay } from "@/lib/modules";
import { PlanCard } from "@/components/PlanCard";
import { savingTotal, money0 } from "@/lib/plan-savings";
import { OfferShell, Guarantee, TEXT_GRAD } from "@/components/offer/OfferShell";

export const metadata: Metadata = { title: "Oferta especial · Scala AI", robots: { index: false } };

// Upsell (logo depois da compra de R$ 29,90): Grande Empresa & Agência por R$ 797
export default function Upgrade() {
  const href = CHECKOUT_LINKS.agencia ?? "/oferta";
  return (
    <OfferShell step={2}>
      <SitePixel event="ViewContent" data={{ content_name: "Upsell Agência R$ 797" }} />
      <section className="mx-auto max-w-5xl px-4 py-12 text-center md:py-16">
        <p className="inline-flex rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-black uppercase tracking-widest text-red-600">Oferta única · só aparece agora</p>
        <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-black leading-tight md:text-5xl">Você acabou de contratar <span className={TEXT_GRAD}>1 vendedor de IA</span>. Que tal ter <span className={TEXT_GRAD}>um time comercial inteiro</span>?</h1>
        <p className="mx-auto mt-4 max-w-2xl text-slate-600 md:text-lg">O Autônomo atende. O plano completo <b className="text-[#0b2342]">vai atrás do cliente</b>: prospecta empresas no Google, dispara no WhatsApp, cria anúncios, funis e sites, e coloca 4 vendedores de IA trabalhando ao mesmo tempo. Tudo o que uma equipe de {money0(savingTotal("agencia"))} por mês faria, por {money0(797)}.</p>
        <div className="mx-auto mt-8 max-w-2xl rounded-3xl border-2 border-amber-300 bg-amber-50 p-6 text-amber-950">
          <p className="text-sm font-black uppercase tracking-widest text-amber-700">Faça a conta por dia</p>
          <p className="mt-1 text-4xl font-black md:text-6xl">🍔 {brlDay(perDay(797))}<span className="text-lg md:text-2xl"> por dia</span></p>
          <p className="mt-2 font-semibold">O valor de um lanche por dia. Só que o lanche acaba em 10 minutos, e o seu time comercial trabalha 24 horas. São 4 vendedores de IA por {brlDay(perDay(797 / 4))} por dia cada um.</p>
          <p className="mt-2 text-xs text-amber-900/80">Cobrado por mês: {money0(797)}. Valor por dia calculado em um mês de 30 dias.</p>
        </div>
        <div className="mx-auto mt-10 grid max-w-4xl gap-4 text-left md:grid-cols-3">
          {[
            [Users, "4x mais atendimento", "4 WhatsApps com 4 vendedores de IA: nenhum cliente fica esperando, nem em dia de pico."],
            [TrendingUp, "Clientes novos todo dia", "A IA encontra empresas do seu segmento no Google e no LinkedIn e puxa conversa sozinha."],
            [Zap, "Marketing no piloto automático", "Copywriter, gestor de tráfego, social media e web designer de IA trabalhando para você."],
          ].map(([I, t, d]) => {
            const Ic = I as typeof Users;
            return <div key={t as string} className="rounded-2xl border border-slate-200 bg-white p-5"><Ic className="h-7 w-7 text-[#5b21b6]" /><h3 className="mt-2 font-black">{t as string}</h3><p className="mt-1 text-sm text-slate-600">{d as string}</p></div>;
          })}
        </div>
        <div className="mx-auto mt-12 max-w-md">
          <PlanCard tier="agencia" price={797} oldPrice={1497} href={href} cta="Sim! Quero o plano completo por R$ 797" badge="🔥 Desconto só nesta página" />
        </div>
        <p className="mx-auto mt-4 max-w-md text-xs text-slate-500">Mesmo login, mesmo WhatsApp, nada do que você já configurou se perde. O plano sobe na hora em que o pagamento é aprovado.</p>
        <Guarantee />
        <a href="/upgrade/ultima-chance" className="mt-8 inline-block text-sm text-slate-400 underline hover:text-slate-600">Não, obrigado. Prefiro continuar com 1 WhatsApp só</a>
      </section>
    </OfferShell>
  );
}
