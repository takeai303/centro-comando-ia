"use client";
import { RollingPrice } from "@/components/RollingPrice";
import { TrialButton } from "@/components/TrialButton";
// Página de vendas Scala AI com VSL: a oferta (copy SPIN + storytelling, áreas da plataforma, planos, garantia) só aparece quando o vídeo termina.
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams, usePathname } from "next/navigation";
import Link from "next/link";
import {
  Lock, Check, Bot, CalendarDays, Wallet, Users, Building, Megaphone, Radar, HeartHandshake, MapPin, Coffee,
  Clock, TrendingDown, Sparkles, ChevronDown, Zap, QrCode, CreditCard, Rocket, Play, Quote, X, MessagesSquare, Target, Globe, Search,
  Package,
} from "lucide-react";
import { PROMO, perDay, brlDay, checkoutLinks, type PlanPrices, type PlanTier } from "@/lib/modules";
import { PlanCard } from "@/components/PlanCard";
import { SitePixel, sitePixelTrack } from "@/components/SitePixel";
import { GoogleReviews } from "@/components/GoogleReviews";
import { PLAN_SAVINGS, savingTotal, money0 } from "@/lib/plan-savings";

/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
const GRAD = "bg-gradient-to-r from-[#6d4ce0] to-[#38bdf8]";
const TEXT_GRAD = "bg-gradient-to-r from-[#5b21b6] via-[#6d4ce0] to-[#0ea5e9] bg-clip-text text-transparent";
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
    <div className="grid gap-6 rounded-[28px] bg-white p-5 text-[#0b1530] shadow-[0_40px_100px_-30px_rgba(0,0,0,.6)] md:grid-cols-[1fr_1fr] md:p-7">
      <div className="grid gap-3 sm:grid-cols-2">
        {field("Contatos que chegam por dia", contatos, setContatos, "por dia")}
        {field("Valor médio de uma venda", ticket, setTicket, "R$")}
        {field("Quantos desistem por demora ou fora do horário", perda, setPerda, "%")}
        {field("Salário de 1 atendente/vendedor", salario, setSalario, "R$/mês")}
      </div>
      <div className="flex flex-col justify-center rounded-3xl bg-gradient-to-br from-[#1b1446] to-[#0b1530] p-6 text-white">
        <div className="text-xs font-bold uppercase tracking-widest text-[#c4b5fd]">Quanto custa continuar como está</div>
        <div className="mt-2 text-4xl font-black text-red-300">{brl(total)}<span className="text-base font-semibold text-white/60">/mês</span></div>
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
  { icon: MessagesSquare, t: "Todos os canais em um lugar", d: "WhatsApp, Instagram Direct e Messenger com a mesma IA atendendo.", items: ["Facebook e Instagram conectados em 1 clique, sem copiar token", "Todas as conversas em cards, com etiquetas e etapa do funil", "Você vê na hora quem está atendendo: a IA ou alguém da equipe", "Atendimento ao vivo no escritório virtual: veja quem está falando com qual cliente", "Comentou no seu post? A IA responde de acordo com o conteúdo e chama no Direct só quem quer comprar"] },
  { icon: Radar, t: "Prospecção ativa de clientes", d: "A plataforma vai atrás do cliente, em vez de esperar ele chamar.", items: ["Extensão grátis do Google Maps: captura telefone, fotos e endereço das empresas", "Busca por CNAE com o nome do dono e dos sócios para abordar certo", "Importação da sua lista e SDR de IA que aborda, qualifica e faz follow-up", "LinkedIn no automático (integração com o Snov.io): convite e mensagens em sequência", "Prévias de site disparadas em massa para empresas sem site", "No plano Grande Empresa & Agência"] },
  { icon: Target, t: "Tráfego pago com IA", d: "Conecte a conta de anúncios da Meta e tenha um gestor de tráfego analisando tudo.", items: ["Todas as campanhas desde o início: CPA, CPC, CTR, ROAS e frequência", "A IA diz o que escalar, otimizar ou pausar em cada campanha", "Cria campanhas com criativos e público (em liberação pela Meta)", "Relatório completo em PDF, pronto para enviar"] },
  { icon: Search, t: "Espião de anúncios", d: "Veja o que os concorrentes e grandes anunciantes estão escalando.", items: ["Anúncios do Facebook, Instagram, Google e TikTok", "Selo de anúncio vencedor: 30+ dias no ar e muitas variações", "A IA explica a estratégia e cria uma versão original para você"] },
  { icon: Users, t: "Time de Especialistas no seu WhatsApp", d: "Os profissionais que você teria que contratar, com nome e rosto, trabalhando todo dia para você.", items: ["Copywriter, gestor de tráfego, web designer, social media, consultora de vendas, estrategista, jurídico, contábil e recrutadora (RH)", "Todo dia cada um manda o trabalho pronto no seu WhatsApp: post com imagem, copys, relatórios e scripts de venda", "Respondeu SIM no WhatsApp: o post é publicado no Instagram", "A recrutadora manda os candidatos avaliados (quem vale contratar) e os novos afiliados"] },
  { icon: Globe, t: "Sites prontos para vender", d: "Crie sites premium para os seus clientes e cobre todo mês.", items: ["Site completo, Página de Vendas ou Link na Bio do Instagram", "Vídeo do ramo em todos os sites (pizza, barbearia, clínica…)", "Prévia automática com as fotos do Google de cada empresa", "Link de pagamento e mensalidade cobrados sozinhos"] },
  { icon: CalendarDays, t: "Agendamentos automáticos", d: "Reuniões e horários marcados sem troca de mensagens.", items: ["Oferece horários livres da sua agenda", "Envia o link da reunião por e-mail e WhatsApp", "Lembretes automáticos"] },
  { icon: Megaphone, t: "Marketing em todos os canais", d: "Divulgue serviços e produtos para a sua base com hora marcada.", items: ["Disparos em massa no WhatsApp e por SMS (a partir do Pequena e Média Empresa)", "API Oficial do WhatsApp (Meta) com modelos aprovados", "E-mails em sequência que param sozinhos quando o cliente responde", "Reels e posts no Instagram agendados pelo painel (em liberação pela Meta)", "Funis de vendas com recuperação de checkout no WhatsApp e e-mail", "Relatório de aberturas, cliques, respostas e conversões"] },
  { icon: HeartHandshake, t: "Acompanhamento de clientes", d: "Ninguém mais fica esquecido no meio do caminho.", items: ["CRM em funil com cada conversa organizada", "Follow-up automático a cada 24 h de quem sumiu", "Cliente pediu para falar outro dia? A IA volta no dia e na hora que ele disse", "Interessado, curioso e sem interesse separados sozinhos no funil", "Histórico completo de cada cliente"] },
  { icon: Wallet, t: "Gestão financeira completa", d: "O dinheiro do negócio na palma da mão.", items: ["Gráfico de faturamento por mês, por ano e de todo o período", "Cobrança automática por Pix e cartão", "Relatório para o contador e emissão de nota fiscal"] },
  { icon: Building, t: "Gestão de time", d: "Sua equipe conectada, de onde estiver.", items: ["Escritório virtual visto de cima, com a sua logo e o time de IA", "Link de reunião no Google Meet ou Teams para todos", "Escritório virtual com chat da equipe", "Vendedores com comissão automática", "Acompanhamento de quem está online e vendendo"] },
  { icon: Package, t: "Vitrine com controle de estoque", d: "Produtos digitais ilimitados e, para quem vende produto físico, estoque que se controla sozinho.", items: ["Cada venda paga baixa o estoque automaticamente", "Alerta de estoque baixo e histórico de entradas e saídas", "Esgotado: a IA e o checkout param de vender até você repor"] },
  { icon: Bot, t: "Comande tudo pelo Claude", d: "Conecte o painel ao Claude e peça em português.", items: ["Campanhas e posts no Instagram pelo Claude (em liberação pela Meta)", "Treina a IA de atendimento, dá entrada no estoque, dispara mensagens", "Tudo registrado no painel, com confirmação antes de gastar"] },
  { icon: Sparkles, t: "Inteligência para decidir", d: "Pergunte e a IA responde com os dados do seu negócio.", items: ["Assistente por voz que executa comandos", "Centro de Comando ao vivo com gráficos", "Aviso de cada venda no celular, com som de caixa registradora"] },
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



