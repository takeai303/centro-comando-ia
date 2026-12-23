import type { Metadata } from "next";
import { SitePixel } from "@/components/SitePixel";
import { CheckCircle2, KeyRound, QrCode, Sparkles } from "lucide-react";
import { OfferShell, DarkHero, GRAD, CTA, TEXT_GRAD_DARK } from "@/components/offer/OfferShell";

export const metadata: Metadata = { title: "Bem-vindo à Scala AI", robots: { index: false } };

// Página de obrigado (depois do upsell/downsell): leva o cliente a criar a senha com o e-mail da compra
export default function Obrigado() {
  return (
    <OfferShell step={3}>
      <SitePixel event="CompleteRegistration" data={{ content_name: "Obrigado" }} />
      <DarkHero>
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-400/15 ring-1 ring-emerald-300/30"><CheckCircle2 className="h-11 w-11 text-emerald-300" /></span>
        <h1 className="mt-6 text-4xl font-black tracking-tight md:text-6xl">Bem-vindo à <span className={TEXT_GRAD_DARK}>Scala AI</span>! 🎉</h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-white/70">Sua compra foi aprovada e o acesso já foi enviado para o seu WhatsApp e e-mail. Em poucos minutos a sua IA começa a atender os seus clientes.</p>
        <a href="/primeiro-acesso" className={`mt-9 px-9 py-5 text-lg ${CTA}`}><KeyRound className="h-5 w-5" /> Criar meu acesso ao painel</a>
        <p className="mt-3 text-xs text-white/50">Use o mesmo e-mail que você usou na compra.</p>
      </DarkHero>
      <section className="mx-auto max-w-4xl px-4 py-16">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            [KeyRound, "1. Crie a sua senha", "Com o mesmo e-mail da compra, em menos de 1 minuto."],
            [QrCode, "2. Conecte o WhatsApp", "Leia o QR Code com o celular, igual ao WhatsApp Web."],
            [Sparkles, "3. Conte sobre a empresa", "A IA escreve o próprio treinamento e começa a atender."],
          ].map(([I, t, d]) => {
            const Ic = I as typeof KeyRound;
            return <div key={t as string} className="rounded-3xl bg-white p-6 shadow-[0_20px_50px_-30px_rgba(15,23,42,.35)] ring-1 ring-slate-900/5"><span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white ${GRAD}`}><Ic className="h-6 w-6" /></span><h3 className="mt-4 text-lg font-black">{t as string}</h3><p className="mt-1 text-sm text-slate-600">{d as string}</p></div>;
          })}
        </div>
      </section>
    </OfferShell>
  );
}
