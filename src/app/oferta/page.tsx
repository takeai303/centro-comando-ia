"use client";
import { TrialButton } from "@/components/TrialButton";
// Página de vendas Scala AI com VSL: a oferta (copy SPIN + storytelling, áreas da plataforma, planos, garantia) só aparece quando o vídeo termina.
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Lock, Check, Bot, CalendarDays, Wallet, Users, Building, Megaphone, Radar, HeartHandshake, MapPin, Coffee,
  Clock, TrendingDown, Sparkles, ChevronDown, Zap, QrCode, CreditCard, Rocket, Play, Quote, X, MessagesSquare, Target, Globe, Search,
  Package,
  PhoneCall,
} from "lucide-react";
import { PLANS, PROMO, CHECKOUT_LINKS, type PlanPrices, type PlanTier } from "@/lib/modules";
import { PlanChannels } from "@/components/BrandLogos";
import { GoogleReviews } from "@/components/GoogleReviews";
import { PLAN_SAVINGS, savingTotal, money0 } from "@/lib/plan-savings";

/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
const GRAD = "bg-gradient-to-r from-[#22c55e] to-[#38bdf8]";
const TEXT_GRAD = "bg-gradient-to-r from-[#16a34a] via-[#22c55e] to-[#0ea5e9] bg-clip-text text-transparent";
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 2 });
declare global { interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void } }

// ---------- Player da VSL (YouTube, Vimeo ou MP4) com aviso de "terminou" ----------
function ytId(u: string) { return u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1] ?? ""; }
function vimeoId(u: string) { return u.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1] ?? ""; }