const FAQ = [
  ["Isso é só mais uma IA de WhatsApp?", "Não. A IA de WhatsApp é uma parte. A Scala AI é uma plataforma de marketing e vendas que reúne atendimento em todos os canais, prospecção ativa, agendamentos, disparos por WhatsApp, e-mail e SMS, tráfego pago com IA, sites, gestão financeira e gestão de time num painel só."],
  ["Qual plano é para mim?", "Se você atende e vende sozinho (manicure, psicóloga, personal, barbeiro), o Autônomo. Se você tem equipe e precisa organizar vendas e dinheiro (clínicas, salões, lojas), a Pequena e Média Empresa, que é o mais escolhido. Se você quer escalar sem contratar agência, gestor de tráfego, designer, advogado e contador, ou é uma agência, o Grande Empresa & Agência: ele vem com 4 vendedores de IA, um time de especialistas IA, prospecção no Google, CNAE e LinkedIn e e-mail marketing."],
  ["Posso começar pagando pouco?", "Sim. O plano Autônomo começa por R$ 29,90 no primeiro mês, com a inteligência artificial já ligada (você não precisa configurar chave nenhuma). A partir do segundo mês fica R$ 97,00/mês, sem fidelidade: cancele quando quiser. E ainda tem a garantia de 7 dias."],
  ["Preciso ter chave da OpenAI?", "Não precisa. Na oferta do Autônomo (R$ 29,90 no 1º mês e R$ 97,00 depois) a IA já vem ligada com a nossa chave. No Pequena e Média Empresa você pode escolher \"Use a nossa chave\" (R$ 794/mês) ou conectar a sua própria chave e pagar R$ 397/mês. No Grande Empresa & Agência você usa a sua chave, com passo a passo em vídeo no painel."],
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

// Oferta apareceu depois da VSL: marca ViewContent uma vez
function RevealPixel({ on }: { on: boolean }) {
  useEffect(() => { if (on) setTimeout(() => sitePixelTrack("ViewContent", { content_name: "Oferta Autônomo R$ 29,90" }), 600); }, [on]);
  return null;
}

function Offer() {
  const sp = useSearchParams();
  const gw = usePathname()?.startsWith("/t/") ? "ticto" as const : "kiwify" as const;
  const CHECKOUT_LINKS = checkoutLinks(gw);
  const ref = (sp.get("ref") ?? "").replace(/[^\w-]/g, "");
  const setor = (sp.get("setor") ?? "").replace(/[^\w-]/g, "");
  const [info, setInfo] = useState<{ plans: PlanPrices; vsl: { url: string; poster?: string; revealSeconds: number }; tour?: { url: string; poster?: string } } | null>(null);
  const [revealed, setRevealed] = useState(false);
  const ciclo = "mensal" as "mensal" | "anual"; // só plano mensal
  const keys = false;
  const [open, setOpen] = useState<number | null>(0);
  const [allAreas, setAllAreas] = useState(false);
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

  // Downsell do Start desligado: o Autônomo (R$ 97,00) já é o plano de entrada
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

  const Eyebrow = ({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) => (
    <span className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.18em] ${dark ? "bg-white/10 text-[#c4b5fd] ring-1 ring-white/15" : "bg-[#6d4ce0]/10 text-[#5b21b6] ring-1 ring-[#6d4ce0]/20"}`}>{children}</span>
  );
  const Cta = ({ children, onClick, light = false, className = "" }: { children: React.ReactNode; onClick?: () => void; light?: boolean; className?: string }) => (
    <button onClick={onClick ?? goPlans} className={`group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-2xl px-8 py-4 text-base font-black shadow-[0_18px_40px_-12px_rgba(16,185,129,.7)] transition hover:-translate-y-0.5 md:px-10 md:py-5 md:text-lg ${light ? "bg-white text-[#4c1d95] shadow-[0_18px_40px_-12px_rgba(255,255,255,.5)]" : "bg-gradient-to-r from-emerald-500 to-green-600 text-white"} ${className}`}>
      <span aria-hidden className="pointer-events-none absolute top-0 h-full w-1/3 -skew-x-12 bg-white/25" style={{ animation: "ctaShine 3s ease-in-out infinite" }} />
      <span className="relative inline-flex items-center gap-2">{children}</span>
    </button>
  );
  const Trust = ({ dark = false }: { dark?: boolean }) => (
    <div className={`mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold ${dark ? "text-white/60" : "text-slate-500"}`}>
      <span className="inline-flex items-center gap-1.5"><Lock className="h-3.5 w-3.5" /> Pagamento seguro</span>
      <span className="inline-flex items-center gap-1.5"><Zap className="h-3.5 w-3.5" /> Acesso na hora</span>
      <span className="inline-flex items-center gap-1.5"><HeartHandshake className="h-3.5 w-3.5" /> 7 dias de garantia</span>
      <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5" /> Sem fidelidade</span>
    </div>
  );
  // Fundo escuro premium: só brilhos suaves de cor, sem grade nem riscos
  const Glow = () => (
    <>
      <div className="pointer-events-none absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-[#6d4ce0]/35 blur-[120px]" />
      <div className="pointer-events-none absolute -right-40 top-1/3 h-[480px] w-[480px] rounded-full bg-[#3b82f6]/25 blur-[120px]" />
    </>
  );

  return (
    <main className="min-h-screen bg-white text-[#0b1530] antialiased [font-family:Inter,system-ui,sans-serif]">
      <SitePixel />
      <RevealPixel on={revealed} />
      <style>{`@keyframes fadeIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}@keyframes ctaShine{0%{left:-60%}55%,100%{left:130%}}@keyframes floaty{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}`}</style>

      {/* Topo: só a marca e o botão (sem distrações) */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070b1f]/85 backdrop-blur-xl" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5">
          <img src="/brand/scala-logo-dark.png" alt="Scala AI" className="h-11 w-auto md:h-12" />
          {revealed && <button onClick={goPlans} className="rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 px-4 py-2.5 text-sm font-black text-white shadow-[0_10px_30px_-10px_rgba(16,185,129,.8)]">Quero por {brl(PROMO.first)}</button>}
        </div>
      </header>

      {/* Hero + VSL */}
      <section className="relative overflow-hidden bg-[#070b1f] text-white">
        <Glow />
        <div className="relative mx-auto max-w-5xl px-4 pb-16 pt-10 text-center md:pb-24 md:pt-16">
          <Eyebrow dark><Zap className="h-3.5 w-3.5" /> Olá, empreendedor: assista até o final</Eyebrow>
          <h1 className="mx-auto mt-6 max-w-4xl text-[34px] font-black leading-[1.05] tracking-tight md:text-6xl">
            Quem disse que você precisa ficar preso ao seu negócio <span className="bg-gradient-to-r from-[#a78bfa] via-[#818cf8] to-[#38bdf8] bg-clip-text text-transparent">para ele vender?</span>
          </h1>
          <p className="mx-auto mt-5 max-w-3xl text-lg text-white/75 md:text-xl">Não é uma IA de WhatsApp. É um <b className="text-white">time comercial inteiro de inteligência artificial</b>, cada um com nome e função, que atende, prospecta, vende, cobra e faz o seu marketing 24 horas por dia. Para você reduzir custos, trabalhar menos e lucrar mais, do pequeno ao grande.</p>
          <div className="relative mx-auto mt-10 max-w-4xl">
            <div className="pointer-events-none absolute -inset-6 rounded-[40px] bg-gradient-to-r from-[#6d4ce0]/40 to-[#38bdf8]/30 blur-3xl" />
            <div className="relative"><Vsl url={info?.vsl.url ?? ""} poster={info?.vsl.poster} onEnd={reveal} lock /></div>
          </div>
          {!revealed
            ? <p className="mt-5 flex items-center justify-center gap-2 text-sm font-semibold text-white/60"><Lock className="h-4 w-4" /> Assista até o final: a condição especial aparece logo abaixo do vídeo.</p>
            : <div className="mt-8"><Cta><Rocket className="h-5 w-5" /> Quero começar por {brl(PROMO.first)}</Cta><Trust dark /></div>}
          <div className="mx-auto mt-10 grid max-w-3xl grid-cols-3 gap-3">
            {[["14", "funções de IA no seu time"], ["24/7", "inclusive domingo e madrugada"], ["< R$ 1", "por dia no 1º mês"]].map(([n, t]) => (
              <div key={t} className="rounded-2xl bg-white/[0.06] px-3 py-4 ring-1 ring-white/10 backdrop-blur">
                <div className="bg-gradient-to-r from-[#c4b5fd] to-[#7dd3fc] bg-clip-text text-3xl font-black text-transparent md:text-4xl">{n}</div>
                <div className="mt-1 text-[11px] font-semibold leading-tight text-white/65 md:text-xs">{t}</div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-white/45">Um time que nunca dorme, por menos que um cafezinho por dia.</p>
        </div>
      </section>

      {/* Oferta (só depois da VSL) */}
      {revealed && (
        <div ref={offerRef} className="animate-[fadeIn_.8s_ease]">
          {/* Presente: a oferta do 1º mês */}
          <section className="relative -mt-px bg-gradient-to-b from-[#070b1f] via-[#140f3a] to-[#f6f4ff] pb-20 pt-6">
            <div className="mx-auto max-w-3xl px-4">
              <div className="relative overflow-hidden rounded-[32px] bg-white p-8 text-center shadow-[0_40px_100px_-30px_rgba(109,76,224,.6)] ring-1 ring-[#6d4ce0]/20 md:p-12">
                <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#6d4ce0]/15 blur-3xl" />
                <div className="relative">
                  <div className="inline-block text-6xl" style={{ animation: "floaty 2.4s ease-in-out infinite" }}>🎁</div>
                  <div className="mt-2"><Eyebrow>Seu presente foi liberado</Eyebrow></div>
                  <p className="mt-4 text-sm font-semibold text-slate-500">Montar esse time por fora custaria mais de <span className="line-through decoration-red-400/70">R$ 3.997 por mês</span></p>
                  <h2 className="mt-2 text-3xl font-black tracking-tight md:text-5xl">Seu primeiro mês por</h2>
                  <div className="mt-2 text-6xl font-black tracking-tight text-[#6d4ce0] md:text-8xl"><RollingPrice from={3997} to={29.9} digitClassName={TEXT_GRAD} prefixClassName="mt-2 text-2xl md:text-4xl" centsClassName="text-3xl md:text-5xl" /></div>
                  <p className="mx-auto mt-4 max-w-xl text-slate-600 md:text-lg">Plano Autônomo com a IA já ligada: 1 WhatsApp, vendedor de IA 24h, CRM e agenda. Você só conecta o seu WhatsApp. Depois R$ 97,00/mês, sem fidelidade.</p>
                  <p className="mt-2 text-sm font-bold text-[#b45309]">Vagas limitadas: garanta a sua agora.</p>
                  <TrialButton className="mt-7" gw={gw} />
                </div>
              </div>
            </div>
          </section>

          {/* S — Situação */}
          <section className="bg-[#f6f4ff] py-20">
            <div className="mx-auto max-w-5xl px-4">
              <div className="text-center"><Eyebrow>Seja sincero com você mesmo</Eyebrow>
                <h2 className="mx-auto mt-4 max-w-3xl text-3xl font-black tracking-tight md:text-5xl">Quantas destas cenas aconteceram na sua empresa este mês?</h2></div>
              <div className="mt-12 grid gap-4 md:grid-cols-2">
                {[
                  [Clock, "Um cliente chamou à noite ou no fim de semana e, quando alguém respondeu, ele já tinha comprado do concorrente."],
                  [Users, "A equipe comercial não deu conta de responder todo mundo ao mesmo tempo e várias pessoas simplesmente desistiram."],
                  [TrendingDown, "O mês fechou e a meta comercial, de novo, não foi batida."],
                  [Coffee, "Você passou o dia apagando incêndio, respondendo mensagem e cobrando cliente, sem tempo nenhum para pensar no crescimento."],
                ].map(([I, t], i) => {
                  const Ic = I as typeof Clock;
                  return <div key={i} className="flex gap-4 rounded-3xl bg-white p-6 shadow-[0_20px_50px_-25px_rgba(15,23,42,.25)] ring-1 ring-slate-900/5"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-500"><Ic className="h-6 w-6" /></span><p className="text-[15px] leading-relaxed text-slate-700">{t as string}</p></div>;
                })}
              </div>
              <p className="mx-auto mt-10 max-w-3xl text-center text-lg text-slate-600">A maioria das empresas que atendemos chegou até nós assim: sem um processo estruturado de atendimento, de qualificação e de operação. <b className="text-[#0b1530]">Não por falta de vontade, mas porque o dono está ocupado demais fazendo o negócio funcionar.</b></p>
            </div>
          </section>

          {/* Por tipo de negócio */}
          <section className="bg-white py-20">
            <div className="mx-auto max-w-6xl px-4">
              <div className="text-center"><Eyebrow>Feito para o seu tipo de negócio</Eyebrow>
                <h2 className="mx-auto mt-4 max-w-4xl text-3xl font-black tracking-tight md:text-5xl">Cada negócio perde dinheiro de um jeito. <span className={TEXT_GRAD}>A Scala AI fecha cada um desses buracos.</span></h2></div>
              <div className="mt-12 grid gap-5 lg:grid-cols-3">
                {SEGMENTS.map((g) => (
                  <div key={g.t} className="flex flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_30px_70px_-35px_rgba(15,23,42,.35)] ring-1 ring-slate-900/5">
                    <div className="bg-gradient-to-br from-[#1b1446] to-[#0b1530] p-6 text-white">
                      <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${GRAD}`}><g.icon className="h-6 w-6" /></span>
                      <h3 className="mt-4 text-xl font-black">{g.t}</h3>
                      <p className="mt-1 text-xs text-white/60">{g.who}</p>
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <b className="text-xs font-black uppercase tracking-wider text-red-500">O que acontece hoje</b>
                      <ul className="mt-2 space-y-1.5 text-sm text-slate-600">{g.pains.map((x) => <li key={x} className="flex gap-2"><X className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />{x}</li>)}</ul>
                      <div className="my-5 h-px bg-slate-100" />
                      <b className="text-xs font-black uppercase tracking-wider text-emerald-600">Com a Scala AI</b>
                      <ul className="mt-2 flex-1 space-y-1.5 text-sm text-slate-700">{g.wins.map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />{x}</li>)}</ul>
                      <p className="mt-5 rounded-xl bg-[#6d4ce0]/8 px-3 py-2 text-xs font-bold text-[#5b21b6] ring-1 ring-[#6d4ce0]/15">Plano indicado: {g.plan}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* P — Problema + I — Implicação */}
          <section className="relative overflow-hidden bg-[#070b1f] py-20 text-white">
            <Glow />
            <div className="relative mx-auto max-w-5xl px-4">
              <div className="text-center">
                <span className="inline-flex items-center gap-2 rounded-full bg-red-500/15 px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.18em] text-red-300 ring-1 ring-red-400/30"><TrendingDown className="h-3.5 w-3.5" /> O problema de verdade</span>
                <h2 className="mx-auto mt-5 max-w-4xl text-3xl font-black tracking-tight md:text-5xl">O seu negócio não tem falta de cliente. <span className="bg-gradient-to-r from-[#c4b5fd] to-[#7dd3fc] bg-clip-text text-transparent">Ele depende demais de você.</span></h2>
                <p className="mx-auto mt-5 max-w-3xl text-lg text-white/70">Se você para, o comercial para. Se a equipe demora, o lead esfria. Se ninguém responde fora do horário, a venda vai embora. E para resolver, o caminho de sempre é contratar mais gente: mais salário, mais encargos, mais treinamento e mais dor de cabeça.</p>
              </div>
              <h3 className="mt-14 text-center text-xl font-black md:text-2xl">Agora faça a conta do que isso custa por mês:</h3>
              <div className="mt-6"><LossCalc /></div>
            </div>
          </section>

          {/* Storytelling + autoridade */}
          <section className="bg-white py-20">
            <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 md:grid-cols-[.85fr_1.15fr]">
              <div className="relative mx-auto max-w-[380px]">
                <div className={`absolute -inset-3 rounded-[36px] opacity-60 blur-2xl ${GRAD}`} />
                <img src="/mentoria/diego.jpg" alt="Diego Rodrigues, criador da Scala AI" className="relative w-full rounded-[32px] shadow-2xl ring-4 ring-white" />
                <div className="absolute -bottom-5 left-1/2 w-[85%] -translate-x-1/2 rounded-2xl bg-white px-4 py-3 text-center shadow-xl ring-1 ring-slate-900/5">
                  <b className="block text-sm">Diego Rodrigues</b><span className="text-xs text-slate-500">CEO e criador da Scala AI</span>
                </div>
              </div>
              <div>
                <Eyebrow>Essa também era a minha dor</Eyebrow>
                <h2 className="mt-4 text-3xl font-black tracking-tight md:text-4xl">Mais de 6 dígitos faturados <span className={TEXT_GRAD}>no piloto automático</span></h2>
                <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-slate-700">
                  <p>Eu via empresas todos os meses deixando dinheiro na mesa. A equipe comercial demorava para responder porque não dava conta de atender várias pessoas ao mesmo tempo. Uns desistiam. Outros chamavam fora do horário e nunca eram atendidos.</p>
                  <p>Eu vivia o mesmo no meu negócio. O que eu mais queria era <b>tempo</b>: tempo para pensar nas estratégias que me levariam à escala de verdade, em vez de passar o dia preso respondendo, atendendo e cobrando.</p>
                  <p>Então eu decidi resolver isso de vez. Criei uma plataforma capaz de rodar <b>24 horas por dia, 7 dias por semana, no piloto automático</b>: vendendo, cobrando, fazendo marketing e prospectando clientes, sem o dono ficar preso ao negócio. Foi assim que nasceu a <b className={TEXT_GRAD}>Scala AI</b>.</p>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-2.5">
                  {["Prestação de serviços", "Infoprodutos", "Produtos físicos", "Softwares"].map((t) => (
                    <div key={t} className="flex items-center gap-2 rounded-xl bg-[#f6f4ff] px-4 py-3 text-sm font-bold ring-1 ring-[#6d4ce0]/10"><Check className="h-4 w-4 shrink-0 text-[#6d4ce0]" />{t}</div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* N — Necessidade */}
          <section className="relative overflow-hidden bg-[#070b1f] py-20 text-white">
            <Glow />
            <div className="relative mx-auto max-w-5xl px-4 text-center">
              <h2 className="mx-auto max-w-4xl text-3xl font-black tracking-tight md:text-5xl">Imagine acordar amanhã com a sua empresa <span className="bg-gradient-to-r from-[#c4b5fd] to-[#7dd3fc] bg-clip-text text-transparent">vendendo enquanto você dormia</span></h2>
              <div className="mt-12 grid gap-4 text-left md:grid-cols-3">
                {[
                  [MessagesSquare, "Os clientes da madrugada foram atendidos, qualificados e já têm reunião marcada na sua agenda."],
                  [Wallet, "Os pagamentos caíram por Pix e cartão, com o som da caixa registradora no seu celular."],
                  [Target, "Sua equipe chega e vai direto para os clientes quentes, sem perder tempo com o repetitivo."],
                ].map(([I, t], i) => {
                  const Ic = I as typeof Clock;
                  return <div key={i} className="rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/10 backdrop-blur"><span className={`flex h-11 w-11 items-center justify-center rounded-xl ${GRAD}`}><Ic className="h-5 w-5" /></span><p className="mt-4 text-white/85">{t as string}</p></div>;
                })}
              </div>
              <p className="mx-auto mt-12 max-w-3xl text-xl font-semibold text-white/90">E você? Escolhe: pensar em estratégia, trabalhar de onde quiser, ficar com a família ou simplesmente não fazer nada.</p>
              <div className="mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-3 md:grid-cols-4">
                {[[Clock, "Mais tempo"], [MapPin, "Mobilidade"], [TrendingDown, "Menos custo"], [Rocket, "Mais lucro"]].map(([I, t], i) => {
                  const Ic = I as typeof Clock;
                  return <div key={i} className="rounded-2xl bg-white px-4 py-5 text-[#0b1530]"><Ic className="mx-auto h-6 w-6 text-[#6d4ce0]" /><b className="mt-2 block">{t as string}</b></div>;
                })}
              </div>
              <p className="mt-8 text-lg font-black">Não é sobre tecnologia. <span className="text-[#c4b5fd]">É sobre liberdade e poder de escolha.</span></p>
            </div>
          </section>

          {/* Solução: a plataforma completa */}
          <section className="bg-[#f6f4ff] py-20">
            <div className="mx-auto max-w-6xl px-4">
              <div className="text-center">
                <Eyebrow>Tudo em um só painel</Eyebrow>
                <h2 className="mx-auto mt-4 max-w-4xl text-3xl font-black tracking-tight md:text-5xl">Muito mais que uma IA de WhatsApp: <span className={TEXT_GRAD}>o seu negócio inteiro no piloto automático</span></h2>
                <p className="mx-auto mt-4 max-w-3xl text-lg text-slate-600">Todo mundo vende “IA de WhatsApp”. A Scala AI cuida de cada etapa do seu comercial, do primeiro contato ao dinheiro no caixa.</p>
              </div>
              <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {AREAS.map(({ icon: I, t, d, items }, i) => (
                  <div key={t} className={`${!allAreas && i >= 6 ? "hidden md:flex" : "flex"} flex-col rounded-3xl bg-white p-6 shadow-[0_20px_50px_-30px_rgba(15,23,42,.35)] ring-1 ring-slate-900/5 transition hover:-translate-y-1 hover:shadow-[0_30px_70px_-30px_rgba(109,76,224,.45)]`}>
                    <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg ${GRAD}`}><I className="h-6 w-6" /></span>
                    <h3 className="mt-4 text-lg font-black">{t}</h3>
                    <p className="mt-1 text-sm text-slate-600">{d}</p>
                    <ul className="mt-4 space-y-1.5 text-[13px] text-slate-600">{items.map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />{x}</li>)}</ul>
                  </div>
                ))}
              </div>
              {!allAreas && <div className="mt-5 text-center md:hidden"><button onClick={() => setAllAreas(true)} className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-black text-[#5b21b6] shadow-[0_15px_40px_-20px_rgba(109,76,224,.6)] ring-1 ring-[#6d4ce0]/20">Ver todas as {AREAS.length} funções <ChevronDown className="h-4 w-4" /></button></div>}
              <div className="mt-12 text-center"><Cta><Rocket className="h-5 w-5" /> Quero tudo isso por {brl(PROMO.first)}</Cta><Trust /></div>
            </div>
          </section>

          {/* 100% na nuvem */}
          <section className="relative overflow-hidden bg-[#070b1f] py-20 text-white">
            <Glow />
            <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 lg:grid-cols-2">
              <div>
                <Eyebrow dark>100% na nuvem</Eyebrow>
                <h2 className="mt-4 text-3xl font-black tracking-tight md:text-5xl">Pode desligar o computador. <span className="bg-gradient-to-r from-[#c4b5fd] to-[#7dd3fc] bg-clip-text text-transparent">A Scala AI continua vendendo.</span></h2>
                <p className="mt-5 text-lg text-white/70">Você não contrata servidor nem instala nada. Funciona 24 horas por dia, mesmo com o seu computador e o seu celular desligados.</p>
                <ul className="mt-8 space-y-4">
                  {[[Globe, "Nada para instalar", "nem atualizar ou manter"], [Zap, "Funciona com tudo desligado", "a IA atende, vende, agenda e cobra sozinha, dia e noite"], [Building, "Celular, tablet ou computador", "acesse o painel de onde estiver"], [CreditCard, "Nota fiscal automática", "cada pagamento confirmado já gera a nota do seu cliente"]].map(([I, t, d]) => {
                    const Ic = I as typeof Clock;
                    return <li key={t as string} className="flex gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15"><Ic className="h-5 w-5 text-[#c4b5fd]" /></span><span><b>{t as string}</b><span className="block text-sm text-white/55">{d as string}</span></span></li>;
                  })}
                </ul>
              </div>
              <div>
                <Vsl url="/videos/celular-tablet-scala-ai.mp4?v=3" poster="/videos/celular-tablet-poster.jpg?v=3" onEnd={noop} />
                <p className="mt-3 text-center text-sm text-white/50">Tour completo no celular: todas as funções, tela por tela.</p>
              </div>
            </div>
          </section>

          {/* Frase-âncora */}
          <section className="bg-white py-20">
            <div className="mx-auto max-w-5xl px-4 text-center">
              <Eyebrow>Empreendedor, preste atenção nisto</Eyebrow>
              <h2 className="mx-auto mt-5 max-w-4xl text-4xl font-black leading-[1.08] tracking-tight md:text-6xl">Tudo na vida <span className={TEXT_GRAD}>ou trabalha para você</span>, ou te coloca para trabalhar.</h2>
              <div className="mx-auto mt-12 grid max-w-4xl gap-4 text-left md:grid-cols-2">
                <div className="rounded-[28px] bg-[#fff5f5] p-7 ring-1 ring-red-100">
                  <b className="text-lg text-red-600">Te coloca para trabalhar</b>
                  <ul className="mt-4 space-y-3 text-slate-700">{["O celular que não para de apitar", "A equipe que depende de você para tudo", "O cliente que só compra se você responder", "O negócio que para quando você para"].map((x) => <li key={x} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-100"><X className="h-3.5 w-3.5 text-red-500" /></span>{x}</li>)}</ul>
                </div>
                <div className="rounded-[28px] bg-gradient-to-br from-[#1b1446] to-[#0b1530] p-7 text-white shadow-[0_30px_70px_-30px_rgba(109,76,224,.7)]">
                  <b className="text-lg text-[#c4b5fd]">Trabalha para você</b>
                  <ul className="mt-4 space-y-3 text-white/90">{["Uma IA que atende, vende e cobra sozinha", "Um processo que funciona sem você olhar", "Clientes atendidos de madrugada e no domingo", "Um negócio que cresce enquanto você vive"].map((x) => <li key={x} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400/20"><Check className="h-3.5 w-3.5 text-emerald-300" /></span>{x}</li>)}</ul>
                </div>
              </div>
              <p className="mx-auto mt-10 max-w-3xl text-lg text-slate-700">Hoje, quem trabalha para quem na sua empresa? A Scala AI foi criada para <b>colocar a tecnologia para trabalhar por você</b>, para você voltar a ser o dono, e não o funcionário mais ocupado da empresa.</p>
            </div>
          </section>

          {/* O time comercial de IA, de 2 em 2 */}
          <section className="relative overflow-hidden bg-[#070b1f] py-20 text-white">
            <Glow />
            <div className="relative mx-auto max-w-6xl px-4 text-center">
              <Eyebrow dark>Conheça o seu time</Eyebrow>
              <h2 className="mx-auto mt-5 max-w-4xl text-3xl font-black tracking-tight md:text-5xl">Não é uma IA que atende. <span className="text-[#7dd3fc]">É um time comercial inteiro</span> trabalhando para você</h2>
              <p className="mx-auto mt-5 max-w-3xl text-lg text-white/70">Cada um com nome, rosto e uma função, dentro de um escritório virtual. Sem salário, sem encargos, sem férias e sem falta.</p>
              <div className="mt-12 grid gap-4 text-left sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ["💬", "Atendente", "Responde em segundos, de dia, de noite e no domingo, e fecha a venda."],
                  ["🎯", "Prospectador", "Vai atrás do cliente: acha empresas no Google e por CNAE e começa a conversa."],
                  ["📣", "Disparos", "WhatsApp com variações, SMS e e-mail marketing para a sua base."],
                  ["📅", "Agenda", "Oferece os horários livres e marca no seu Google Agenda, com o link da reunião."],
                  ["💰", "Financeiro e contador", "Cobra por Pix e cartão, cobra quem atrasou e te dá o resumo do caixa."],
                  ["🧠", "Treinadora de vendas", "Lê as conversas, mostra onde a venda travou e ensina a contornar objeções."],
                  ["📸", "Social media", "Reels e Stories todo dia, publicados só com o seu sim."],
                  ["✍️", "Redator de vendas", "Anúncios, páginas de vendas e mensagens que convertem."],
                  ["🚀", "Gestor de tráfego", "Lê os seus anúncios, pausa o que não vende e escala o que dá lucro."],
                  ["💻", "Desenvolvedor", "Cria sites, sistemas e aplicativos com o link pronto."],
                  ["🕵️", "Espião de mercado", "Lê os anúncios dos concorrentes e traz os produtos e as ideias que mais vendem."],
                  ["🧭", "Estrategista", "Monta um funil de vendas pronto para lucrar e revisa o trabalho de todo o time."],
                  ["👥", "Recrutamento", "Recruta e qualifica candidatos para a sua equipe no WhatsApp."],
                  ["⚖️", "Jurídico", "Contratos, LGPD e direito do consumidor."],
                ].map(([e, t, d]) => (
                  <div key={t} className="rounded-[24px] bg-white/[0.06] p-6 ring-1 ring-white/10 backdrop-blur">
                    <div className="text-3xl">{e}</div>
                    <b className="mt-3 block text-lg">{t}</b>
                    <p className="mt-1 text-sm text-white/70">{d}</p>
                  </div>
                ))}
              </div>
              <p className="mx-auto mt-6 max-w-3xl text-sm text-white/50">Você começa com a atendente de IA, a agenda e o funil. O time completo de especialistas está no plano Grande Empresa &amp; Agência: é só subir de plano quando quiser.</p>
              <div className="mx-auto mt-10 max-w-3xl rounded-3xl bg-gradient-to-r from-[#6d4ce0]/30 to-[#3b82f6]/20 p-6 ring-1 ring-white/15">
                <p className="text-xl font-black">Montar esse time com pessoas custaria <span className="text-[#c4b5fd]">mais de R$ 20 mil por mês</span>, e só em horário comercial.</p>
                <p className="mt-1 text-white/70">Na Scala AI, ele começa a trabalhar hoje, por menos de R$ 1 por dia no primeiro mês.</p>
              </div>
              <div className="mt-10"><Cta><Rocket className="h-5 w-5" /> Quero meu time por {brl(PROMO.first)}</Cta><Trust dark /></div>
            </div>
          </section>

          {/* Objeção: funcionários */}
          <section className="bg-white py-20">
            <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 md:grid-cols-2">
              <div>
                <Eyebrow>Sem drama</Eyebrow>
                <h2 className="mt-4 text-3xl font-black tracking-tight md:text-4xl">Não estou falando de demitir ninguém.</h2>
                <p className="mt-4 text-lg text-slate-600">Estou falando de otimizar o seu tempo e o da sua equipe. A plataforma tira do time o trabalho repetitivo e entrega clientes prontos para fechar.</p>
              </div>
              <div className="grid gap-3">
                {[["Sem a Scala AI", ["Equipe sobrecarregada respondendo o mesmo", "Leads esfriando fora do horário", "Mais contratações para dar conta", "Dono preso ao operacional"]], ["Com a Scala AI", ["Equipe focada em fechar e em atender bem", "Resposta em segundos, 24h", "Custo menor para crescer", "Dono livre para pensar em escala"]]].map(([t, xs], i) => (
                  <div key={t as string} className={`rounded-3xl p-6 ${i ? "bg-gradient-to-br from-[#1b1446] to-[#0b1530] text-white shadow-[0_30px_70px_-30px_rgba(109,76,224,.7)]" : "bg-slate-50 ring-1 ring-slate-200"}`}>
                    <b className={i ? "text-[#c4b5fd]" : "text-slate-500"}>{t as string}</b>
                    <ul className="mt-3 space-y-1.5">{(xs as string[]).map((x) => <li key={x} className={`flex gap-2 text-sm ${i ? "text-white/90" : "text-slate-500"}`}>{i ? <Check className="h-4 w-4 shrink-0 text-emerald-300" /> : <X className="h-4 w-4 shrink-0 text-red-400" />}{x}</li>)}</ul>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Como funciona */}
          <section className="bg-[#f6f4ff] py-20">
            <div className="mx-auto max-w-5xl px-4">
              <div className="text-center"><Eyebrow>Simples assim</Eyebrow><h2 className="mt-4 text-3xl font-black tracking-tight md:text-5xl">Comece hoje, em 3 passos</h2></div>
              <div className="mt-12 grid gap-4 md:grid-cols-3">
                {[["1", "Escolha o plano", "Do tamanho do seu negócio, no plano mensal."], ["2", "Pague por Pix ou cartão", "O painel é liberado sozinho e o acesso chega no seu WhatsApp e e-mail. No Autônomo, o 1º mês sai por R$ 29,90."], ["3", "Ligue o piloto automático", "Conecte o WhatsApp pelo QR Code, ajuste seus vendedores de IA e pronto."]].map(([n, t, d]) => (
                  <div key={n} className="rounded-3xl bg-white p-7 shadow-[0_20px_50px_-30px_rgba(15,23,42,.35)] ring-1 ring-slate-900/5">
                    <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-xl font-black text-white ${GRAD}`}>{n}</span>
                    <h3 className="mt-4 text-lg font-black">{t}</h3><p className="mt-1 text-sm text-slate-600">{d}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Valor por dia */}
          <section className="bg-white py-20">
            <div className="mx-auto max-w-4xl px-4 text-center">
              <Eyebrow>Faça a conta por dia</Eyebrow>
              <h2 className="mx-auto mt-4 max-w-3xl text-3xl font-black tracking-tight md:text-5xl">Um time que nunca dorme por <span className={TEXT_GRAD}>menos que um cafezinho por dia</span></h2>
              <div className="mx-auto mt-12 grid max-w-3xl items-center gap-4 text-left md:grid-cols-2">
                <div className="rounded-3xl bg-slate-50 p-7 ring-1 ring-slate-200">
                  <b className="block text-2xl font-black text-slate-400 line-through decoration-red-400/70">Um cafezinho</b>
                  <ul className="mt-4 space-y-2 text-sm text-slate-500">{["Acaba em 5 minutos", "Não traz nenhum cliente", "Amanhã você paga outro"].map((x) => <li key={x} className="flex gap-2"><X className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />{x}</li>)}</ul>
                </div>
                <div className="rounded-3xl bg-gradient-to-br from-[#1b1446] to-[#0b1530] p-7 text-white shadow-[0_40px_80px_-30px_rgba(109,76,224,.8)] md:scale-105">
                  <div className="bg-gradient-to-r from-[#c4b5fd] to-[#7dd3fc] bg-clip-text text-5xl font-black text-transparent">{brlDay(perDay(PROMO.then))}</div>
                  <b className="mt-2 block text-lg">por dia, a sua IA da Scala</b>
                  <ul className="mt-4 space-y-2 text-sm text-white/85">{["Trabalha 24 horas, inclusive domingo", "Responde seus clientes em segundos", "Agenda, vende e envia o link de pagamento"].map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />{x}</li>)}</ul>
                </div>
              </div>
              <p className="mt-10 text-xl font-black">E no 1º mês sai por só <span className={TEXT_GRAD}>{brlDay(perDay(PROMO.first))} por dia</span>.</p>
              <p className="mx-auto mt-3 max-w-2xl text-slate-600">O cafezinho acaba no mesmo dia. Aqui é uma mensalidade, sem fidelidade, de uma ferramenta que trabalha para trazer dinheiro. Não fez sentido? Você cancela.</p>
              <div className="mt-8"><Cta><Rocket className="h-5 w-5" /> Quero por {brl(PROMO.first)}</Cta></div>
              <p className="mt-3 text-xs text-slate-400">Plano Autônomo, cobrado por mês: {brl(PROMO.first)} no 1º mês e {brl(PROMO.then)}/mês depois. Valor por dia calculado em um mês de 30 dias.</p>
            </div>
          </section>

          {/* Planos */}
          <section id="planos" className="relative scroll-mt-20 overflow-hidden bg-[#070b1f] py-20 text-white">
            <Glow />
            <div className="relative mx-auto max-w-6xl px-4">
              <div className="text-center">
                <Eyebrow dark>🎁 Condição liberada para quem assistiu o vídeo</Eyebrow>
                <h2 className="mx-auto mt-5 max-w-3xl text-3xl font-black tracking-tight md:text-5xl">Comece hoje por <span className="bg-gradient-to-r from-[#c4b5fd] to-[#7dd3fc] bg-clip-text text-transparent">{brl(PROMO.first)} no 1º mês</span></h2>
                <p className="mx-auto mt-4 max-w-2xl text-white/70">Por cerca de R$ 1 por dia no 1º mês, um vendedor de IA atende o seu WhatsApp 24 horas, manda áudio, agenda e fecha venda enquanto você dorme. Só a secretária que ele substitui custaria R$ 2.500 por mês.</p>
              </div>
              <div className="mx-auto mt-12 max-w-md">
                <PlanCard tier={PROMO.tier} price={PROMO.first} href={link(PROMO.tier, true)} cta={`Quero começar por ${brl(PROMO.first)}`} badge="🎁 Oferta de boas-vindas" />
              </div>
              <Trust dark />
            </div>
          </section>

          {/* Tour do painel */}
          {info?.tour?.url && (
            <section className="bg-white py-20">
              <div className="mx-auto max-w-5xl px-4 text-center">
                <Eyebrow>Sem mistério</Eyebrow>
                <h2 className="mt-4 text-3xl font-black tracking-tight md:text-5xl">Veja o painel <span className={TEXT_GRAD}>por dentro</span></h2>
                <p className="mx-auto mt-4 max-w-2xl text-slate-600">Cada função na tela de verdade: atendimento em todos os canais, IA, prospecção, tráfego pago, funis, sites, vitrine, escritório virtual, financeiro e equipe.</p>
                <div className="mt-10"><Vsl url={info.tour.url} poster={info.tour.poster} onEnd={noop} /></div>
              </div>
            </section>
          )}

          {/* Depoimentos reais do Google */}
          <GoogleReviews />

          {/* Garantia */}
          <section className="bg-white py-16">
            <div className="mx-auto max-w-4xl px-4">
              <div className="flex flex-col items-center gap-8 rounded-[32px] bg-gradient-to-br from-[#f6f4ff] to-white p-8 text-center shadow-[0_30px_80px_-35px_rgba(109,76,224,.5)] ring-1 ring-[#6d4ce0]/15 md:flex-row md:p-10 md:text-left">
                <img src="/brand/garantia-7-dias.jpg" alt="7 dias de garantia – 100% do dinheiro de volta" className="w-56 shrink-0 md:w-72" />
                <div>
                  <Eyebrow>Risco zero</Eyebrow>
                  <h3 className="mt-3 text-2xl font-black md:text-3xl">O risco é todo nosso: 7 dias de garantia</h3>
                  <p className="mt-3 text-slate-600">Coloque a Scala AI para trabalhar no seu negócio por 7 dias. Se não fizer sentido, peça o estorno pelo próprio painel, sem burocracia e sem explicar o motivo. No Pix o valor volta para a conta de origem; no cartão, aparece como crédito na fatura em até 10 dias úteis.</p>
                </div>
              </div>
            </div>
          </section>

          {/* FAQ */}
          <section className="bg-[#f6f4ff] py-20">
            <div className="mx-auto max-w-3xl px-4">
              <div className="text-center"><Eyebrow>Tire suas dúvidas</Eyebrow><h2 className="mt-4 text-3xl font-black tracking-tight md:text-5xl">Perguntas frequentes</h2></div>
              <div className="mt-10 space-y-3">
                {FAQ.map(([q, a], i) => (
                  <div key={q} className={`overflow-hidden rounded-2xl bg-white ring-1 transition ${open === i ? "shadow-[0_20px_50px_-30px_rgba(109,76,224,.6)] ring-[#6d4ce0]/30" : "ring-slate-900/5"}`}>
                    <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center justify-between gap-3 px-6 py-5 text-left font-bold">{q}<span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${open === i ? "rotate-180 bg-[#6d4ce0] text-white" : "bg-[#6d4ce0]/10 text-[#5b21b6]"}`}><ChevronDown className="h-4 w-4" /></span></button>
                    {open === i && <p className="px-6 pb-5 text-[15px] leading-relaxed text-slate-600">{a}</p>}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* CTA final */}
          <section className="relative overflow-hidden bg-[#070b1f] py-20 text-white">
            <Glow />
            <div className="relative mx-auto max-w-4xl px-4 text-center">
              <img src="/brand/scala-logo-dark.png" alt="Scala AI" className="mx-auto h-20 w-auto" />
              <h2 className="mt-6 text-3xl font-black tracking-tight md:text-5xl">Você pode continuar preso ao seu negócio. <span className="bg-gradient-to-r from-[#c4b5fd] to-[#7dd3fc] bg-clip-text text-transparent">Ou pode fazer ele trabalhar por você.</span></h2>
              <p className="mx-auto mt-5 max-w-2xl text-lg text-white/70">Cada dia sem o piloto automático é cliente indo para o concorrente, meta que não bate e tempo que não volta.</p>
              <div className="mt-9"><Cta><Rocket className="h-5 w-5" /> Quero meu negócio no piloto automático</Cta><Trust dark /></div>
            </div>
          </section>
        </div>
      )}

      {/* Rodapé */}
      <footer className={`bg-[#050816] py-10 text-center ${revealed ? "pb-28 md:pb-10" : ""}`}>
        <img src="/brand/scala-logo-dark.png" alt="Scala AI" className="mx-auto h-12 w-auto opacity-90" />
        <Link href="/login" className="mt-4 inline-block text-xs font-semibold text-white/50 underline-offset-4 hover:underline">Já sou cliente: entrar no painel</Link>
        <p className="mx-auto mt-4 max-w-3xl px-4 text-xs leading-relaxed text-white/35">© 2026 Scala AI · Tecnologia em marketing e vendas. Todos os direitos reservados. Nenhuma parte deste material pode ser reproduzida, distribuída ou transmitida por qualquer forma ou meio sem a autorização prévia por escrito da empresa.</p>
      </footer>

      {/* Barra fixa no celular: o botão de compra sempre à mão */}
      {revealed && (
        <div className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#070b1f]/95 px-4 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-2.5 backdrop-blur-xl md:hidden">
          <button onClick={goPlans} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 py-3.5 text-base font-black text-white shadow-[0_10px_30px_-10px_rgba(16,185,129,.8)]"><Rocket className="h-5 w-5" /> Começar por {brl(PROMO.first)} no 1º mês</button>
          <p className="mt-1 text-center text-[10px] text-white/50">Depois {brl(PROMO.then)}/mês · sem fidelidade · 7 dias de garantia</p>
        </div>
      )}

      {down && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0b2342]/70 p-4 backdrop-blur-sm" onClick={() => setDown(false)}>
          <div className="relative w-full max-w-md rounded-3xl bg-white p-7 text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setDown(false)} className="absolute right-4 top-4 text-slate-400 hover:text-slate-700" aria-label="Fechar"><X className="h-5 w-5" /></button>
            <span className="inline-flex rounded-full bg-[#6d4ce0]/10 px-3 py-1 text-xs font-black uppercase tracking-wider text-[#4c1d95]">Espera! Oferta só desta visita</span>
            <h3 className="mt-3 text-2xl font-black">Ainda não é a hora do plano completo?</h3>
            <p className="mt-2 text-slate-600">Comece pequeno e não perca mais nenhum cliente: um vendedor de IA atendendo no seu WhatsApp 24h por dia.</p>
            <ul className="mx-auto mt-4 max-w-xs space-y-1.5 text-left text-sm">{["1 WhatsApp + 1 vendedor de IA 24h", "CRM com todas as conversas", "Usa a sua própria chave de IA", "Faça o upgrade quando quiser"].map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#6d4ce0]" />{x}</li>)}</ul>
            <div className="mx-auto mt-4 max-w-xs rounded-2xl bg-[#6d4ce0]/10 p-3 text-left text-xs text-slate-600">
              {PLAN_SAVINGS.start.items.map(([t, val]) => <div key={t} className="flex justify-between gap-2"><span>{t}</span><b className="line-through decoration-red-400/70">{money0(val)}</b></div>)}
              <div className="mt-1 flex justify-between border-t border-[#6d4ce0]/30 pt-1 font-bold text-[#4c1d95]"><span>Você deixa de pagar</span><span>{money0(savingTotal("start"))}/mês</span></div>
            </div>
            <div className="mt-4 text-4xl font-black">{brl(startPrice)}<span className="text-sm font-semibold text-slate-400">/mês</span></div>
            <Link href={`/assinar/start?ciclo=mensal${setor ? `&setor=${setor}` : ""}${ref ? `&ref=${ref}` : ""}`} className={`mt-5 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-black text-white shadow-lg ${GRAD}`}><Rocket className="h-4 w-4" /> Quero começar com o Start</Link>
            <button onClick={() => { setDown(false); goPlans(); }} className="mt-3 text-xs font-semibold text-slate-500 underline">Prefiro ver os planos completos</button>
          </div>
        </div>
      )}
    </main>
  );
}

export default function Page() {
  return <Suspense><Offer /></Suspense>;
}
