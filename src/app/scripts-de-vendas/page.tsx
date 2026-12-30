import type { Metadata } from "next";
import { SitePixel } from "@/components/SitePixel";
import { RollingPrice } from "@/components/RollingPrice";
import { Check, Clock, Copy, FileText, MessageCircle, RefreshCw, ShieldCheck, Target, X } from "lucide-react";
import { CHECKOUT_LINKS } from "@/lib/modules";

export const metadata: Metadata = { title: "Scripts de Vendas para WhatsApp · Scala AI", description: "3 roteiros prontos para vender mais no WhatsApp: atendimento, prospecção e follow-up." };

const GRAD = "bg-gradient-to-r from-[#6d4ce0] to-[#38bdf8]";
const TEXT_GRAD = "bg-gradient-to-r from-[#5b21b6] via-[#6d4ce0] to-[#0ea5e9] bg-clip-text text-transparent";
const TEXT_GRAD_DARK = "bg-gradient-to-r from-[#c4b5fd] to-[#7dd3fc] bg-clip-text text-transparent";
const PRICE = "R$ 9,90";

// Página de vendas rápida do produto "Scripts de Vendas para WhatsApp" (vendido na PerfectPay)
export default function ScriptsDeVendas() {
  const href = CHECKOUT_LINKS.scripts || "#comprar";
  const Cta = ({ big = false }: { big?: boolean }) => (
    <a href={href} className={`inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 font-black text-white shadow-[0_18px_40px_-12px_rgba(16,185,129,.7)] transition hover:-translate-y-0.5 ${big ? "px-10 py-5 text-lg md:text-xl" : "px-8 py-4 text-base"}`}>Quero os 3 scripts por {PRICE}</a>
  );
  return (
    <main className="min-h-screen bg-white text-[#0b1530] antialiased" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      <SitePixel event="ViewContent" data={{ content_name: "Scripts de Vendas" }} />
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070b1f]/90 backdrop-blur-xl"><div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-2.5"><img src="/brand/scala-logo-dark.png" alt="Scala AI" className="h-11 w-auto" /><a href={href} className="rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 px-4 py-2.5 text-sm font-black text-white">Quero por {PRICE}</a></div></header>

      <section className="relative overflow-hidden bg-[#070b1f] text-white">
        <div className="pointer-events-none absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-[#6d4ce0]/35 blur-[120px]" />
        <div className="pointer-events-none absolute -right-40 top-1/3 h-[480px] w-[480px] rounded-full bg-[#3b82f6]/25 blur-[120px]" />
        <div className="relative mx-auto max-w-4xl px-4 py-16 text-center md:py-24">
          <span className="inline-flex rounded-full bg-emerald-400/15 px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.18em] text-emerald-300 ring-1 ring-emerald-300/30">Copie, cole e venda</span>
          <h1 className="mx-auto mt-6 max-w-3xl text-[34px] font-black leading-[1.06] tracking-tight md:text-6xl">Pare de perder venda no WhatsApp por <span className={TEXT_GRAD_DARK}>não saber o que responder</span></h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/70">3 scripts profissionais, testados em conversas reais, que dizem exatamente o que falar em cada etapa: do primeiro "oi" até o cliente pagar. Funcionam na sua IA de atendimento ou com a sua equipe.</p>
          <div className="mt-9"><Cta big /></div>
          <p className="mt-5 text-lg font-black text-[#c4b5fd]">Menos que um hambúrguer, uma única vez. Dá R$ 3,30 por script.</p>
          <p className="mt-2 text-sm text-white/50">Pagamento único · acesso imediato · garantia de 7 dias</p>
        </div>
      </section>

      <section className="bg-[#f6f4ff] py-20">
        <div className="mx-auto max-w-4xl px-4">
          <h2 className="text-center text-3xl font-black tracking-tight md:text-5xl">Isso acontece com você?</h2>
          <div className="mt-10 grid gap-3 md:grid-cols-2">
            {["O cliente pergunta o preço, você responde e ele some", "Você fala \"qualquer dúvida estou à disposição\" e a conversa morre", "Ouve \"vou pensar\" e não sabe como continuar", "Chama alguém para oferecer e é ignorado ou bloqueado", "Tem uma lista de quem quase comprou e nunca mais falou com eles", "A sua IA responde, mas não conduz para a venda"].map((t) => (
              <div key={t} className="flex gap-3 rounded-2xl bg-white p-5 shadow-[0_20px_50px_-30px_rgba(15,23,42,.35)] ring-1 ring-slate-900/5"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-50"><X className="h-4 w-4 text-red-500" /></span><p className="text-slate-700">{t}</p></div>
            ))}
          </div>
          <p className="mx-auto mt-8 max-w-2xl text-center text-lg text-slate-600">O problema não é o seu produto. É a <b className="text-[#0b1530]">falta de um roteiro</b>. Quem vende muito no WhatsApp não improvisa: segue um passo a passo.</p>
        </div>
      </section>

      <section className="bg-white py-20">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="text-center text-3xl font-black tracking-tight md:text-5xl">O que você recebe</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              [MessageCircle, "1. Atendimento Receptivo", "Para quem chama a sua empresa. Descobre o que a pessoa precisa, mostra o valor antes do preço, quebra objeções e fecha com o link de pagamento ou agendamento."],
              [Target, "2. SDR de Prospecção", "Para quem você chama primeiro. Abordagem que não parece spam, perguntas que despertam interesse e o caminho para a reunião ou a venda."],
              [RefreshCw, "3. Follow-up e Recuperação", "Para quem sumiu, pediu para pensar ou deixou o pagamento pendente. Sequência de 3 toques que traz o cliente de volta sem parecer cobrança."],
            ].map(([I, t, d]) => {
              const Ic = I as typeof Target;
              return <div key={t as string} className="rounded-3xl bg-gradient-to-br from-[#1b1446] to-[#0b1530] p-7 text-white shadow-[0_30px_70px_-30px_rgba(109,76,224,.7)]"><div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${GRAD}`}><Ic className="h-6 w-6" /></div><h3 className="mt-4 text-lg font-black">{t as string}</h3><p className="mt-2 text-sm text-white/70">{d as string}</p></div>;
            })}
          </div>
          <div className="mx-auto mt-10 grid max-w-3xl gap-3 sm:grid-cols-2">
            {["Técnica SPIN Selling (a mesma das grandes equipes de vendas)", "Respostas prontas para \"tá caro\", \"vou pensar\" e \"falar com sócio\"", "Gatilhos de prova, prazo e garantia usados do jeito certo", "Exemplos de frases para copiar", "Pronto para colar na sua IA de atendimento", "Serve para qualquer negócio: é só trocar os dados entre colchetes"].map((t) => (
              <div key={t} className="flex gap-2 text-sm text-slate-700"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />{t}</div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#f6f4ff] py-20">
        <div className="mx-auto max-w-4xl px-4">
          <h2 className="text-center text-3xl font-black tracking-tight md:text-5xl">Simples de usar</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[[FileText, "Receba o PDF", "Na hora, no seu e-mail."], [Copy, "Copie e personalize", "Troque o que está entre colchetes pelos dados da sua empresa."], [Clock, "Comece a vender", "Cole na sua IA ou use com a equipe no mesmo dia."]].map(([I, t, d]) => {
              const Ic = I as typeof FileText;
              return <div key={t as string} className="rounded-3xl bg-white p-6 text-center shadow-[0_20px_50px_-30px_rgba(15,23,42,.35)] ring-1 ring-slate-900/5"><span className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white ${GRAD}`}><Ic className="h-6 w-6" /></span><h3 className="mt-3 font-black">{t as string}</h3><p className="mt-1 text-sm text-slate-600">{d as string}</p></div>;
            })}
          </div>
        </div>
      </section>

      <section id="comprar" className="relative scroll-mt-16 overflow-hidden bg-[#070b1f] py-20">
        <div className="pointer-events-none absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-[#6d4ce0]/35 blur-[120px]" />
        <div className="relative mx-auto max-w-md px-4">
          <div className="rounded-[32px] bg-white p-8 text-center shadow-[0_40px_100px_-30px_rgba(109,76,224,.8)]">
            <p className="text-sm font-black uppercase tracking-wider text-[#5b21b6]">Scripts de Vendas para WhatsApp</p>
            <p className="mt-1 text-xs text-slate-500">3 roteiros completos em PDF</p>
            <p className="mt-5 text-sm font-bold text-slate-400 line-through decoration-red-400/70">R$ 97,00</p>
            <p className="text-6xl font-black text-[#6d4ce0]"><RollingPrice from={3997} to={9.9} digitClassName={TEXT_GRAD} prefixClassName="mt-2 text-2xl" centsClassName="text-4xl" /></p>
            <p className="text-xs text-slate-500">pagamento único · sem mensalidade</p>
            <p className="mt-4 rounded-2xl bg-[#f6f4ff] p-3 text-sm font-bold text-[#4c1d95] ring-1 ring-[#6d4ce0]/15">O hambúrguer acaba em 10 minutos. Os scripts você usa em toda venda.</p>
            <ul className="mx-auto mt-5 max-w-xs space-y-2 text-left text-sm">{["Script de Atendimento Receptivo", "Script de SDR de Prospecção", "Script de Follow-up e Recuperação", "Guia de como usar na sua IA", "Acesso imediato"].map((t) => <li key={t} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />{t}</li>)}</ul>
            <div className="mt-7"><Cta /></div>
            <p className="mt-3 text-xs text-slate-500">Uma única venda recuperada já paga o investimento.</p>
          </div>
          <div className="mt-6 flex items-start gap-3 rounded-2xl bg-white/[0.06] p-4 text-sm text-white/70 ring-1 ring-white/10"><ShieldCheck className="h-6 w-6 shrink-0 text-emerald-300" /><p><b className="text-white">Garantia de 7 dias.</b> Se não gostar, pede o reembolso e devolvemos 100% do valor.</p></div>
        </div>
      </section>
      <footer className="bg-[#050816] py-8 text-center text-xs text-white/40">Scala AI · Pagamento processado com segurança pela Kiwify</footer>
    </main>
  );
}