function Vsl({ url, onEnd, poster, lock = false }: { url: string; onEnd: () => void; poster?: string; lock?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  // VSL travada: não deixa adiantar o vídeo (só voltar até onde já assistiu) nem acelerar
  const maxT = useRef(0);
  const vRef = useRef<HTMLVideoElement>(null);
  const guard = {
    onTimeUpdate: () => { const v = vRef.current; if (v && !v.seeking && v.currentTime > maxT.current) maxT.current = v.currentTime; },
    onSeeking: () => { const v = vRef.current; if (v && v.currentTime > maxT.current + 0.6) v.currentTime = maxT.current; },
    onRateChange: () => { const v = vRef.current; if (v && v.playbackRate !== 1) v.playbackRate = 1; },
  };
  const yt = ytId(url);
  const vm = vimeoId(url);
  useEffect(() => {
    if (!yt) return;
    let player: any;
    const make = () => {
      player = new window.YT.Player(box.current, {
        videoId: yt, width: "100%", height: "100%",
        playerVars: { rel: 0, modestbranding: 1, playsinline: 1, controls: lock ? 0 : 1, disablekb: lock ? 1 : 0 },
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
  }, [yt, onEnd, lock]);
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
          : url ? <video ref={vRef} src={url} poster={poster} controls playsInline preload="metadata" className="absolute inset-0 h-full w-full bg-[#071a2e]" onEnded={onEnd} {...(lock ? { ...guard, controlsList: "nodownload noplaybackrate", disablePictureInPicture: true, onContextMenu: (e: React.MouseEvent) => e.preventDefault() } : {})} />
          : <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/80"><Play className="h-14 w-14 rounded-full bg-white/10 p-4" /><span className="text-sm">Vídeo em breve</span></div>}
      </div>
    </div>
  );
}

// ---------- Calculadora de implicação (SPIN: quanto custa não responder) ----------
// ---------- Calculadora de implicação (SPIN): quanto custa ficar sem a plataforma ----------
function LossCalc() {
  const [contatos, setContatos] = useState(20);
  const [ticket, setTicket] = useState(300);
  const [perda, setPerda] = useState(30);
  const [salario, setSalario] = useState(2500);
  const perdidos = Math.round(contatos * 30 * (perda / 100));
  const vendas = perdidos * ticket * 0.3; // se 3 em cada 10 fechassem
  const equipe = salario * 1.8; // salário + encargos e benefícios (aprox.)
  const total = vendas + equipe;
  const field = (label: string, v: number, set: (n: number) => void, suf = "") => (
    <label className="block text-sm">
      <span className="text-slate-600">{label}</span>
      <div className="mt-1 flex items-center rounded-xl border border-slate-200 bg-white px-3">
        <input type="number" min={0} value={v} onChange={(e) => set(Math.max(0, Number(e.target.value)))} className="w-full bg-transparent py-2.5 font-bold text-[#0b2342] outline-none" />
        <span className="whitespace-nowrap text-xs text-slate-400">{suf}</span>
      </div>
    </label>
  );
  return (
    <div className="grid gap-6 rounded-3xl border border-slate-200 bg-slate-50 p-6 md:grid-cols-[1fr_1fr]">
      <div className="grid gap-3 sm:grid-cols-2">
        {field("Contatos que chegam por dia", contatos, setContatos, "por dia")}
        {field("Valor médio de uma venda", ticket, setTicket, "R$")}
        {field("Quantos desistem por demora ou fora do horário", perda, setPerda, "%")}
        {field("Salário de 1 atendente/vendedor", salario, setSalario, "R$/mês")}
      </div>
      <div className="flex flex-col justify-center rounded-2xl bg-[#0b2342] p-6 text-white">
        <div className="text-xs font-bold uppercase tracking-widest text-[#7dffb8]">Quanto custa continuar como está</div>
        <div className="mt-2 text-4xl font-black">{brl(total)}<span className="text-base font-semibold text-white/60">/mês</span></div>
        <ul className="mt-3 space-y-1 text-sm text-white/75">
          <li>• {brl(vendas)} em vendas que escapam ({perdidos} pessoas sem resposta a tempo; se só 3 em 10 fechassem)</li>
          <li>• {brl(equipe)} para manter 1 pessoa a mais no comercial (salário + encargos)</li>
        </ul>
        <p className="mt-3 text-xs text-white/50">Em 12 meses: {brl(total * 12)}. E isso sem contar o seu tempo.</p>
      </div>
    </div>
  );
}

// Áreas da plataforma: não é "só uma IA de WhatsApp", é a operação comercial inteira no piloto automático
const AREAS = [
  { icon: Bot, t: "Vendas automatizadas", d: "Vendedores de IA receptivos e ativos, com conversa humanizada, por texto e por áudio.", items: ["Atendem em segundos, 24h por dia, 7 dias por semana", "Vários vendedores de IA, um para cada número ou produto", "Mostram o produto, quebram objeções e enviam o link de pagamento", "Gerador de prompt com IA: responda poucas perguntas e o vendedor sai treinado"] },
  { icon: MessagesSquare, t: "Todos os canais em um lugar", d: "WhatsApp, Instagram Direct e Messenger com a mesma IA atendendo.", items: ["Facebook e Instagram conectados em 1 clique, sem copiar token", "Todas as conversas em cards, com etiquetas e etapa do funil", "Você vê na hora quem está atendendo: a IA ou alguém da equipe", "Atendimento ao vivo no escritório virtual: veja quem está falando com qual cliente"] },
  { icon: Radar, t: "Prospecção ativa de clientes", d: "A plataforma vai atrás do cliente, em vez de esperar ele chamar.", items: ["Extensão grátis do Google Maps: captura telefone, fotos e endereço das empresas", "Busca por CNAE com o nome do dono e dos sócios para abordar certo", "Importação da sua lista e SDR de IA que aborda, qualifica e faz follow-up", "LinkedIn no automático (integração com o Snov.io): convite e mensagens em sequência", "Prévias de site disparadas em massa para empresas sem site", "No plano Grande Empresa & Agência"] },
  { icon: Target, t: "Tráfego pago com IA", d: "Conecte a conta de anúncios da Meta e tenha um gestor de tráfego analisando tudo.", items: ["Todas as campanhas desde o início: CPA, CPC, CTR, ROAS e frequência", "A IA diz o que escalar, otimizar ou pausar em cada campanha", "Cria campanhas com criativos e público (em liberação pela Meta)", "Relatório completo em PDF, pronto para enviar"] },
  { icon: Search, t: "Espião de anúncios", d: "Veja o que os concorrentes e grandes anunciantes estão escalando.", items: ["Anúncios do Facebook, Instagram, Google e TikTok", "Selo de anúncio vencedor: 30+ dias no ar e muitas variações", "A IA explica a estratégia e cria uma versão original para você"] },
  { icon: Users, t: "Time de especialistas IA", d: "Os profissionais que você teria que contratar, trabalhando para você.", items: ["Copywriter, gestor de tráfego, web designer e social media", "Consultor jurídico e consultor contábil", "Criativos com imagem gerados na hora, prontos para postar"] },
  { icon: Globe, t: "Sites prontos para vender", d: "Crie sites premium para os seus clientes e cobre todo mês.", items: ["Site completo, Página de Vendas ou Link na Bio do Instagram", "Vídeo do ramo em todos os sites (pizza, barbearia, clínica…)", "Prévia automática com as fotos do Google de cada empresa", "Link de pagamento e mensalidade cobrados sozinhos"] },
  { icon: CalendarDays, t: "Agendamentos automáticos", d: "Reuniões e horários marcados sem troca de mensagens.", items: ["Oferece horários livres da sua agenda", "Envia o link da reunião por e-mail e WhatsApp", "Lembretes automáticos"] },
  { icon: Megaphone, t: "Marketing em todos os canais", d: "Divulgue serviços e produtos para a sua base com hora marcada.", items: ["Disparos em massa no WhatsApp e por SMS (a partir do Pequena e Média Empresa)", "API Oficial do WhatsApp (Meta) com modelos aprovados", "E-mails em sequência que param sozinhos quando o cliente responde", "Reels e posts no Instagram agendados pelo painel (em liberação pela Meta)", "Funis de vendas com recuperação de checkout no WhatsApp e e-mail", "Relatório de aberturas, cliques, respostas e conversões"] },
  { icon: HeartHandshake, t: "Acompanhamento de clientes", d: "Ninguém mais fica esquecido no meio do caminho.", items: ["CRM em funil com cada conversa organizada", "Follow-up automático de quem sumiu", "Histórico completo de cada cliente"] },
  { icon: Wallet, t: "Gestão financeira completa", d: "O dinheiro do negócio na palma da mão.", items: ["Gráfico de faturamento por mês, por ano e de todo o período", "Cobrança automática por Pix e cartão", "Relatório para o contador e emissão de nota fiscal"] },
  { icon: Building, t: "Gestão de time", d: "Sua equipe conectada, de onde estiver.", items: ["Escritório virtual visto de cima, com a sua logo e o time de IA", "Link de reunião no Google Meet ou Teams para todos", "Escritório virtual com chat da equipe", "Vendedores com comissão automática", "Acompanhamento de quem está online e vendendo"] },
  { icon: Package, t: "Vitrine com controle de estoque", d: "Produtos digitais ilimitados e, para quem vende produto físico, estoque que se controla sozinho.", items: ["Cada venda paga baixa o estoque automaticamente", "Alerta de estoque baixo e histórico de entradas e saídas", "Esgotado: a IA e o checkout param de vender até você repor"] },
  { icon: Bot, t: "Comande tudo pelo Claude", d: "Conecte o painel ao Claude e peça em português.", items: ["Campanhas e posts no Instagram pelo Claude (em liberação pela Meta)", "Treina a IA de atendimento, dá entrada no estoque, dispara mensagens", "Tudo registrado no painel, com confirmação antes de gastar"] },
  { icon: PhoneCall, t: "Ligações com IA (em breve)", d: "Uma IA humanizada que liga para os seus leads, conversa por voz e marca a reunião para o seu time de vendas.", items: ["Liga para quem acabou de chegar, enquanto o interesse está quente", "Voz natural, sem robô, com a mesma inteligência do WhatsApp", "Inclusa no Grande Empresa & Agência; no Pequena e Média Empresa, adicional por conexão"] },
  { icon: Sparkles, t: "Inteligência para decidir", d: "Pergunte e a IA responde com os dados do seu negócio.", items: ["Assistente por voz que executa comandos", "Métricas e Centro de Comando", "Aviso de cada venda no celular, com som de caixa registradora"] },
];

// Dores e ganhos por tipo de negócio
const SEGMENTS = [
  { icon: CalendarDays, t: "Negócios que vivem de agenda", who: "Manicure, salão, barbearia, clínica, dentista, psicóloga, nutricionista, fisioterapeuta, personal", plan: "Autônomo ou Pequena e Média Empresa",
    pains: ["Você para o atendimento para responder WhatsApp", "Cliente marca e não aparece, e o horário fica vazio", "Quem chama à noite fica sem resposta e marca com outro", "Você nem sabe quanto entrou no mês"],
    wins: ["A IA responde na hora, mostra os horários livres e agenda sozinha", "Confirma e lembra o cliente antes do horário", "Cobra o sinal por Pix ou cartão para garantir o horário", "Você atende em paz e a agenda enche"] },
  { icon: Megaphone, t: "Negócios que vivem de vender", who: "Lojas, delivery, e-commerce, imobiliárias, infoprodutores, concessionárias, cursos", plan: "Pequena e Média Empresa",
    pains: ["O lead esfria enquanto ninguém responde", "Vendedor esquece de fazer follow-up", "Você paga anúncio e não sabe o que deu retorno", "Gasta com site, ferramentas e disparo separados"],
    wins: ["A IA mostra o produto, quebra objeções e manda o link de pagamento", "Follow-up automático de quem sumiu", "Disparos em massa no WhatsApp e SMS com hora marcada", "1 site profissional grátis, sem pagar domínio nem hospedagem"] },
  { icon: Rocket, t: "Empresas que querem escalar e agências", who: "Redes, franquias, B2B, agências de marketing, gestores de tráfego", plan: "Grande Empresa & Agência",
    pains: ["A folha de pagamento cresce mais que o faturamento", "Agência e gestor de tráfego custam caro e entregam pouco", "O time comercial não dá conta de prospectar", "Cada área usa uma ferramenta diferente"],
    wins: ["Prospecção ativa no Google, por CNAE e no LinkedIn, mais e-mail marketing em sequência", "Tráfego pago com IA e espião de anúncios dos concorrentes", "Sites para vender aos seus clientes, com mensalidade recorrente", "Time de especialistas IA: copywriter, tráfego, web designer, social media, jurídico e contábil"] },
];

// O que cada plano substitui (valores médios de mercado)
const SAVINGS = ([["essencial", "Autônomo", "R$ 29,90 no 1º mês"], ["negocio", "Pequena e Média Empresa", "R$ 397/mês"], ["agencia", "Grande Empresa & Agência", "R$ 1.197/mês"]] as const).map(([id, plan, price]) => ({
  plan, price, top: id === "negocio", total: money0(savingTotal(id)), items: PLAN_SAVINGS[id].items.map(([t, v]) => [t, money0(v)] as [string, string]),
}));

const FAQ = [
  ["Isso é só mais uma IA de WhatsApp?", "Não. A IA de WhatsApp é uma parte. A Scala AI é uma plataforma de marketing e vendas que reúne atendimento em todos os canais, prospecção ativa, agendamentos, disparos por WhatsApp, e-mail e SMS, tráfego pago com IA, sites, gestão financeira e gestão de time num painel só."],
  ["Qual plano é para mim?", "Se você atende e vende sozinho (manicure, psicóloga, personal, barbeiro), o Autônomo. Se você tem equipe e precisa organizar vendas e dinheiro (clínicas, salões, lojas), a Pequena e Média Empresa, que é o mais escolhido. Se você quer escalar sem contratar agência, gestor de tráfego, designer, advogado e contador, ou é uma agência, o Grande Empresa & Agência: ele vem com 4 vendedores de IA, um time de especialistas IA, prospecção no Google, CNAE e LinkedIn e e-mail marketing."],
  ["Posso começar pagando pouco?", "Sim. O plano Autônomo começa por R$ 29,90 no primeiro mês, com a inteligência artificial já ligada (você não precisa configurar chave nenhuma). A partir do segundo mês fica R$ 49,90/mês, sem fidelidade: cancele quando quiser. E ainda tem a garantia de 7 dias."],
  ["Preciso ter chave da OpenAI?", "Não precisa. Na oferta do Autônomo (R$ 29,90 no 1º mês e R$ 49,90 depois) a IA já vem ligada com a nossa chave. No Pequena e Média Empresa você pode escolher \"Use a nossa chave\" (R$ 794/mês) ou conectar a sua própria chave e pagar R$ 397/mês. No Grande Empresa & Agência você usa a sua chave, com passo a passo em vídeo no painel."],
  ["Dá para controlar estoque?", "Sim. Na vitrine, produtos digitais e serviços são ilimitados. Para produto físico, cada venda paga baixa o estoque sozinha, você recebe alerta de estoque baixo e, quando esgota, a IA e o checkout param de vender aquele item."],
  ["Como funciona o site grátis?", "No plano Pequena e Média Empresa você ganha 1 site profissional para a sua empresa, com 2 atualizações por mês. Você não paga criação, domínio nem hospedagem: é só enviar a logo e as informações pelo WhatsApp do suporte."],
  ["Serve para o meu tipo de negócio?", "Serve para qualquer negócio que vende e atende clientes: clínicas, imobiliárias, lojas, prestadores de serviço, infoprodutores, empresas B2B e agências. Do pequeno, que ainda não pode contratar, ao grande, que quer escalar sem inchar a equipe."],
  ["Vou ter que demitir alguém?", "Não é sobre isso. É sobre tirar da sua equipe o trabalho repetitivo, para ela render mais. E, quando precisar contratar, você contrata para a operação, não para ficar respondendo mensagem."],
  ["Preciso saber mexer com tecnologia?", "Não. Você conecta o WhatsApp lendo um QR Code, diz como sua empresa atende (ou deixa a IA escrever por você) e pronto. Tudo em português, com passo a passo."],
  ["A IA vai falar besteira com meus clientes?", "Ela responde com base no treinamento que você define. Você pode pausar a IA e assumir qualquer conversa, e ela transfere para um humano quando o cliente pede."],
  ["Como recebo o acesso?", "Você escolhe o plano, preenche seus dados e paga por Pix Automático ou cartão de crédito. Assim que o pagamento é confirmado, o painel é liberado sozinho e o acesso chega no seu WhatsApp e no seu e-mail."],
  ["E se eu não gostar?", "Você tem 7 dias de garantia. Pede o estorno pelo próprio painel: no Pix, o valor volta para a conta de origem; no cartão, aparece como crédito na fatura em até 10 dias úteis."],
  ["Preciso de VPS, servidor ou deixar o computador ligado?", "Não. A Scala AI roda 100% na nuvem. Você não contrata VPS, não instala nada e não precisa deixar computador nem celular ligados: a IA atende, vende, agenda e cobra 24 horas por dia, mesmo com tudo desligado. Você acessa pelo celular, tablet ou computador."],
  ["Emite nota fiscal?", "Sim. Ligando a nota fiscal automática no Financeiro, cada pagamento confirmado gera a nota fiscal de serviço sozinha para o seu cliente, sem você precisar emitir uma por uma."],
  ["Tem fidelidade?", "Não. A assinatura é mensal e renova automaticamente. Se não renovar, o acesso fica pausado até o pagamento."],
];

const noop = () => {};

function Offer() {
  const sp = useSearchParams();
  const ref = (sp.get("ref") ?? "").replace(/[^\w-]/g, "");
  const setor = (sp.get("setor") ?? "").replace(/[^\w-]/g, "");
  const [info, setInfo] = useState<{ plans: PlanPrices; vsl: { url: string; poster?: string; revealSeconds: number }; tour?: { url: string; poster?: string } } | null>(null);
  const [revealed, setRevealed] = useState(false);
  const ciclo = "mensal" as "mensal" | "anual"; // só plano mensal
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
  // Planos vendidos pela PerfectPay: o botão leva direto ao checkout (mantém as UTMs do anúncio)
  const utm = (() => { const q = new URLSearchParams(); for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "src"]) { const v = sp.get(k); if (v) q.set(k, v); } if (ref && !q.get("src")) q.set("src", ref); return q.size ? `?${q}` : ""; })();
  const link = (id: string, keysOk: boolean) => CHECKOUT_LINKS[id as PlanTier] ? `${CHECKOUT_LINKS[id as PlanTier]}${utm}` : `/assinar/${id}?ciclo=${ciclo}${keys && keysOk ? "&chaves=1" : ""}${setor ? `&setor=${setor}` : ""}${ref ? `&ref=${ref}` : ""}${sp.get("de") ? `&de=${encodeURIComponent(sp.get("de")!)}` : ""}`;
  const goPlans = () => document.getElementById("planos")?.scrollIntoView({ behavior: "smooth" });

  // Downsell do Start desligado: o Autônomo (R$ 49,90) já é o plano de entrada
  const [down, setDown] = useState(false);
  useEffect(() => {
    if (!revealed || true) return;
    let shown = false;
    try { shown = sessionStorage.getItem("scala_down") === "1"; } catch { /* ignore */ }
    if (shown) return;
    const show = () => { if (shown) return; shown = true; try { sessionStorage.setItem("scala_down", "1"); } catch { /* ignore */ } setDown(true); };
    const onOut = (e: MouseEvent) => { if (!e.relatedTarget && e.clientY <= 0) show(); };
    const onPop = () => { if (!shown) show(); };
    history.pushState({ scalaDown: 1 }, "");
    document.addEventListener("mouseout", onOut);
    window.addEventListener("popstate", onPop);
    return () => { document.removeEventListener("mouseout", onOut); window.removeEventListener("popstate", onPop); };
  }, [revealed]);
  const startPrice = info?.plans?.start?.monthly ?? 143.4;

  return (
    <main className="min-h-screen bg-white text-[#0b2342] [font-family:Inter,system-ui,sans-serif]">
      {/* Topo */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <img src="/brand/scala-logo.png" alt="Scala AI" className="h-14 w-auto" />
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm font-semibold text-slate-500 hover:text-[#16a34a]">Já sou cliente</Link>
            {revealed && <button onClick={goPlans} className={`rounded-full px-4 py-2 text-sm font-bold text-white shadow-lg ${GRAD}`}>Ver planos</button>}
          </div>
        </div>
      </header>

      {/* Hero + VSL */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-r from-[#16a34a]/15 via-[#16a34a]/10 to-[#22c55e]/15 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-10 md:pt-14 xl:grid xl:max-w-[1680px] xl:grid-cols-[minmax(220px,1fr)_minmax(0,896px)_minmax(220px,1fr)] xl:gap-10">
          <div className="hidden xl:flex xl:items-end xl:justify-start xl:pb-24">
            <img src="/brand/scala-logo.png" alt="Scala AI" className="w-full max-w-[280px] drop-shadow-[0_20px_40px_rgba(21,101,192,0.18)]" />
          </div>
          <div className="mx-auto max-w-4xl text-center">
          <img src="/brand/scala-logo.png" alt="Scala AI" className="mx-auto mb-5 h-36 w-auto md:h-44 xl:hidden" />
          <span className="inline-flex items-center gap-2 rounded-full border border-[#22c55e]/30 bg-[#22c55e]/10 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[#12965a]"><Zap className="h-3.5 w-3.5" /> Plataforma de marketing e vendas com IA</span>
          <h1 className="mt-5 text-3xl font-black leading-tight md:text-5xl">Escale o seu negócio <span className={TEXT_GRAD}>gastando menos, trabalhando menos e lucrando mais</span></h1>
          <p className="mx-auto mt-3 max-w-3xl text-lg font-semibold text-slate-700 md:text-xl">Não é só um atendimento de WhatsApp. É o comercial inteiro da sua empresa no piloto automático: vendas, agendamentos, marketing, tráfego pago, financeiro e equipe.</p>
          <div className="mx-auto mt-5 flex max-w-3xl flex-col items-center justify-center gap-3 rounded-2xl border-2 border-[#22c55e]/40 bg-white/80 px-5 py-4 shadow-[0_10px_40px_rgba(31,191,115,0.15)] sm:flex-row sm:gap-6">
            <div className="flex items-center gap-2"><span className={`text-4xl font-black md:text-5xl ${TEXT_GRAD}`}>100</span><span className="text-left text-sm font-bold leading-tight text-slate-700">vendedores<br />trabalhando 24h</span></div>
            <span className="hidden text-3xl font-black text-slate-300 sm:block">+</span>
            <div className="flex items-center gap-2"><span className={`text-4xl font-black md:text-5xl ${TEXT_GRAD}`}>50</span><span className="text-left text-sm font-bold leading-tight text-slate-700">secretárias<br />sem folga</span></div>
            <span className="text-sm font-semibold text-slate-600 sm:max-w-[180px] sm:text-left">É mais ou menos esse o poder de um só sistema.</span>
          </div>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 md:text-lg">Assista ao vídeo até o final e veja como trocar contratações, agência e ferramentas soltas por um só sistema que vende, agenda, cobra e prospecta 24 horas por dia, enquanto você ganha tempo para viver e para pensar em crescer.</p>
          <div className="mt-8"><Vsl url={info?.vsl.url ?? ""} poster={info?.vsl.poster} onEnd={reveal} lock /></div>
          {!revealed && <p className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-slate-500"><Lock className="h-4 w-4" /> As condições e os planos aparecem aqui embaixo assim que o vídeo terminar.</p>}
          </div>
        </div>
      </section>

      {/* Oferta (só depois da VSL) */}
      {revealed && (
        <div ref={offerRef} className="animate-[fadeIn_.8s_ease]">
          {/* 🎁 Presente: primeira coisa depois do vídeo, a oferta do 1º mês */}
          <section className="bg-gradient-to-b from-emerald-50 to-white py-12 md:py-16">
            <div className="mx-auto max-w-3xl px-4 text-center">
              <style>{`@keyframes giftHop{0%,100%{transform:translateY(0) rotate(0)}30%{transform:translateY(-10px) rotate(-6deg)}60%{transform:translateY(0) rotate(5deg)}}`}</style>
              <div className="inline-block text-6xl md:text-7xl" style={{ animation: "giftHop 1.4s ease-in-out infinite" }}>🎁</div>
              <p className="mt-3 text-sm font-black uppercase tracking-widest text-emerald-600">Seu presente foi liberado</p>
              <h2 className="mt-2 text-3xl font-black md:text-5xl">Seu primeiro mês por R$ 29,90</h2>
              <p className="mx-auto mt-3 max-w-xl text-slate-600 md:text-lg">Plano Autônomo com a IA já ligada: 1 WhatsApp, vendedor de IA 24h, CRM e agenda. Você só conecta o seu WhatsApp. Depois R$ 49,90/mês, sem fidelidade. Vagas limitadas: garanta a sua agora.</p>
              <TrialButton className="mt-7" />
            </div>
          </section>
          {/* S — Situação */}
          <section className="bg-slate-50 py-16">
            <div className="mx-auto max-w-5xl px-4">
              <p className="text-center text-sm font-bold uppercase tracking-widest text-[#16a34a]">Seja sincero com você mesmo</p>
              <h2 className="mt-2 text-center text-2xl font-black md:text-4xl">Quantas destas cenas aconteceram na sua empresa este mês?</h2>
              <div className="mt-8 grid gap-4 md:grid-cols-2">
                {[
                  [Clock, "Um cliente chamou à noite ou no fim de semana e, quando alguém respondeu, ele já tinha comprado do concorrente."],
                  [Users, "A equipe comercial não deu conta de responder todo mundo ao mesmo tempo e várias pessoas simplesmente desistiram."],
                  [TrendingDown, "O mês fechou e a meta comercial, de novo, não foi batida."],
                  [Coffee, "Você passou o dia apagando incêndio, respondendo mensagem e cobrando cliente, sem tempo nenhum para pensar no crescimento."],
                ].map(([I, t], i) => {
                  const Ic = I as typeof Clock;
                  return <div key={i} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5"><Ic className="h-6 w-6 shrink-0 text-[#16a34a]" /><p className="text-slate-700">{t as string}</p></div>;
                })}
              </div>
              <p className="mx-auto mt-8 max-w-3xl text-center text-slate-600">A maioria das empresas que atendemos chegou até nós assim: sem um processo estruturado de atendimento, de qualificação e de operação. Não por falta de vontade, mas porque o dono está ocupado demais fazendo o negócio funcionar.</p>
            </div>
          </section>

          {/* Por tipo de negócio: dores e como a Scala AI resolve */}
          <section className="py-16">
            <div className="mx-auto max-w-6xl px-4">
              <div className="text-center">
                <p className="text-sm font-bold uppercase tracking-widest text-[#16a34a]">Feito para o seu tipo de negócio</p>
                <h2 className="mt-2 text-2xl font-black md:text-4xl">Cada negócio perde dinheiro de um jeito. <span className={TEXT_GRAD}>A Scala AI fecha cada um desses buracos.</span></h2>
              </div>
              <div className="mt-10 grid gap-4 lg:grid-cols-3">
                {SEGMENTS.map((g) => (
                  <div key={g.t} className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                    <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white ${GRAD}`}><g.icon className="h-6 w-6" /></span>
                    <h3 className="mt-3 text-lg font-black">{g.t}</h3>
                    <p className="text-xs font-semibold text-slate-500">{g.who}</p>
                    <div className="mt-4 rounded-2xl bg-red-50 p-4">
                      <b className="text-sm text-red-700">O que acontece hoje</b>
                      <ul className="mt-1.5 space-y-1 text-sm text-slate-700">{g.pains.map((x) => <li key={x} className="flex gap-2"><X className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />{x}</li>)}</ul>
                    </div>
                    <div className="mt-3 flex-1 rounded-2xl bg-[#22c55e]/10 p-4">
                      <b className="text-sm text-[#12965a]">Com a Scala AI</b>
                      <ul className="mt-1.5 space-y-1 text-sm text-slate-700">{g.wins.map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22c55e]" />{x}</li>)}</ul>
                    </div>
                    <p className="mt-3 text-xs font-bold text-[#16a34a]">Plano indicado: {g.plan}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* P — Problema */}
          <section className="py-16">
            <div className="mx-auto max-w-5xl px-4">
              <div className="text-center">
                <span className="inline-flex items-center gap-2 rounded-full bg-red-50 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-red-600"><TrendingDown className="h-3.5 w-3.5" /> O problema de verdade</span>
                <h2 className="mt-4 text-2xl font-black md:text-4xl">O seu negócio não tem falta de cliente. <span className={TEXT_GRAD}>Ele depende demais de você.</span></h2>
                <p className="mx-auto mt-4 max-w-3xl text-slate-600">Se você para, o comercial para. Se a equipe demora, o lead esfria. Se ninguém responde fora do horário, a venda vai embora. E para resolver, o caminho de sempre é contratar mais gente: mais salário, mais encargos, mais treinamento e mais dor de cabeça. Quem é pequeno nem consegue dar esse passo. Quem é grande vê o custo subir mais rápido que o faturamento.</p>
              </div>
              {/* I — Implicação */}
              <h3 className="mt-12 text-center text-xl font-black md:text-2xl">Agora faça a conta do que isso custa por mês:</h3>
              <div className="mt-6"><LossCalc /></div>
            </div>
          </section>

          {/* Storytelling — a história do Diego */}
          <section className="bg-gradient-to-b from-white to-slate-50 py-16">
            <div className="mx-auto max-w-4xl px-4">
              <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm md:p-10">
                <Quote className="h-10 w-10 text-[#16a34a]" />
                <h2 className="mt-3 text-2xl font-black md:text-3xl">Essa também era a minha dor</h2>
                <div className="mt-4 space-y-4 text-slate-700">
                  <p>Eu via empresas todos os meses deixando dinheiro na mesa. A equipe comercial demorava para responder porque não dava conta de atender várias pessoas ao mesmo tempo. Uns desistiam. Outros chamavam fora do horário comercial e nunca eram atendidos. E no fim do mês, a meta não batia.</p>
                  <p>Eu vivia o mesmo no meu negócio. O que eu mais queria era <b>tempo</b>: tempo para pensar nas estratégias que me levariam à escala de verdade, em vez de passar o dia preso respondendo, atendendo e cobrando.</p>
                  <p>Então eu decidi resolver isso de vez. Criei uma plataforma empresarial capaz de rodar <b>24 horas por dia, 7 dias por semana, no piloto automático</b>: vendendo, cobrando, fazendo marketing e prospectando clientes, sem o dono ficar preso ao negócio. Reduzindo custos, trabalhando menos e lucrando mais.</p>
                  <p>Foi assim que nasceu a <b className={TEXT_GRAD}>Scala AI</b>.</p>
                </div>
                <p className="mt-6 font-bold text-[#0b2342]">— Diego, criador da Scala AI</p>
              </div>
            </div>
          </section>

          {/* Quem criou a tecnologia: autoridade */}
          <section className="py-16">
            <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 md:grid-cols-[.8fr_1.2fr]">
              <div className="relative mx-auto max-w-[360px]">
                <div className={`absolute -inset-2 rounded-[28px] opacity-80 blur-xl ${GRAD}`} />
                <img src="/mentoria/diego.jpg" alt="Diego Rodrigues, criador da Scala AI, com os reconhecimentos de faturamento" className="relative w-full rounded-3xl border-4 border-white shadow-2xl" />
              </div>
              <div>
                <p className="text-sm font-bold uppercase tracking-widest text-[#16a34a]">Quem criou a tecnologia</p>
                <h2 className="mt-2 text-2xl font-black md:text-4xl">Diego Rodrigues: <span className={TEXT_GRAD}>mais de 6 dígitos faturados no piloto automático</span></h2>
                <p className="mt-4 text-slate-700">A Scala AI não nasceu em laboratório. Ela foi criada por quem já faturou mais de 6 dígitos com vendas no piloto automático, usando na prática a mesma estratégia que hoje está dentro do painel.</p>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  {["Prestação de serviços", "Infoprodutos", "Produtos físicos", "Softwares"].map((t) => (
                    <div key={t} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold shadow-sm"><Check className="h-4 w-4 shrink-0 text-[#22c55e]" />{t}</div>
                  ))}
                </div>
                <p className="mt-5 text-slate-600">À frente da Scala AI, Diego transformou o que funcionou no próprio negócio em uma plataforma para qualquer empresa vender, atender, cobrar e prospectar sozinha, 24 horas por dia.</p>
              </div>
            </div>
          </section>

          {/* N — Necessidade de solução */}
          <section className="bg-[#0b2342] py-16 text-white">
            <div className="mx-auto max-w-5xl px-4 text-center">
              <h2 className="text-2xl font-black md:text-4xl">Imagine acordar amanhã com a sua empresa <span className="bg-gradient-to-r from-[#5fb3ff] to-[#7dffb8] bg-clip-text text-transparent">vendendo enquanto você dormia</span></h2>
              <div className="mt-8 grid gap-4 text-left md:grid-cols-3">
                {[
                  "Os clientes da madrugada foram atendidos, qualificados e já têm reunião marcada na sua agenda.",
                  "Os pagamentos caíram por Pix e cartão, com o som da caixa registradora no seu celular.",
                  "Sua equipe chega e vai direto para os clientes quentes, sem perder tempo com o repetitivo.",
                ].map((t) => (
                  <div key={t} className="rounded-2xl border border-white/10 bg-white/5 p-5"><Check className="mb-2 h-6 w-6 text-[#7dffb8]" /><p className="text-white/85">{t}</p></div>
                ))}
              </div>
              <p className="mx-auto mt-10 max-w-3xl text-lg text-white/90">E você? Você escolhe: pensar em estratégia, trabalhar de onde quiser e quando quiser, ficar com a família ou simplesmente não fazer nada.</p>
            </div>
          </section>

          {/* Liberdade */}
          <section className="py-16">
            <div className="mx-auto max-w-5xl px-4 text-center">
              <h2 className="text-2xl font-black md:text-4xl">Não é sobre tecnologia. <span className={TEXT_GRAD}>É sobre liberdade.</span></h2>
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[[Clock, "Mais tempo", "para viver e para pensar no crescimento"], [MapPin, "Mobilidade", "trabalhe de onde e quando quiser"], [TrendingDown, "Menos custo", "sem inchar a folha de pagamento"], [Rocket, "Mais lucro", "ganhar mais, trabalhando menos"]].map(([I, t, d], i) => {
                  const Ic = I as typeof Clock;
                  return <div key={i} className="rounded-2xl border border-slate-200 p-6"><span className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white ${GRAD}`}><Ic className="h-6 w-6" /></span><h3 className="mt-3 font-black">{t as string}</h3><p className="text-sm text-slate-600">{d as string}</p></div>;
                })}
              </div>
              <p className="mt-8 text-xl font-black">Enfim: um negócio para te dar <span className={TEXT_GRAD}>poder de escolha</span>.</p>
            </div>
          </section>

          {/* Solução — a plataforma completa */}
          <section className="bg-slate-50 py-16">
            <div className="mx-auto max-w-6xl px-4">
              <div className="text-center">
                <img src="/brand/scala-logo.png" alt="Scala AI" className="mx-auto h-24 w-auto" />
                <h2 className="mt-3 text-2xl font-black md:text-4xl">Muito mais que uma IA de WhatsApp: <span className={TEXT_GRAD}>o seu negócio inteiro no piloto automático</span></h2>
                <p className="mx-auto mt-3 max-w-3xl text-slate-600">Todo mundo vende “IA de WhatsApp”. A Scala AI é uma plataforma empresarial completa, que cuida de cada etapa do seu comercial, do primeiro contato ao dinheiro no caixa.</p>
              </div>
              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {AREAS.map(({ icon: I, t, d, items }) => (
                  <div key={t} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-1 hover:shadow-xl">
                    <span className={`flex h-11 w-11 items-center justify-center rounded-xl text-white ${GRAD}`}><I className="h-5 w-5" /></span>
                    <h3 className="mt-3 font-black">{t}</h3>
                    <p className="mt-1 text-sm text-slate-600">{d}</p>
                    <ul className="mt-3 space-y-1 text-xs text-slate-600">{items.map((x) => <li key={x} className="flex gap-1.5"><Check className="h-3.5 w-3.5 shrink-0 text-[#22c55e]" />{x}</li>)}</ul>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 100% na nuvem: sem VPS, funciona com tudo desligado, no celular e no tablet */}
          <section className="relative overflow-hidden bg-[#0b1a2e] py-16 text-white">
            <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 lg:grid-cols-2">
              <div>
                <p className="text-sm font-bold uppercase tracking-widest text-[#5BE3A0]">100% na nuvem</p>
                <h2 className="mt-2 text-2xl font-black md:text-4xl">Pode desligar o computador. <span className="text-[#5BE3A0]">A Scala AI continua vendendo.</span></h2>
                <p className="mt-4 text-slate-300">Você não precisa contratar VPS, configurar servidor nem instalar nada. O sistema roda na nuvem, 24 horas por dia, e funciona mesmo com o seu computador e o seu celular desligados.</p>
                <ul className="mt-6 space-y-3">
                  {[["☁️", "Sem VPS e sem servidor", "nada para instalar, atualizar ou manter"], ["🔌", "Funciona com tudo desligado", "a IA atende, vende, agenda e cobra sozinha, dia e noite"], ["📱", "Celular, tablet ou computador", "acesse o painel de onde estiver"], ["🧾", "Nota fiscal automática", "cada pagamento confirmado já gera a nota fiscal do seu cliente"]].map(([e, t, d]) => (
                    <li key={t} className="flex gap-3"><span className="text-2xl">{e}</span><span><b>{t}</b><span className="block text-sm text-slate-400">{d}</span></span></li>
                  ))}
                </ul>
              </div>
              <div>
                <Vsl url="/videos/celular-tablet-scala-ai.mp4?v=3" poster="/videos/celular-tablet-poster.jpg?v=3" onEnd={noop} />
                <p className="mt-3 text-center text-sm text-slate-400">Tour completo no celular: todas as funções, tela por tela.</p>
              </div>
            </div>
          </section>

          {/* Frase-âncora: ou trabalha para você, ou te coloca para trabalhar */}
          <section className="py-16">
            <div className="mx-auto max-w-4xl px-4 text-center">
              <p className="text-sm font-bold uppercase tracking-widest text-[#16a34a]">Empreendedor, preste atenção nisto</p>
              <h2 className="mt-3 text-3xl font-black leading-tight md:text-5xl">Tudo na vida <span className={TEXT_GRAD}>ou trabalha para você</span>, ou te coloca para trabalhar.</h2>
              <div className="mx-auto mt-8 grid max-w-3xl gap-3 text-left md:grid-cols-2">
                <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
                  <b className="text-red-700">Te coloca para trabalhar</b>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-700">{["O celular que não para de apitar", "A equipe que depende de você para tudo", "O cliente que só compra se você responder", "O negócio que para quando você para"].map((x) => <li key={x} className="flex gap-2"><X className="h-4 w-4 shrink-0 text-red-500" />{x}</li>)}</ul>
                </div>
                <div className="rounded-2xl border border-[#22c55e]/40 bg-[#22c55e]/10 p-5">
                  <b className="text-[#12965a]">Trabalha para você</b>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-700">{["Uma IA que atende, vende e cobra sozinha", "Um processo que funciona sem você olhar", "Clientes atendidos de madrugada e no domingo", "Um negócio que cresce enquanto você vive"].map((x) => <li key={x} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-[#22c55e]" />{x}</li>)}</ul>
                </div>
              </div>
              <p className="mx-auto mt-8 max-w-3xl text-lg text-slate-700">Hoje, quem trabalha para quem na sua empresa? Se a resposta é “eu trabalho para o meu negócio”, está na hora de inverter o jogo. A Scala AI foi criada para isso: <b>colocar a tecnologia para trabalhar por você</b>, para você voltar a ser o dono, e não o funcionário mais ocupado da empresa.</p>
            </div>
          </section>

          {/* Destaque: o poder de ~100 vendedores e ~50 secretárias */}
          <section className="relative overflow-hidden bg-[#0b1a2e] py-16 text-white">
            <div className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-gradient-to-r from-[#16a34a]/30 via-[#16a34a]/20 to-[#22c55e]/30 blur-3xl" />
            <div className="relative mx-auto max-w-6xl px-4 text-center">
              <p className="text-sm font-bold uppercase tracking-widest text-[#7dffb8]">Imagine ter esta equipe amanhã de manhã</p>
              <h2 className="mt-2 text-2xl font-black md:text-5xl">O poder de aproximadamente <span className="text-[#7dffb8]">100 vendedores</span> e <span className="text-[#7dffb8]">50 secretárias</span> trabalhando ao mesmo tempo</h2>
              <p className="mx-auto mt-4 max-w-3xl text-white/75">Sem salário, sem encargos, sem férias, sem falta e sem “depois eu respondo”. A Scala AI atende centenas de conversas ao mesmo tempo, de dia, de madrugada e no fim de semana, com a mesma qualidade na primeira e na milésima mensagem.</p>
              <div className="mt-10 grid gap-4 md:grid-cols-2">
                <div className="rounded-3xl border border-white/15 bg-white/5 p-6 text-left backdrop-blur">
                  <div className="flex items-center gap-3"><span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${GRAD}`}><Megaphone className="h-6 w-6" /></span><div><div className="text-5xl font-black text-[#7dffb8]">~100</div><div className="text-sm font-bold uppercase tracking-wider text-white/70">vendedores</div></div></div>
                  <ul className="mt-4 space-y-2 text-sm text-white/85">{["Respondem cada lead na hora, sem fila", "Qualificam com SPIN e quebram objeções", "Enviam produto, preço e link de pagamento (Pix ou cartão)", "Prospectam no Google e por CNAE e disparam no WhatsApp, SMS e e-mail", "Fazem follow-up de quem sumiu, sem esquecer ninguém"].map((x) => <li key={x} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-[#22c55e]" />{x}</li>)}</ul>
                </div>
                <div className="rounded-3xl border border-white/15 bg-white/5 p-6 text-left backdrop-blur">
                  <div className="flex items-center gap-3"><span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${GRAD}`}><CalendarDays className="h-6 w-6" /></span><div><div className="text-5xl font-black text-[#7dffb8]">~50</div><div className="text-sm font-bold uppercase tracking-wider text-white/70">secretárias</div></div></div>
                  <ul className="mt-4 space-y-2 text-sm text-white/85">{["Agendam reuniões no Google Agenda com link do Meet", "Confirmam horários e lembram o cliente", "Cobram, emitem e acompanham pagamentos", "Organizam o CRM, os contatos e as conversas", "Avisam você e a equipe de cada venda, na hora"].map((x) => <li key={x} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-[#22c55e]" />{x}</li>)}</ul>
                </div>
              </div>
              <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-[#22c55e]/40 bg-[#22c55e]/10 p-5">
                <p className="text-lg font-black md:text-xl">Montar essa equipe com pessoas custaria <span className="text-[#7dffb8]">centenas de milhares de reais por mês</span>.</p>
                <p className="mt-1 text-white/75">Na Scala AI, ela começa a trabalhar hoje, por menos do que o salário de um único funcionário.</p>
              </div>
            </div>
          </section>

          {/* Objeção: funcionários */}
          <section className="py-16">
            <div className="mx-auto max-w-5xl px-4">
              <div className="grid items-center gap-8 md:grid-cols-2">
                <div>
                  <h2 className="text-2xl font-black md:text-3xl">Não estou falando de demitir ninguém.</h2>
                  <p className="mt-3 text-slate-600">Estou falando de otimizar o seu tempo e o tempo da sua equipe. A plataforma tira do time o trabalho repetitivo e entrega clientes prontos para fechar. E, quando a empresa crescer, você contrata para a operação, onde precisa de mãos, e não para ficar respondendo mensagem.</p>
                </div>
                <div className="grid gap-2 text-sm">
                  {[["Sem a Scala AI", ["Equipe sobrecarregada respondendo o mesmo", "Leads esfriando fora do horário", "Mais contratações para dar conta", "Dono preso ao operacional"]], ["Com a Scala AI", ["Equipe focada em fechar e em atender bem", "Resposta em segundos, 24h", "Custo menor para crescer", "Dono livre para pensar em escala"]]].map(([t, xs], i) => (
                    <div key={t as string} className={`rounded-2xl p-4 ${i ? "border-2 border-[#22c55e]/50 bg-[#22c55e]/5" : "border border-slate-200 bg-slate-50"}`}>
                      <b>{t as string}</b>
                      <ul className="mt-1 space-y-1">{(xs as string[]).map((x) => <li key={x} className="flex gap-1.5 text-slate-600">{i ? <Check className="h-4 w-4 shrink-0 text-[#22c55e]" /> : <X className="h-4 w-4 shrink-0 text-red-400" />}{x}</li>)}</ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Economia: o que cada plano substitui */}
          <section className="relative overflow-hidden bg-[#0b2342] py-16 text-white">
            <div className="mx-auto max-w-6xl px-4">
              <div className="text-center">
                <p className="text-sm font-bold uppercase tracking-widest text-[#7dffb8]">Faça a conta</p>
                <h2 className="mt-2 text-2xl font-black md:text-4xl">Quanto você deixa de gastar <span className="bg-gradient-to-r from-[#5fb3ff] to-[#7dffb8] bg-clip-text text-transparent">em cada plano</span></h2>
                <p className="mx-auto mt-3 max-w-3xl text-white/75">O dinheiro que hoje vai para salários, agência, ferramentas e retrabalho fica no caixa para você investir em quem faz a operação crescer.</p>
              </div>
              <div className="mt-10 grid gap-4 lg:grid-cols-3">
                {SAVINGS.map((x) => (
                  <div key={x.plan} className={`flex flex-col rounded-3xl border p-6 ${x.top ? "border-[#7dffb8]/60 bg-white/10" : "border-white/15 bg-white/5"}`}>
                    <div className="text-sm font-black uppercase tracking-wider text-[#7dffb8]">{x.plan}</div>
                    <ul className="mt-4 flex-1 space-y-2 text-sm">{x.items.map(([t, v]) => <li key={t} className="flex items-start justify-between gap-3 border-b border-white/10 pb-2"><span className="text-white/85">{t}</span><b className="shrink-0 text-white">{v}</b></li>)}</ul>
                    <div className="mt-4 rounded-2xl bg-[#22c55e]/15 p-4 text-center">
                      <div className="text-xs font-bold uppercase tracking-wider text-white/70">Você economiza por mês</div>
                      <div className="text-3xl font-black text-[#7dffb8]">{x.total}</div>
                      <div className="text-xs text-white/70">pagando {x.price}</div>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-6 text-center text-xs text-white/50">Valores médios de mercado no Brasil, com salário e encargos. Variam conforme a cidade e o tamanho da empresa.</p>
            </div>
          </section>

          {/* Como funciona */}
          <section className="bg-slate-50 py-16">
            <div className="mx-auto max-w-5xl px-4">
              <h2 className="text-center text-2xl font-black md:text-4xl">Comece hoje, em 3 passos</h2>
              <div className="mt-8 grid gap-4 md:grid-cols-3">
                {[[Sparkles, "1. Escolha o plano", "Do tamanho do seu negócio, no plano mensal."], [CreditCard, "2. Pague por Pix Automático ou cartão", "O painel é liberado sozinho assim que o pagamento é confirmado, o acesso chega no seu WhatsApp e e-mail e a nota fiscal é emitida automaticamente. No Autônomo, o 1º mês sai por R$ 29,90."], [QrCode, "3. Ligue o piloto automático", "Conecte o WhatsApp pelo QR Code, ajuste seus vendedores de IA e pronto."]].map(([I, t, d], i) => {
                  const Ic = I as typeof Sparkles;
                  return <div key={i} className="rounded-2xl border border-slate-200 bg-white p-6 text-center"><Ic className="mx-auto h-8 w-8 text-[#16a34a]" /><h3 className="mt-3 font-black">{t as string}</h3><p className="mt-1 text-sm text-slate-600">{d as string}</p></div>;
                })}
              </div>
            </div>
          </section>

          {/* Planos */}
          <section id="planos" className="scroll-mt-20 py-16">
            <div className="mx-auto max-w-6xl px-4">
              <div className="text-center">
                <h2 className="text-2xl font-black md:text-4xl">Escolha o tamanho do seu crescimento. <span className={TEXT_GRAD}>A economia começa no primeiro mês.</span></h2>
                <p className="mt-2 text-slate-600">Liberação automática após o pagamento · Pix Automático ou cartão · garantia de 7 dias · sem fidelidade</p>
                <TrialButton className="mt-6" />
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  {null}
                </div>
              </div>
              <div className="mt-10 grid gap-4 md:grid-cols-3">
                {PLANS.map((p) => {
                  const pr = info?.plans[p.id];
                  const k = keys && p.keysOption;
                  const v = pr ? (ciclo === "anual" ? (k ? pr.yearlyKeys : pr.yearly) : (k ? pr.monthlyKeys : pr.monthly)) : null;
                  const top = p.id === "negocio";
                  return (
                    <div key={p.id} className={`relative flex flex-col rounded-3xl bg-white p-6 ${top ? `shadow-[0_24px_60px_rgba(21,101,192,0.25)] ring-2 ring-[#16a34a]` : "border border-slate-200"}`}>
                      {top && <span className={`absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-[11px] font-bold text-white ${GRAD}`}>Mais escolhido</span>}
                      <div className={`text-sm font-black uppercase tracking-wider ${TEXT_GRAD}`}>{p.name}</div>
                      <div className="text-xs text-slate-500">{p.tagline}</div>
                      {p.id === PROMO.tier
                        ? <><div className="mt-3 text-3xl font-black">{brl(PROMO.first)}<span className="text-sm font-semibold text-slate-400"> no 1º mês</span></div><div className="text-[11px] font-semibold text-[#16a34a]">depois {brl(PROMO.then)}/mês · IA já ligada, sem configurar chave</div></>
                        : <><div className="mt-3 text-3xl font-black">{v === null ? "…" : brl(v)}<span className="text-sm font-semibold text-slate-400">/{ciclo === "anual" ? "ano" : "mês"}</span></div>
                          {!p.keysOption && <div className="text-[11px] text-slate-400">usa a sua própria chave de IA</div>}</>}
                      <PlanChannels wa={p.wa} social={p.modules.includes("instagram")} />
                      <div className="mt-3 rounded-2xl border border-[#22c55e]/30 bg-[#22c55e]/5 p-3">
                        <div className="text-[11px] font-black uppercase tracking-wider text-[#12965a]">O que você deixa de pagar por mês</div>
                        <ul className="mt-1.5 space-y-1 text-xs text-slate-600">{(PLAN_SAVINGS[p.id]?.items ?? []).map(([t, val]) => <li key={t} className="flex justify-between gap-2"><span>{t}</span><b className="shrink-0 text-slate-500 line-through decoration-red-400/70">{money0(val)}</b></li>)}</ul>
                        <div className="mt-2 flex items-end justify-between border-t border-[#22c55e]/30 pt-2"><span className="text-xs font-bold text-slate-700">Total que você economiza</span><b className="text-lg font-black text-[#12965a]">{money0(savingTotal(p.id))}<span className="text-xs">/mês</span></b></div>
                        {v !== null && ciclo === "mensal" && <div className="mt-1 text-[11px] text-slate-500">Você paga {brl(v)} e fica com <b className="text-[#12965a]">{money0(savingTotal(p.id) - v)}</b> a mais no caixa todo mês.</div>}
                      </div>
                      <ul className="mt-4 space-y-1.5 text-sm">{p.highlights.map((h) => <li key={h} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22c55e]" />{h}</li>)}</ul>
                      <div className="mt-4 flex-1 rounded-2xl bg-slate-50 p-3">
                        <div className="text-[11px] font-black uppercase tracking-wider text-[#16a34a]">Ideal para</div>
                        <ul className="mt-1 space-y-0.5 text-xs text-slate-600">{p.segments.map((x) => <li key={x}>• {x}</li>)}</ul>
                      </div>
                      <Link href={link(p.id, p.keysOption)} className={`mt-5 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-black ${top ? `${GRAD} text-white shadow-lg` : "border-2 border-[#16a34a] text-[#16a34a] hover:bg-[#16a34a]/5"}`}><Rocket className="h-4 w-4" /> Quero o {p.name}</Link>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Tour do painel: prova de que o sistema existe e funciona */}
          {info?.tour?.url && (
            <section className="bg-slate-50 py-16">
              <div className="mx-auto max-w-5xl px-4 text-center">
                <p className="text-sm font-bold uppercase tracking-widest text-[#16a34a]">Sem mistério</p>
                <h2 className="mt-2 text-2xl font-black md:text-4xl">Veja o painel <span className={TEXT_GRAD}>por dentro</span></h2>
                <p className="mx-auto mt-3 max-w-2xl text-slate-600">Cada função na tela de verdade: atendimento em todos os canais, IA, prospecção, tráfego pago, API Oficial do WhatsApp, funis, sites com vídeo, vitrine com controle de estoque, escritório virtual, financeiro, equipe e o comando pelo Claude.</p>
                <div className="mt-8"><Vsl url={info.tour.url} poster={info.tour.poster} onEnd={noop} /></div>
              </div>
            </section>
          )}

          {/* Depoimentos reais do Google */}
          <GoogleReviews />

          {/* Garantia */}
          <section className="py-10">
            <div className="mx-auto max-w-4xl px-4">
              <div className="flex flex-col items-center gap-8 rounded-3xl border-2 border-[#22c55e]/40 bg-white p-8 text-center shadow-[0_20px_60px_rgba(21,101,192,0.12)] md:flex-row md:text-left">
                <img src="/brand/garantia-7-dias.jpg" alt="7 dias de garantia – 100% do dinheiro de volta" className="w-64 shrink-0 md:w-80" />
                <div>
                  <h3 className="text-2xl font-black">O risco é todo nosso: 7 dias de garantia</h3>
                  <p className="mt-2 text-slate-600">Coloque a Scala AI para trabalhar no seu negócio por 7 dias. Se não fizer sentido para você, peça o estorno pelo próprio painel, sem burocracia e sem precisar explicar o motivo. No Pix o valor volta para a conta de origem; no cartão, aparece como crédito na fatura em até 10 dias úteis.</p>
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
                    <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left font-bold">{q}<ChevronDown className={`h-5 w-5 shrink-0 text-[#16a34a] transition ${open === i ? "rotate-180" : ""}`} /></button>
                    {open === i && <p className="px-5 pb-4 text-sm text-slate-600">{a}</p>}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* CTA final */}
          <section className="py-16">
            <div className={`mx-auto max-w-5xl rounded-[32px] px-6 py-12 text-center text-white ${GRAD}`}>
              <h2 className="text-2xl font-black md:text-4xl">Você pode continuar preso ao seu negócio. Ou pode fazer ele trabalhar por você.</h2>
              <p className="mx-auto mt-3 max-w-2xl text-white/90">Cada dia sem o piloto automático é cliente indo para o concorrente, meta que não bate e tempo que não volta. Ative a Scala AI hoje e ganhe mais, trabalhando menos.</p>
              <button onClick={goPlans} className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-base font-black text-[#16a34a] shadow-xl"><Rocket className="h-5 w-5" /> Quero meu negócio no piloto automático</button>
            </div>
          </section>
        </div>
      )}

      {/* Rodapé */}
      <footer className="border-t border-slate-100 bg-white py-8">
        <div className="mx-auto max-w-5xl px-4 text-center">
          <img src="/brand/scala-logo.png" alt="Scala AI" className="mx-auto h-14 w-auto opacity-90" />
          <p className="mx-auto mt-4 max-w-3xl text-xs leading-relaxed text-slate-500">© 2026 Scala AI · Tecnologia em marketing e vendas. Todos os direitos reservados. Nenhuma parte deste material pode ser reproduzida, distribuída ou transmitida por qualquer forma ou meio sem a autorização prévia por escrito da empresa.</p>
        </div>
      </footer>
      {down && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0b2342]/70 p-4 backdrop-blur-sm" onClick={() => setDown(false)}>
          <div className="relative w-full max-w-md rounded-3xl bg-white p-7 text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setDown(false)} className="absolute right-4 top-4 text-slate-400 hover:text-slate-700" aria-label="Fechar"><X className="h-5 w-5" /></button>
            <span className="inline-flex rounded-full bg-[#22c55e]/10 px-3 py-1 text-xs font-black uppercase tracking-wider text-[#12965a]">Espera! Oferta só desta visita</span>
            <h3 className="mt-3 text-2xl font-black">Ainda não é a hora do plano completo?</h3>
            <p className="mt-2 text-slate-600">Comece pequeno e não perca mais nenhum cliente: um vendedor de IA atendendo no seu WhatsApp 24h por dia.</p>
            <ul className="mx-auto mt-4 max-w-xs space-y-1.5 text-left text-sm">{["1 WhatsApp + 1 vendedor de IA 24h", "CRM com todas as conversas", "Usa a sua própria chave de IA", "Faça o upgrade quando quiser"].map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22c55e]" />{x}</li>)}</ul>
            <div className="mx-auto mt-4 max-w-xs rounded-2xl bg-[#22c55e]/10 p-3 text-left text-xs text-slate-600">
              {PLAN_SAVINGS.start.items.map(([t, val]) => <div key={t} className="flex justify-between gap-2"><span>{t}</span><b className="line-through decoration-red-400/70">{money0(val)}</b></div>)}
              <div className="mt-1 flex justify-between border-t border-[#22c55e]/30 pt-1 font-bold text-[#12965a]"><span>Você deixa de pagar</span><span>{money0(savingTotal("start"))}/mês</span></div>
            </div>
            <div className="mt-4 text-4xl font-black">{brl(startPrice)}<span className="text-sm font-semibold text-slate-400">/mês</span></div>
            <Link href={`/assinar/start?ciclo=mensal${setor ? `&setor=${setor}` : ""}${ref ? `&ref=${ref}` : ""}`} className={`mt-5 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-black text-white shadow-lg ${GRAD}`}><Rocket className="h-4 w-4" /> Quero começar com o Start</Link>
            <button onClick={() => { setDown(false); goPlans(); }} className="mt-3 text-xs font-semibold text-slate-500 underline">Prefiro ver os planos completos</button>
          </div>
        </div>
      )}
      <style>{`@keyframes fadeIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}`}</style>
    </main>
  );
}

export default function Page() {
  return <Suspense><Offer /></Suspense>;
}
