"use client";
// Tour guiado do painel: um cursor anda pela tela, destaca cada ponto e explica o que fazer ali (não é vídeo).
// Começa sozinho no primeiro acesso do cliente e pode ser refeito pelo botão "Fazer o tour do painel".
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "@/components/SessionProvider";

type Step = { path?: string; sel?: string; text?: string; box?: boolean; title: string; body: string; module?: string; anyModule?: string[]; owner?: boolean };

const side = (href: string) => `aside a[href="${href}"]`;
const STEPS: Step[] = [
  { title: "Bem-vindo ao seu painel! 👋", body: "Vou te mostrar cada parte do painel, passo a passo. Leva uns 3 minutos. Você pode sair quando quiser e refazer o tour depois em Tutoriais." },
  { path: "/", sel: side("/"), title: "Centro de Comando", body: "Aqui é a sua tela inicial: vendas do dia, conversas, agenda e alertas importantes num lugar só. Sempre que quiser voltar ao início, clique aqui." },
  { path: "/", text: "Leads e faturamento por dia", module: "crm", title: "Painel ao vivo 📈", body: "Este painel se atualiza sozinho a cada 15 segundos. A onda mostra os leads e o faturamento de cada dia, a rosca mostra de onde vêm os clientes (WhatsApp, Instagram, prospecção, site) e as barras mostram quanto você vendeu em cada produto ou plano." },
  { path: "/", text: "Mapa em tempo real", module: "crm", title: "Mapa ao vivo do seu negócio 🗺️", body: "Aqui você vê de onde vêm seus clientes e seu dinheiro. As regiões esquentam (azul → vermelho) onde tem mais resultado. O ponto vermelho pulsando é atendimento acontecendo agora e o 💰 piscando é venda que acabou de sair. Troque a camada nos botões: Leads, Ao vivo, Vendas, Prospecção e Afiliados." },
  { path: "/", text: "Mapa em tempo real", module: "crm", title: "Use o mapa para decidir 💡", body: "1) Anuncie onde mais vende e pare de gastar onde ninguém compra. 2) Prospecte as regiões que você ainda não explorou. 3) Compare: muitos leads e poucas vendas num estado? O problema é a abordagem, não a quantidade. 4) Veja onde contratar vendedores e recrutar afiliados. Clique num estado embaixo do mapa para ver o resumo, e na Prospecção clique na empresa para abrir no Google Maps." },
  { path: "/whatsapp", sel: 'a[href="/whatsapp"][title^="Conectar"]', text: "Conexão WhatsApp", module: "whatsapp", title: "1º passo: conecte o WhatsApp", body: "Clique aqui, depois em Conectar, e leia o QR Code com o WhatsApp da empresa (Aparelhos conectados). Pronto: a IA começa a responder os clientes e tudo entra no CRM." },
  { path: "/instagram", sel: 'a[href="/instagram"][title^="Conectar"]', text: "Instagram", module: "instagram", title: "Instagram e Facebook", body: "Aqui você conecta o Instagram Direct e o Messenger em 1 clique, sem copiar chave. A mesma IA passa a atender nos dois canais." },
  { path: "/treinamento", text: "Gerar prompt com IA: conte", box: true, anyModule: ["whatsapp", "instagram"], title: "2º passo: conte sobre a sua empresa 🧠", body: "É AQUI que a IA aprende sobre o seu negócio. Preencha: nome da empresa, segmento, o que você vende (produtos/serviços e preços), horários, endereço, diferenciais e o jeito de falar. Depois clique em “Gerar prompt com IA”: ela escreve todo o treinamento do atendente." },
  { path: "/treinamento", text: "Gerar prompt com IA", anyModule: ["whatsapp", "instagram"], title: "Use o prompt gerado", body: "Leia o texto que a IA criou, ajuste se quiser e clique em usar. Depois role a página e clique em Salvar. A partir daí a IA atende do jeito da sua empresa." },
  { path: "/treinamento", sel: "h1", anyModule: ["whatsapp", "instagram"], title: "Como a IA responde", body: "Nesta mesma tela você escolhe: tempo de resposta (parece humano), quando passar para uma pessoa da equipe, mensagens de follow-up, respostas em áudio, fotos e vídeos que a IA pode enviar e postagens automáticas." },
  { path: "/configuracoes", text: "Principais (WhatsApp & IA)", title: "Configurações principais", body: "Aqui ficam os dados da empresa e a chave de IA. Se o seu plano já vem com a nossa chave (oferta do Autônomo ou a opção \"Use a nossa chave\"), a IA já está ligada e você não precisa mexer aqui. Se você usa a sua própria chave, cole a chave da OpenAI aqui (o passo a passo em vídeo está em Tutoriais & Chaves)." },
  { path: "/configuracoes", text: "Pagamentos", module: "financeiro", title: "Receber pagamentos", body: "Conecte a sua conta Asaas nesta aba. Assim a IA manda link de pagamento por Pix ou cartão e cada venda cai no Financeiro, com nota fiscal automática se você quiser." },
  { path: "/agenda", sel: side("/agenda"), module: "agenda", title: "Google Agenda", body: "Clique aqui e entre com a sua conta Google: a agenda conecta sozinha. A IA oferece os horários livres, marca o cliente e manda o link do Google Meet." },
  { path: "/agentes", text: "Agentes de IA", module: "agentes", title: "Seu time de vendedores de IA", body: "Crie vários vendedores de IA: atendente (responde quem chama) e SDR (vai atrás do cliente). Cada um com o seu treinamento, voz e número de WhatsApp." },
  { path: "/crm", sel: side("/crm"), module: "crm", title: "CRM Kanban", body: "Todo cliente que fala com você vira um card aqui. Eles andam sozinhos pelas etapas conforme a IA atende, agenda e vende. Você também pode arrastar os cards." },
  { path: "/crm?view=conversas", sel: side("/crm?view=conversas"), module: "crm", title: "Todas as conversas", body: "Veja cada conversa em tempo real. Quer assumir? Abra a conversa e pause a IA: você responde e ela volta depois. A etiqueta mostra quem está atendendo." },
  { path: "/metricas", sel: side("/metricas"), anyModule: ["whatsapp", "instagram", "crm"], title: "Métricas", body: "Quantos clientes chegaram, de onde vieram, quantos foram atendidos, agendados e quanto foi vendido." },
  { path: "/vitrine", sel: side("/vitrine"), module: "vitrine", title: "Vitrine de Produtos", body: "Cadastre seus produtos e serviços com foto, preço e link de pagamento. Quando o cliente perguntar, a IA envia sozinha. Produto físico tem controle de estoque automático." },
  { path: "/marketing", sel: side("/marketing"), anyModule: ["disparo", "prospeccao", "marketing", "sms", "trafego", "sites", "funis"], title: "Marketing & Prospecção", body: "Aqui ficam as ferramentas para ir atrás de clientes e vender mais. Vou te mostrar as principais." },
  { path: "/prospeccao?canal=whatsapp", text: "Disparo", anyModule: ["disparo", "prospeccao"], title: "Disparo em massa no WhatsApp", body: "Escolha os contatos (CRM ou lista), escreva a mensagem e dispare. A IA cria variações e envia com intervalo para o WhatsApp não bloquear. Quem responde, a IA atende." },
  { path: "/prospeccao?captar=cnae", text: "Captar / Importar Leads", module: "prospeccao", title: "Prospecção no Google e por CNAE", body: "Ache empresas pelo Google Maps ou pelo CNAE (com o nome do dono). Depois é só disparar: o SDR de IA aborda, qualifica e manda para você quem tem interesse." },
  { path: "/email-marketing", text: "E-mail", module: "marketing", title: "E-mail Marketing", body: "Monte sequências de e-mails que saem sozinhas, dia após dia. Quem responde sai da sequência e entra no CRM." },
  { path: "/linkedin", text: "LinkedIn", module: "marketing", title: "LinkedIn", body: "Organize a prospecção no LinkedIn: manual (o painel diz quem chamar e a mensagem pronta) ou automática pelo Snov.io." },
  { path: "/trafego", text: "Tráfego", module: "trafego", title: "Tráfego Pago com IA", body: "Conecte a conta de anúncios da Meta: a IA analisa cada campanha e diz o que escalar, otimizar ou pausar." },
  { path: "/sites", text: "Clientes de Sites", module: "sites", title: "Criação de Sites", body: "Crie sites prontos para empresas sem site e venda com mensalidade. A prévia é gerada sozinha e o disparo em massa manda para os donos." },
  { path: "/funis", text: "Funis", module: "funis", title: "Funis de Vendas", body: "A IA cria a página de vendas, o checkout e a recuperação de quem não pagou, pelo WhatsApp e e-mail." },
  { path: "/escritorio", sel: side("/escritorio"), anyModule: ["escritorio", "agentes", "especialistas", "equipe", "financeiro", "contador"], title: "Escritório Virtual", body: "Seu escritório visto de cima: o time de IA e as pessoas da equipe trabalhando, quem está em atendimento ao vivo, chat da equipe e link de reunião." },
  { path: "/escritorio", text: "Time de Especialistas", module: "especialistas", title: "Time de Especialistas", body: "Seu time de IA com nome e rosto: copywriter, tráfego, web designer, social media, vendas, estrategista, jurídico, contábil e a recrutadora. Ligue o piloto automático e todo dia, no horário que escolher, cada um manda o trabalho pronto no seu WhatsApp. Post da Social Media: responda SIM e ele é publicado no Instagram. Também dá para conversar com cada um aqui e pedir o que quiser." },
  { path: "/equipe", text: "Equipe", anyModule: ["equipe", "contador"], owner: true, title: "Equipe e comissões", body: "Cadastre vendedores com link próprio e comissão automática, e dê acesso ao seu contador." },
  { path: "/financeiro", text: "Financeiro", module: "financeiro", title: "Financeiro", body: "Faturamento por mês e por ano, cobranças, saldo e extrato. Tudo vindo do Asaas, sem planilha." },
  { path: "/tutoriais", sel: side("/tutoriais"), title: "Tutoriais & Chaves", body: "Vídeos curtos de cada função e o passo a passo de cada chave. Se travar em algo, comece por aqui. O botão para refazer este tour também fica aqui." },
  { path: "/integracoes", sel: side("/integracoes"), title: "Integrações", body: "Conecte outras ferramentas, como o Claude: você pede em português e ele faz no seu painel." },
  { path: "/assinatura", sel: side("/assinatura"), owner: true, title: "Meu Plano", body: "Veja o seu plano, os dias restantes, faça upgrade ou cancele." },
  { path: "/", sel: 'button[aria-label="Alfred"]', module: "secretario", title: "Assistente de voz", body: "Toque no microfone desta barra e fale o que precisa (ou escreva). Ele responde falando, abre a função no painel clicando na sua frente e faz as tarefas para você." },
  { path: "/", title: "Pronto! 🚀", body: "Agora é com você: 1) conecte o WhatsApp, 2) conte sobre a sua empresa em Treinamento e gere o prompt, 3) conecte a Agenda. A IA começa a vender. Quer ver de novo? Tutoriais → Fazer o tour do painel." },
];

