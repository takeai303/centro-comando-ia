import type { Metadata } from "next";
import { SitePixel } from "@/components/SitePixel";
import { CheckCircle2, KeyRound, QrCode, Sparkles } from "lucide-react";
import { OfferShell, GRAD, TEXT_GRAD } from "@/components/offer/OfferShell";

export const metadata: Metadata = { title: "Bem-vindo à Scala AI", robots: { index: false } };

// Página de obrigado (depois do upsell/downsell): leva o cliente a criar a senha com o e-mail da compra
export default function Obrigado() {
  return (
    <OfferShell step={3}>
      <SitePixel event="CompleteRegistration" data={{ content_name: "Obrigado" }} />
      <section className="mx-auto max-w-3xl px-4 py-14 text-center md:py-20">
        <CheckCircle2 className="mx-auto h-16 w-16 text-[#c2306a]" />
        <h1 className="mt-4 text-3xl font-black md:text-5xl">Bem-vindo à <span className={TEXT_GRAD}>Scala AI</span>! 🎉</h1>
        <p className="mx-auto mt-4 max-w-xl text-slate-600 md:text-lg">Sua compra foi aprovada e o acesso já foi enviado para o seu WhatsApp e e-mail. Em poucos minutos a sua IA começa a atender os seus clientes.</p>
        <a href="/primeiro-acesso" className={`mt-8 inline-flex items-center gap-2 rounded-2xl px-8 py-4 text-lg font-black text-white shadow-xl ${GRAD}`}><KeyRound className="h-5 w-5" /> Criar meu acesso ao painel</a>
        <p className="mt-2 text-xs text-slate-500">Use o mesmo e-mail que você usou na compra.</p>
        <div className="mt-12 grid gap-4 text-left md:grid-cols-3">
          {[
            [KeyRound, "1. Crie a sua senha", "Com o mesmo e-mail da compra, em menos de 1 minuto."],
            [QrCode, "2. Conecte o WhatsApp", "Leia o QR Code com o celular, igual ao WhatsApp Web."],
            [Sparkles, "3. Conte sobre a empresa", "A IA escreve o próprio treinamento e começa a atender."],
          ].map(([I, t, d]) => {
            const Ic = I as typeof KeyRound;
            return <div key={t as string} className="rounded-2xl border border-slate-200 bg-white p-5"><Ic className="h-7 w-7 text-[#c2306a]" /><h3 className="mt-2 font-black">{t as string}</h3><p className="mt-1 text-sm text-slate-600">{d as string}</p></div>;
          })}
        </div>
      </section>
    </OfferShell>
  );
}
