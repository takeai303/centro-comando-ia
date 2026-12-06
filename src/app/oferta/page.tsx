"use client";
// Página de vendas Scala AI com VSL: a oferta (copy SPIN, recursos, planos, garantia) só aparece quando o vídeo termina.
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Lock, Check, Bot, KanbanSquare, CalendarDays, Wallet, Users, Building, Store, Megaphone, Globe, Mic, BarChart3, Bell,
  MessageCircle, Clock, TrendingDown, Sparkles, ChevronDown, Zap, QrCode, CreditCard, Rocket, Play,
} from "lucide-react";
import { PLANS, type PlanPrices } from "@/lib/modules";

/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
const GRAD = "bg-gradient-to-r from-[#1565c0] via-[#0e8fa8] to-[#1fbf73]";
const TEXT_GRAD = "bg-gradient-to-r from-[#1565c0] via-[#0e8fa8] to-[#1fbf73] bg-clip-text text-transparent";
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 2 });
declare global { interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void } }

// ---------- Player da VSL (YouTube, Vimeo ou MP4) com aviso de "terminou" ----------
function ytId(u: string) { return u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1] ?? ""; }
function vimeoId(u: string) { return u.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1] ?? ""; }

function Vsl({ url, onEnd }: { url: string; onEnd: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const yt = ytId(url);
  const vm = vimeoId(url);
  useEffect(() => {
    if (!yt) return;
    let player: any;
    const make = () => {
      player = new window.YT.Player(box.current, {
        videoId: yt, width: "100%", height: "100%",
        playerVars: { rel: 0, modestbranding: 1, playsinline: 1, controls: 1 },
        events: { onStateChange: (e: any) => { if (e.data === 0) onEnd(); } },
      });
    };
    if (window.YT?.Player) make();
    else {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev?.(); make(); };
      if (!document.getElementById("yt-api")) { const s = document.createElement("script"); s.id = "yt-api"; s.src = "https://www.youtube.com/iframe_api"; document.body.appendChild(s); }
    }
    return () => { try { player?.destroy(); } catch { /* ignore */ } };
  }, [yt, onEnd]);
  useEffect(() => {
    if (!vm) return;
    const onMsg = (e: MessageEvent) => {
      if (!String(e.origin).includes("vimeo.com")) return;
      let d: any = e.data; try { d = typeof d === "string" ? JSON.parse(d) : d; } catch { return; }
      const frame = document.getElementById("vsl-vimeo") as HTMLIFrameElement | null;
      if (d?.event === "ready") frame?.contentWindow?.postMessage(JSON.stringify({ method: "addEventListener", value: "finish" }), "*");
      if (d?.event === "finish") onEnd();
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [vm, onEnd]);
  return (
    <div className={`rounded-[28px] p-[3px] shadow-[0_30px_80px_rgba(21,101,192,0.28)] ${GRAD}`}>
      <div className="relative aspect-video overflow-hidden rounded-[25px] bg-[#071a2e]">
        {yt ? <div ref={box} className="absolute inset-0 h-full w-full" />
          : vm ? <iframe id="vsl-vimeo" src={`https://player.vimeo.com/video/${vm}?api=1&title=0&byline=0&portrait=0`} className="absolute inset-0 h-full w-full" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
          : url ? <video src={url} controls playsInline className="absolute inset-0 h-full w-full" onEnded={onEnd} />
          : <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/80"><Play className="h-14 w-14 rounded-full bg-white/10 p-4" /><span className="text-sm">Vídeo em breve</span></div>}
      </div>
    </div>
  );
}

// ---------- Calculadora de implicação (SPIN: quanto custa não responder) ----------
function LossCalc() {
  const [contatos, setContatos] = useState(15);
  const [ticket, setTicket] = useState(150);
  const [perda, setPerda] = useState(30);
  const perdidos = Math.round(contatos * 30 * (perda / 100));
  const valor = perdidos * ticket * 0.3; // supondo que 30% deles fechariam
  const field = (label: string, v: number, set: (n: number) => void, suf = "") => (
    <label className="block text-sm">
      <span className="text-slate-600">{label}</span>
      <div className="mt-1 flex items-center rounded-xl border border-slate-200 bg-white px-3">
        <input type="number" min={0} value={v} onChange={(e) => set(Math.max(0, Number(e.target.value)))} className="w-full bg-transparent py-2.5 font-bold text-[#0b2342] outline-none" />
        <span className="text-xs text-slate-400">{suf}</span>
      </div>
    </label>
  );
  return (
    <div className="grid gap-6 rounded-3xl border border-slate-200 bg-slate-50 p-6 md:grid-cols-[1fr_1fr]">
      <div className="space-y-3">
        {field("Quantas pessoas chamam sua empresa por dia?", contatos, setContatos, "contatos/dia")}
        {field("Quanto vale, em média, cada venda?", ticket, setTicket, "R$")}
        {field("Quantas desistem por demora na resposta?", perda, setPerda, "%")}
      </div>
      <div className="flex flex-col justify-center rounded-2xl bg-[#0b2342] p-6 text-white">
        <div className="text-xs font-bold uppercase tracking-widest text-[#7dffb8]">O que você pode estar deixando na mesa</div>
        <div className="mt-2 text-4xl font-black">{brl(valor)}<span className="text-base font-semibold text-white/60">/mês</span></div>
        <p className="mt-2 text-sm text-white/70">{perdidos} pessoas por mês sem resposta rápida. Se só 3 em cada 10 fechassem, esse seria o faturamento que escapa — todo mês.</p>
      </div>
    </div>
  );
}

const FEATURES = [
  { icon: Bot, t: "Atendente de IA no WhatsApp", d: "Responde em segundos, 24h, com texto ou áudio, entende áudio do cliente e fala como a sua empresa." },
  { icon: CalendarDays, t: "Agenda sozinha", d: "Oferece horários livres do seu Google Agenda e marca reuniões com link do Google Meet." },
  { icon: CreditCard, t: "Cobra sozinha", d: "Gera link de pagamento Pix, cartão ou boleto pelo Asaas no meio da conversa." },
  { icon: KanbanSquare, t: "CRM Kanban automático", d: "Cada lead entra no funil e anda sozinho: novo, em atendimento, agendado, fechado." },
  { icon: MessageCircle, t: "WhatsApp, Instagram e Facebook", d: "Todas as conversas num lugar só, com até 4 números de WhatsApp por empresa." },
  { icon: Users, t: "Agentes de IA especialistas", d: "Um agente receptivo, outro SDR que qualifica e faz follow-up: cada um com voz e rosto." },
  { icon: Store, t: "Vitrine de produtos", d: "A IA envia fotos, vídeos, preço e link de pagamento do produto que o cliente pediu." },
  { icon: Wallet, t: "Financeiro e aviso de venda", d: "Saldo, cobranças e o som da caixa registradora no celular a cada pagamento recebido." },
  { icon: Building, t: "Equipe e Escritório Virtual", d: "Vendedores com comissão automática, contador com acesso próprio e escritório online da equipe." },
  { icon: Megaphone, t: "Prospecção e disparo em massa", d: "Busca empresas, dispara por WhatsApp e SMS com variações de texto feitas pela IA." },
  { icon: Globe, t: "Gerador de sites com IA", d: "Sites profissionais em minutos para você ou para vender aos seus clientes (plano Agência)." },
  { icon: Mic, t: "Voz e Secretário por voz", d: "Respostas em áudio com voz realista e um secretário que você comanda falando." },
  { icon: BarChart3, t: "Métricas e Centro de Comando", d: "Tudo o que acontece no atendimento e nas vendas numa tela só." },
  { icon: Bell, t: "Notificações no celular", d: "Instale o painel como app e receba cada venda e cada lead na hora." },
];

const FAQ = [
  ["Preciso saber mexer com tecnologia?", "Não. Você conecta o WhatsApp lendo um QR Code, escreve como sua empresa atende (ou deixa a IA criar o texto) e pronto. O painel é em português e tem passo a passo."],
  ["A IA vai falar besteira com meus clientes?", "Ela responde com base no treinamento que você define, e você pode pausar a IA e assumir a conversa a qualquer momento. Quando o cliente pede um humano, ela transfere."],
  ["Funciona com o número que eu já uso?", "Sim. Você conecta o WhatsApp que já usa pelo QR Code. Nos planos maiores dá para conectar mais números, cada um com um agente diferente."],
  ["Como recebo o acesso?", "Você escolhe o plano, preenche seus dados e paga por Pix, cartão ou boleto. Assim que o pagamento é confirmado, o painel é liberado automaticamente e você recebe o acesso no WhatsApp e no e-mail."],
  ["E se eu não gostar?", "Você tem 7 dias de garantia. Pede o estorno pelo próprio painel e o valor volta: no Pix para a conta de origem, no cartão como crédito na fatura em até 10 dias úteis, e no boleto o Asaas envia um link para você informar os dados bancários (taxa de R$ 5,00)."],
  ["Tem fidelidade?", "Não. A assinatura é mensal ou anual e renova automaticamente. Se não renovar, o acesso é pausado até o pagamento."],
  ["O que são 'chaves de IA'?", "É a conta de inteligência artificial (OpenAI ou Google Gemini) que faz a IA funcionar. Você pode usar a sua ou escolher a opção com chaves inclusas e não configurar nada."],
];

function Offer() {
  const sp = useSearchParams();
  const ref = (sp.get("ref") ?? "").replace(/[^\w-]/g, "");
  const setor = (sp.get("setor") ?? "").replace(/[^\w-]/g, "");
  const [info, setInfo] = useState<{ plans: PlanPrices; vsl: { url: string; revealSeconds: number } } | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [ciclo, setCiclo] = useState<"mensal" | "anual">("mensal");
  const [keys, setKeys] = useState(false);
  const [open, setOpen] = useState<number | null>(0);
  const offerRef = useRef<HTMLDivElement>(null);

  const reveal = useCallback(() => {
    setRevealed(true);
    try { localStorage.setItem("scala_vsl_done", "1"); } catch { /* ignore */ }
    setTimeout(() => offerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
  }, []);
  useEffect(() => {
    fetch("/api/public/signup").then((r) => r.json()).then((d) => {
      setInfo(d);
      let done = false;
      try { done = localStorage.getItem("scala_vsl_done") === "1"; } catch { /* ignore */ }
      if (done || !d.vsl?.url || sp.get("ver") === "oferta") setRevealed(true); // já assistiu, sem vídeo ou link direto
      else if (d.vsl.revealSeconds > 0) setTimeout(() => setRevealed(true), d.vsl.revealSeconds * 1000);
    }).catch(() => setRevealed(true));
  }, [sp]);
  const link = (id: string, keysOk: boolean) => `/assinar/${id}?ciclo=${ciclo}${keys && keysOk ? "&chaves=1" : ""}${setor ? `&setor=${setor}` : ""}${ref ? `&ref=${ref}` : ""}`;
  const goPlans = () => document.getElementById("planos")?.scrollIntoView({ behavior: "smooth" });

  return (
    <main className="min-h-screen bg-white text-[#0b2342] [font-family:Inter,system-ui,sans-serif]">
      {/* Topo */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <img src="/brand/scala-logo.png" alt="Scala AI" className="h-14 w-auto" />
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm font-semibold text-slate-500 hover:text-[#1565c0]">Já sou cliente</Link>
            {revealed && <button onClick={goPlans} className={`rounded-full px-4 py-2 text-sm font-bold text-white shadow-lg ${GRAD}`}>Ver planos</button>}
          </div>
        </div>
      </header>

      {/* Hero + VSL */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-r from-[#1565c0]/15 via-[#0e8fa8]/10 to-[#1fbf73]/15 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-10 md:pt-14 xl:grid xl:grid-cols-[300px_minmax(0,1fr)] xl:items-center xl:gap-12">
          <div className="hidden xl:flex xl:items-center xl:justify-center">
            <img src="/brand/scala-logo.png" alt="Scala AI" className="w-full max-w-[300px] drop-shadow-[0_20px_40px_rgba(21,101,192,0.18)]" />
          </div>
          <div className="mx-auto max-w-4xl text-center">
          <img src="/brand/scala-logo.png" alt="Scala AI" className="mx-auto mb-5 h-36 w-auto md:h-44 xl:hidden" />
          <span className="inline-flex items-center gap-2 rounded-full border border-[#1fbf73]/30 bg-[#1fbf73]/10 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[#12965a]"><Zap className="h-3.5 w-3.5" /> Para empreendedores que perdem clientes no WhatsApp</span>
          <h1 className="mt-5 text-3xl font-black leading-tight md:text-5xl">Seu WhatsApp <span className={TEXT_GRAD}>atendendo, agendando e vendendo sozinho</span> — 24 horas por dia</h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 md:text-lg">Assista ao vídeo até o final. Em poucos minutos você vai ver como parar de perder clientes por demora no atendimento, sem contratar mais ninguém.</p>
          <div className="mt-8"><Vsl url={info?.vsl.url ?? ""} onEnd={reveal} /></div>
          {!revealed && <p className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-slate-500"><Lock className="h-4 w-4" /> As condições e os planos aparecem aqui embaixo assim que o vídeo terminar.</p>}
          </div>
        </div>
      </section>

      {/* Oferta (só depois da VSL) */}
      {revealed && (
        <div ref={offerRef} className="animate-[fadeIn_.8s_ease]">
          {/* S — Situação */}
          <section className="bg-slate-50 py-16">
            <div className="mx-auto max-w-5xl px-4">
              <h2 className="text-center text-2xl font-black md:text-4xl">Me diz se isso parece com o seu dia</h2>
              <div className="mt-8 grid gap-4 md:grid-cols-2">
                {[
                  [Clock, "O cliente chama às 22h e só recebe resposta no dia seguinte — quando já fechou com outro."],
                  [MessageCircle, "Você responde a mesma pergunta sobre preço e horário dezenas de vezes por dia."],
                  [CalendarDays, "A agenda está no papel, na cabeça ou em uma planilha que ninguém atualiza."],
                  [Wallet, "Cobrar é mandar a chave Pix na mão e ficar conferindo o extrato para saber quem pagou."],
                ].map(([I, t], i) => {
                  const Ic = I as typeof Clock;
                  return <div key={i} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5"><Ic className="h-6 w-6 shrink-0 text-[#1565c0]" /><p className="text-slate-700">{t as string}</p></div>;
                })}
              </div>
            </div>
          </section>

          {/* P + I — Problema e Implicação */}
          <section className="py-16">
            <div className="mx-auto max-w-5xl px-4">
              <div className="text-center">
                <span className="inline-flex items-center gap-2 rounded-full bg-red-50 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-red-600"><TrendingDown className="h-3.5 w-3.5" /> O problema real</span>
                <h2 className="mt-4 text-2xl font-black md:text-4xl">Sua empresa não tem falta de cliente. <span className={TEXT_GRAD}>Tem falta de tempo para atender todos.</span></h2>
                <p className="mx-auto mt-4 max-w-3xl text-slate-600">Quem chama no WhatsApp quer resposta agora. A cada minuto sem retorno, a chance de venda cai — e o cliente vai para o concorrente que respondeu primeiro. Você não vê esse prejuízo no extrato, mas ele está lá todo mês. Faça a conta:</p>
              </div>
              <div className="mt-8"><LossCalc /></div>
            </div>
          </section>

          {/* N — Necessidade de solução */}
          <section className="bg-[#0b2342] py-16 text-white">
            <div className="mx-auto max-w-5xl px-4 text-center">
              <h2 className="text-2xl font-black md:text-4xl">E se o seu WhatsApp respondesse em segundos, agendasse e cobrasse <span className="bg-gradient-to-r from-[#5fb3ff] to-[#7dffb8] bg-clip-text text-transparent">sem você tocar no celular?</span></h2>
              <div className="mt-8 grid gap-4 text-left md:grid-cols-3">
                {["Você dorme e a IA continua atendendo, tirando dúvidas e marcando horários.", "Cada conversa vira um lead organizado no funil, com etiqueta e próximo passo.", "O cliente paga pelo link e você escuta o som da caixa registradora no celular."].map((t) => (
                  <div key={t} className="rounded-2xl border border-white/10 bg-white/5 p-5"><Check className="mb-2 h-6 w-6 text-[#7dffb8]" /><p className="text-white/85">{t}</p></div>
                ))}
              </div>
              <p className="mx-auto mt-8 max-w-2xl text-lg font-semibold">Foi exatamente para isso que criamos a <span className="text-[#7dffb8]">Scala AI</span>.</p>
            </div>
          </section>

          {/* Solução — tudo o que o sistema faz */}
          <section className="py-16">
            <div className="mx-auto max-w-6xl px-4">
              <div className="text-center">
                <img src="/brand/scala-logo.png" alt="Scala AI" className="mx-auto h-24 w-auto" />
                <h2 className="mt-3 text-2xl font-black md:text-4xl">Tudo o que sua empresa precisa para atender e vender, num só painel</h2>
              </div>
              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {FEATURES.map(({ icon: I, t, d }) => (
                  <div key={t} className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-1 hover:shadow-xl">
                    <span className={`flex h-11 w-11 items-center justify-center rounded-xl text-white ${GRAD}`}><I className="h-5 w-5" /></span>
                    <h3 className="mt-3 font-black">{t}</h3>
                    <p className="mt-1 text-sm text-slate-600">{d}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Como funciona */}
          <section className="bg-slate-50 py-16">
            <div className="mx-auto max-w-5xl px-4">
              <h2 className="text-center text-2xl font-black md:text-4xl">Comece hoje, em 3 passos</h2>
              <div className="mt-8 grid gap-4 md:grid-cols-3">
                {[[Sparkles, "1. Escolha o plano", "Mensal ou anual, com suas chaves de IA ou com tudo incluso."], [CreditCard, "2. Pague como preferir", "Pix, cartão ou boleto. O painel é liberado sozinho assim que o pagamento é confirmado."], [QrCode, "3. Conecte o WhatsApp", "Leia o QR Code, ajuste o treinamento da IA e ela começa a atender."]].map(([I, t, d], i) => {
                  const Ic = I as typeof Sparkles;
                  return <div key={i} className="rounded-2xl border border-slate-200 bg-white p-6 text-center"><Ic className="mx-auto h-8 w-8 text-[#0e8fa8]" /><h3 className="mt-3 font-black">{t as string}</h3><p className="mt-1 text-sm text-slate-600">{d as string}</p></div>;
                })}
              </div>
            </div>
          </section>

          {/* Planos */}
          <section id="planos" className="scroll-mt-20 py-16">
            <div className="mx-auto max-w-6xl px-4">
              <div className="text-center">
                <h2 className="text-2xl font-black md:text-4xl">Escolha o plano ideal para a sua empresa</h2>
                <p className="mt-2 text-slate-600">Liberação automática após o pagamento · garantia de 7 dias · sem fidelidade</p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <div className="inline-flex rounded-full border border-slate-200 p-1">{(["mensal", "anual"] as const).map((c) => <button key={c} onClick={() => setCiclo(c)} className={`rounded-full px-4 py-1.5 text-sm font-bold ${ciclo === c ? `${GRAD} text-white` : "text-slate-500"}`}>{c === "mensal" ? "Mensal" : "Anual (2 meses grátis)"}</button>)}</div>
                  <div className="inline-flex rounded-full border border-slate-200 p-1">{[false, true].map((k) => <button key={String(k)} onClick={() => setKeys(k)} className={`rounded-full px-4 py-1.5 text-sm font-bold ${keys === k ? `${GRAD} text-white` : "text-slate-500"}`}>{k ? "Chaves de IA inclusas" : "Minhas chaves de IA"}</button>)}</div>
                </div>
              </div>
              <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {PLANS.map((p) => {
                  const pr = info?.plans[p.id];
                  const k = keys && p.keysOption;
                  const v = pr ? (ciclo === "anual" ? (k ? pr.yearlyKeys : pr.yearly) : (k ? pr.monthlyKeys : pr.monthly)) : null;
                  const top = p.id === "negocio";
                  return (
                    <div key={p.id} className={`relative flex flex-col rounded-3xl bg-white p-6 ${top ? `shadow-[0_24px_60px_rgba(21,101,192,0.25)] ring-2 ring-[#0e8fa8]` : "border border-slate-200"}`}>
                      {top && <span className={`absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-[11px] font-bold text-white ${GRAD}`}>Mais escolhido</span>}
                      <div className={`text-sm font-black uppercase tracking-wider ${TEXT_GRAD}`}>{p.name}</div>
                      <div className="text-xs text-slate-500">{p.tagline}</div>
                      <div className="mt-3 text-3xl font-black">{v === null ? "…" : brl(v)}<span className="text-sm font-semibold text-slate-400">/{ciclo === "anual" ? "ano" : "mês"}</span></div>
                      {keys && !p.keysOption && <div className="text-[11px] text-slate-400">usa suas próprias chaves de IA</div>}
                      <ul className="mt-4 space-y-1.5 text-sm">{p.highlights.map((h) => <li key={h} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#1fbf73]" />{h}</li>)}</ul>
                      <div className="mt-4 flex-1 rounded-2xl bg-slate-50 p-3">
                        <div className="text-[11px] font-black uppercase tracking-wider text-[#0e8fa8]">Ideal para</div>
                        <ul className="mt-1 space-y-0.5 text-xs text-slate-600">{p.segments.map((s) => <li key={s}>• {s}</li>)}</ul>
                      </div>
                      <Link href={link(p.id, p.keysOption)} className={`mt-5 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-black ${top ? `${GRAD} text-white shadow-lg` : "border-2 border-[#0e8fa8] text-[#0e8fa8] hover:bg-[#0e8fa8]/5"}`}><Rocket className="h-4 w-4" /> Quero o {p.name}</Link>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Garantia */}
          <section className="py-10">
            <div className="mx-auto max-w-4xl px-4">
              <div className="flex flex-col items-center gap-8 rounded-3xl border-2 border-[#1fbf73]/40 bg-white p-8 text-center shadow-[0_20px_60px_rgba(21,101,192,0.12)] md:flex-row md:text-left">
                <img src="/brand/garantia-7-dias.jpg" alt="7 dias de garantia – 100% do dinheiro de volta" className="w-64 shrink-0 md:w-80" />
                <div>
                  <h3 className="text-2xl font-black">Garantia incondicional de 7 dias</h3>
                  <p className="mt-2 text-slate-600">Use o painel por 7 dias. Se não fizer sentido para a sua empresa, peça o estorno pelo próprio painel, sem burocracia. Pix volta para a conta de origem; cartão vira crédito na fatura em até 10 dias úteis; boleto recebe um link do Asaas para informar os dados bancários (taxa de R$ 5,00). O risco é todo nosso.</p>
                </div>
              </div>
            </div>
          </section>

          {/* FAQ */}
          <section className="bg-slate-50 py-16">
            <div className="mx-auto max-w-3xl px-4">
              <h2 className="text-center text-2xl font-black md:text-4xl">Perguntas frequentes</h2>
              <div className="mt-8 space-y-2">
                {FAQ.map(([q, a], i) => (
                  <div key={q} className="rounded-2xl border border-slate-200 bg-white">
                    <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left font-bold">{q}<ChevronDown className={`h-5 w-5 shrink-0 text-[#0e8fa8] transition ${open === i ? "rotate-180" : ""}`} /></button>
                    {open === i && <p className="px-5 pb-4 text-sm text-slate-600">{a}</p>}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* CTA final */}
          <section className="py-16">
            <div className={`mx-auto max-w-5xl rounded-[32px] px-6 py-12 text-center text-white ${GRAD}`}>
              <h2 className="text-2xl font-black md:text-4xl">Cada dia sem resposta automática é cliente indo para o concorrente.</h2>
              <p className="mx-auto mt-3 max-w-2xl text-white/90">Ative a Scala AI hoje e amanhã sua empresa já acorda com conversas respondidas, horários marcados e pagamentos no caixa.</p>
              <button onClick={goPlans} className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-base font-black text-[#1565c0] shadow-xl"><Rocket className="h-5 w-5" /> Escolher meu plano agora</button>
            </div>
          </section>
        </div>
      )}

      {/* Rodapé */}
      <footer className="border-t border-slate-100 bg-white py-8">
        <div className="mx-auto max-w-5xl px-4 text-center">
          <img src="/brand/scala-logo.png" alt="Scala AI" className="mx-auto h-14 w-auto opacity-90" />
          <p className="mx-auto mt-4 max-w-3xl text-xs leading-relaxed text-slate-500">© 2026 DRB Corporation Digital. Todos os direitos reservados. Nenhuma parte deste material pode ser reproduzida, distribuída ou transmitida por qualquer forma ou meio sem a autorização prévia por escrito da empresa.</p>
        </div>
      </footer>
      <style>{`@keyframes fadeIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}`}</style>
    </main>
  );
}

export default function Page() {
  return <Suspense><Offer /></Suspense>;
}