const KEY = "scala_tour_done";
const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== "hidden"; };
const area = (el: Element) => { const r = el.getBoundingClientRect(); return r.width * r.height; };
function findTarget(s: Step): Element | null {
  if (s.sel) {
    // no menu lateral prefere o item com nome (o mais largo), não o ícone da barra fina
    const els = [...document.querySelectorAll(s.sel)].filter(visible).sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width);
    if (els[0]) return els[0];
  }
  if (s.text) {
    const t = s.text.toLowerCase();
    const cands = [...document.querySelectorAll("main *")]
      .filter((el) => visible(el) && (el.textContent ?? "").trim().length < 160 && (el.textContent ?? "").toLowerCase().includes(t));
    let el = cands.sort((a, b) => area(a) - area(b))[0] ?? null;
    if (el && s.box) { // sobe até o quadro que tem os campos para preencher
      let p: Element | null = el;
      for (let i = 0; i < 8 && p; i++) { p = p.parentElement; if (p && p.querySelectorAll("input, textarea").length >= 3) { el = p; break; } }
    }
    if (el) return el;
    const h = document.querySelector("main h1"); if (h && visible(h)) return h;
  }
  return null;
}

export function startPanelTour() { window.dispatchEvent(new Event("scala:tour")); }

export function PanelTour() {
  const app = useSession();
  const router = useRouter();
  const path = usePathname();
  const steps = useMemo(() => STEPS.filter((s) => (!s.module || app.modules.includes(s.module as never)) && (!s.anyModule || s.anyModule.some((m) => app.modules.includes(m as never))) && (!s.owner || app.role === "cliente" || app.isSuperAdmin)), [app]);
  const [idx, setIdx] = useState<number | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [vw, setVw] = useState(1200);
  const target = useRef<Element | null>(null);

  // Abre sozinho no primeiro acesso do dono da conta; depois só pelo botão
  useEffect(() => {
    const open = () => { try { sessionStorage.setItem("scalaTourOn", "1"); } catch { /* sem storage */ } setIdx(0); };
    window.addEventListener("scala:tour", open);
    let done = true; try { done = localStorage.getItem(KEY) === "1"; } catch { /* sem storage */ }
    const auto = !done && app.role === "cliente" && !app.impersonating && !app.isSuperAdmin ? setTimeout(open, 1800) : null;
    return () => { window.removeEventListener("scala:tour", open); if (auto) clearTimeout(auto); };
  }, [app]);

  const finish = useCallback(() => { setIdx(null); setRect(null); try { localStorage.setItem(KEY, "1"); sessionStorage.removeItem("scalaTourOn"); } catch { /* sem storage */ } }, []);
  const step = idx !== null ? steps[idx] : null;

  // Vai até a página do passo, espera o elemento aparecer e posiciona o destaque e o cursor
  useEffect(() => {
    if (!step) return;
    setRect(null); target.current = null;
    const want = step.path;
    const here = typeof window !== "undefined" ? window.location.pathname + window.location.search : path;
    if (want && here !== want && !(want === "/" && path === "/")) router.push(want);
    let tries = 0; let stop = false;
    const look = () => {
      if (stop) return;
      const el = step.sel || step.text ? findTarget(step) : null;
      const onPage = !want || window.location.pathname === want.split("?")[0];
      if (el && onPage) {
        target.current = el;
        el.scrollIntoView({ block: el.getBoundingClientRect().height > window.innerHeight * 0.6 ? "start" : "center", behavior: "smooth" });
        setTimeout(() => { if (!stop) setRect(el.getBoundingClientRect()); }, 450);
        return;
      }
      if (++tries < 40) setTimeout(look, 150); else setRect(null);
    };
    setTimeout(look, 200);
    return () => { stop = true; };
  }, [step, router, path]);

  useEffect(() => {
    if (!step) return;
    const upd = () => { setVw(window.innerWidth); if (target.current) setRect(target.current.getBoundingClientRect()); };
    upd();
    window.addEventListener("resize", upd); window.addEventListener("scroll", upd, true);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") finish(); if (e.key === "ArrowRight") setIdx((i) => (i !== null && i < steps.length - 1 ? i + 1 : i)); if (e.key === "ArrowLeft") setIdx((i) => (i ? i - 1 : i)); };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("resize", upd); window.removeEventListener("scroll", upd, true); window.removeEventListener("keydown", key); };
  }, [step, finish, steps.length]);

  if (!step || idx === null) return null;
  const pad = 8;
  const mobile = vw < 768;
  const hole = rect ? { left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 } : null;
  const cardW = mobile ? vw - 24 : 360;
  let card: React.CSSProperties;
  const big = hole && (hole.height > window.innerHeight * 0.45 || hole.width > window.innerWidth * 0.6);
  if (big && !mobile) card = { right: 20, bottom: 20, width: cardW };
  else if (mobile || !hole) card = mobile ? { left: 12, right: 12, bottom: 16 } : { left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: 420 };
  else {
    const below = hole.top + hole.height + 210 < window.innerHeight;
    const left = Math.min(Math.max(12, hole.left + hole.width / 2 - cardW / 2), window.innerWidth - cardW - 12);
    card = below ? { left, top: hole.top + hole.height + 14, width: cardW } : { left, top: Math.max(12, hole.top - 14 - 200), width: cardW };
    if (hole.left + hole.width < 300 && hole.height < 80) card = { left: hole.left + hole.width + 18, top: Math.max(12, Math.min(hole.top - 20, window.innerHeight - 230)), width: cardW }; // item do menu lateral: balão ao lado
  }
  const cx = hole ? hole.left + hole.width * 0.6 : vw / 2;
  const cy = hole ? Math.max(hole.top + Math.min(hole.height * 0.6, 160), 20) : 200;
  const last = idx === steps.length - 1;

  return (
    <div className="fixed inset-0 z-[2147483000]" aria-live="polite">
      <style>{`@keyframes tourRing{0%,100%{box-shadow:0 0 0 9999px rgba(8,15,30,.62),0 0 0 3px #22c55e,0 0 18px 4px rgba(34,197,94,.55)}50%{box-shadow:0 0 0 9999px rgba(8,15,30,.62),0 0 0 3px #22c55e,0 0 30px 10px rgba(34,197,94,.35)}}@keyframes tourClick{0%{transform:scale(.4);opacity:.9}100%{transform:scale(2.2);opacity:0}}`}</style>
      {hole ? (
        <div className="pointer-events-none absolute rounded-xl transition-all duration-500 ease-out" style={{ ...hole, animation: "tourRing 1.8s ease-in-out infinite" }} />
      ) : <div className="absolute inset-0 bg-[rgba(8,15,30,.62)]" />}
      {/* cursor que anda até o ponto */}
      <div className="pointer-events-none absolute transition-all duration-700 ease-in-out" style={{ left: cx, top: cy }}>
        {hole && <span key={idx} className="absolute -left-3 -top-3 h-6 w-6 rounded-full border-2 border-green-400" style={{ animation: "tourClick 1.2s ease-out 0.7s infinite" }} />}
        <svg width="22" height="22" viewBox="0 0 24 24" className="drop-shadow-[0_3px_6px_rgba(0,0,0,.35)]"><path d="M5 2.5v16.2l4.3-4.1 2.9 6.6 2.3-1-2.9-6.5 6-.3z" fill="#0a0a0a" stroke="#fff" strokeWidth="1.1" strokeLinejoin="round" /></svg>
      </div>
      <div className="absolute rounded-2xl border border-white/10 bg-[#0f1b2d] p-4 text-white shadow-2xl transition-all duration-500" style={card}>
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-green-300"><span>Tour do painel</span><span>{idx + 1} de {steps.length}</span></div>
        <div className="mb-2 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-green-400 transition-all" style={{ width: `${((idx + 1) / steps.length) * 100}%` }} /></div>
        <h3 className="text-base font-black">{step.title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-white/85">{step.body}</p>
        <div className="mt-3 flex items-center gap-2">
          <button onClick={finish} className="text-xs text-white/60 hover:text-white">Sair do tour</button>
          <div className="ml-auto flex gap-2">
            {idx > 0 && <button onClick={() => setIdx(idx - 1)} className="rounded-lg border border-white/20 px-3 py-1.5 text-sm hover:bg-white/10">Voltar</button>}
            <button onClick={() => (last ? finish() : setIdx(idx + 1))} className="rounded-lg bg-green-500 px-4 py-1.5 text-sm font-bold text-white hover:bg-green-600">{last ? "Concluir" : "Próximo"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
