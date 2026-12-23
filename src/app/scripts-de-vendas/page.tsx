import type { Metadata } from "next";
import { SitePixel } from "@/components/SitePixel";
import { Check, Clock, Copy, FileText, MessageCircle, RefreshCw, ShieldCheck, Target, X } from "lucide-react";
import { ScalaLogo } from "@/components/Brand";
import { CHECKOUT_LINKS } from "@/lib/modules";

export const metadata: Metadata = { title: "Scripts de Vendas para WhatsApp · Scala AI", description: "3 roteiros prontos para vender mais no WhatsApp: atendimento, prospecção e follow-up." };

const GRAD = "bg-gradient-to-r from-[#6d4ce0] to-[#38bdf8]";
const TEXT_GRAD = "bg-gradient-to-r from-[#5b21b6] via-[#6d4ce0] to-[#0ea5e9] bg-clip-text text-transparent";
const PRICE = "R$ 9,90";

// Página de vendas rápida do produto "Scripts de Vendas para WhatsApp" (vendido na PerfectPay)
export default function ScriptsDeVendas() {
  const href = CHECKOUT_LINKS.scripts || "#comprar";
  const Cta = ({ big = false }: { big?: boolean }) => (
    <a href={href} className={`inline-flex items-center justify-center gap-2 rounded-2xl font-black text-white shadow-xl transition hover:scale-[1.02] ${GRAD} ${big ? "px-10 py-5 text-lg md:text-xl" : "px-8 py-4 text-base"}`}>Quero os 3 scripts por {PRICE}</a>
  );
  return (
    <main className="min-h-screen bg-white text-[#0b2342]" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      <SitePixel event="ViewContent" data={{ content_name: "Scripts de Vendas" }} />
      <header className="border-b border-slate-100"><div className="mx-auto flex max-w-5xl items-center px-4 py-3"><ScalaLogo className="h-11" variant="light" /></div></header>

      <section className="bg-gradient-to-b from-violet-50 via-white to-white">
        <div className="mx-auto max-w-4xl px-4 py-14 text-center md:py-20">
          <p className="inline-flex rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-black uppercase tracking-widest text-emerald-700">Copie, cole e venda</p>
          <h1 className="mt-4 text-3xl font-black leading-tight md:text-5xl">Pare de perder venda no WhatsApp por <span className={TEXT_GRAD}>não saber o que responder</span></h1>
          <p className="mx-auto mt-4 max-w-2xl text-slate-600 md:text-lg">3 scripts profissionais, testados em conversas reais, que dizem exatamente o que falar em cada etapa: do primeiro "oi" até o cliente pagar. Funcionam na sua IA de atendimento ou com a sua equipe.</p>
          <div className="mt-8"><Cta big /></div>
          <p className="mt-5 text-lg font-black text-amber-600">🍔 Menos que um hambúrguer, uma única vez. Dá R$ 3,30 por script.</p>
          <p className="mt-2 text-sm text-slate-500">Pagamento único · acesso imediato · garantia de 7 dias</p>
        </div>
      </section>

      <section className="py-14">
        <div className="mx-auto max-w-4xl px-4">
          <h2 className="text-center text-2xl font-black md:text-4xl">Isso acontece com você?</h2>
          <div className="mt-8 grid gap-3 md:grid-cols-2">
            {["O cliente pergunta o preço, você responde e ele some", "Você fala \"qualquer dúvida estou à disposição\" e a conversa morre", "Ouve \"vou pensar\" e não sabe como continuar", "Chama alguém para oferecer e é ignorado ou bloqueado", "Tem uma lista de quem quase comprou e nunca mais falou com eles", "A sua IA responde, mas não conduz para a venda"].map((t) => (
              <div key={t} className="flex gap-3 rounded-2xl border border-red-100 bg-red-50/50 p-4"><X className="mt-0.5 h-5 w-5 shrink-0 text-red-500" /><p className="text-slate-700">{t}</p></div>
            ))}
          </div>
          <p className="mx-auto mt-6 max-w-2xl text-center text-slate-600">O problema não é o seu produto. É a <b className="text-[#0b2342]">falta de um roteiro</b>. Quem vende muito no WhatsApp não improvisa: segue um passo a passo.</p>
        </div>
      </section>

      <section className="bg-slate-50 py-14">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="text-center text-2xl font-black md:text-4xl">O que você recebe</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              [MessageCircle, "1. Atendimento Receptivo", "Para quem chama a sua empresa. Descobre o que a pessoa precisa, mostra o valor antes do preço, quebra objeções e fecha com o link de pagamento ou agendamento."],
              [Target, "2. SDR de Prospecção", "Para quem você chama primeiro. Abordagem que não parece spam, perguntas que despertam interesse e o caminho para a reunião ou a venda."],
              [RefreshCw, "3. Follow-up e Recuperação", "Para quem sumiu, pediu para pensar ou deixou o pagamento pendente. Sequência de 3 toques que traz o cliente de volta sem parecer cobrança."],
            ].map(([I, t, d]) => {
              const Ic = I as typeof Target;
              return <div key={t as string} className="rounded-3xl border border-slate-200 bg-white p-6"><div className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white ${GRAD}`}><Ic className="h-6 w-6" /></div><h3 className="mt-4 text-lg font-black">{t as string}</h3><p className="mt-2 text-sm text-slate-600">{d as string}</p></div>;
            })}
          </div>
          <div className="mx-auto mt-8 grid max-w-3xl gap-2 sm:grid-cols-2">
            {["Técnica SPIN Selling (a mesma das grandes equipes de vendas)", "Respostas prontas para \"tá caro\", \"vou pensar\" e \"falar com sócio\"", "Gatilhos de prova, prazo e garantia usados do jeito certo", "Exemplos de frases para copiar", "Pronto para colar na sua IA de atendimento", "Serve para qualquer negócio: é só trocar os dados entre colchetes"].map((t) => (
              <div key={t} className="flex gap-2 text-sm text-slate-700"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#5b21b6]" />{t}</div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-14">
        <div className="mx-auto max-w-4xl px-4">
          <h2 className="text-center text-2xl font-black md:text-4xl">Simples de usar</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[[FileText, "Receba o PDF", "Na hora, no seu e-mail."], [Copy, "Copie e personalize", "Troque o que está entre colchetes pelos dados da sua empresa."], [Clock, "Comece a vender", "Cole na sua IA ou use com a equipe no mesmo dia."]].map(([I, t, d]) => {
              const Ic = I as typeof FileText;
              return <div key={t as string} className="rounded-2xl border border-slate-200 p-5 text-center"><Ic className="mx-auto h-8 w-8 text-[#5b21b6]" /><h3 className="mt-2 font-black">{t as string}</h3><p className="mt-1 text-sm text-slate-600">{d as string}</p></div>;
            })}
          </div>
        </div>
      </section>

      <section id="comprar" className="scroll-mt-10 bg-gradient-to-b from-white to-violet-50 py-14">
        <div className="mx-auto max-w-md px-4">
          <div className="rounded-3xl bg-white p-7 text-center shadow-[0_24px_60px_rgba(109,76,224,0.25)] ring-2 ring-[#5b21b6]">
            <p className="text-sm font-black uppercase tracking-wider text-[#5b21b6]">Scripts de Vendas para WhatsApp</p>
            <p className="mt-1 text-xs text-slate-500">3 roteiros completos em PDF</p>
            <p className="mt-4 text-sm font-bold text-slate-400 line-through decoration-red-400/70">R$ 97,00</p>
            <p className="text-5xl font-black">{PRICE}</p>
            <p className="text-xs text-slate-500">pagamento único · sem mensalidade</p>
            <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm font-bold text-amber-950 ring-1 ring-amber-300">🍔 O hambúrguer acaba em 10 minutos. Os scripts você usa em toda venda.</p>
            <ul className="mx-auto mt-5 max-w-xs space-y-1.5 text-left text-sm">{["Script de Atendimento Receptivo", "Script de SDR de Prospecção", "Script de Follow-up e Recuperação", "Guia de como usar na sua IA", "Acesso imediato"].map((t) => <li key={t} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#6d4ce0]" />{t}</li>)}</ul>
            <div className="mt-6"><Cta /></div>
            <p className="mt-3 text-xs text-slate-500">Uma única venda recuperada já paga o investimento.</p>
          </div>
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#6d4ce0]/40 bg-white p-4 text-sm text-slate-600"><ShieldCheck className="h-6 w-6 shrink-0 text-[#5b21b6]" /><p><b className="text-[#0b2342]">Garantia de 7 dias.</b> Se não gostar, pede o reembolso e devolvemos 100% do valor.</p></div>
        </div>
      </section>
      <footer className="border-t border-slate-100 py-6 text-center text-xs text-slate-400">Scala AI · Pagamento processado com segurança pela Kiwify</footer>
    </main>
  );
}
