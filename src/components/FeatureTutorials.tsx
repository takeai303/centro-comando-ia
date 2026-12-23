"use client";
// Tutoriais das funções do painel: tour em vídeo (computador e celular) com capítulos clicáveis
// + passo a passo de cada função + tutorial do conector Claude.
import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Laptop, PlayCircle, Smartphone } from "lucide-react";
import { Badge, Card } from "./ui";
import { cn } from "@/lib/format";
import CH from "@/lib/tour-chapters.json";

type F = { id: string; emoji: string; title: string; what: string; href: string; steps: string[]; isNew?: boolean; nov?: number };

function Rich({ t }: { t: string }) {
  return <>{t.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") ? <b key={i} className="text-fg">{p.slice(2, -2)}</b> : <span key={i}>{p}</span>))}</>;
}
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export const CLAUDE_COMMANDS = [
  "Mostra o status do meu tráfego pago e as métricas dos últimos 7 dias.",
  "Analisa minhas campanhas e me diz quais devo pausar e quais escalar.",
  "Cria uma campanha de mensagens no WhatsApp, R$ 30 por dia, em Salvador, mulheres de 25 a 45 anos, com 3 anúncios para a limpeza de pele.",
  "Dá entrada de 10 unidades do Kit Skincare no estoque.",
  "Treina a IA de atendimento da minha clínica: vendemos limpeza de pele por R$ 189 e o plano mensal por R$ 397. Ela deve agendar e mandar o link de pagamento.",
  "Dispara para os contatos com a etiqueta 'Cliente' a mensagem: Oi {nome}, esta semana tem 15% na limpeza de pele.",
  "Cria um site para a Barbearia do Zé em Salvador e me manda o link.",
];

const FEATURES: F[] = [
  { id: "mapa", emoji: "🗺️", title: "Mapa ao vivo e painel com gráficos", what: "De onde vêm seus clientes e seu dinheiro, em tempo real.", href: "/", isNew: true, nov: 3, steps: ["Abra o **Centro de Comando**: o painel ao vivo fica no topo e se atualiza sozinho.", "No mapa, escolha a camada: **Leads, Ao vivo, Vendas, Prospecção ou Afiliados**. As regiões esquentam onde tem mais resultado.", "🔴 Ponto pulsando = atendimento agora. 💰 piscando = venda nas últimas 6 h.", "Use para decidir **onde anunciar, onde prospectar e qual região converte melhor**. Clique num estado para ver o resumo.", "Na **Prospecção**, clique na empresa e abra no **Google Maps**. O mapa fica claro de dia e escuro à noite (ou escolha Satélite)."] },
  { id: "retorno", emoji: "⏰", title: "Retorno no dia e hora que o cliente pediu", what: "Follow-up personalizado e automático.", href: "/crm", isNew: true, nov: 44, steps: ["Se o cliente disser que não pode falar agora, a IA pergunta: **“Qual o melhor dia e horário para eu te chamar?”**.", "Ela marca o retorno, coloca a etiqueta **Retorno DD/MM** e move o card para **Follow-up**.", "No dia e hora combinados a mensagem sai sozinha. Até lá, nenhum follow-up para esse cliente.", "Quem só parou de responder recebe o follow-up normal **a cada 24 h**. Sem interesse vai sozinho para a coluna vermelha."] },
  { id: "igcomentarios", emoji: "💬", title: "Comentários do Instagram com IA", what: "Responde de acordo com o post e chama no Direct quem quer comprar.", href: "/configuracoes#instagram", isNew: true, nov: 56, steps: ["Conecte o Instagram em **Instagram**.", "Em **Configurações → Instagram**, deixe **“A IA decide”** e, se quiser, **“Só quem comentou”** no Direct (amigos ficam de fora).", "A IA lê o post e o comentário e responde em público. Quem pergunta preço ou quer comprar recebe mensagem no Direct e entra no CRM."] },
  { id: "inicio", emoji: "🏠", title: "Centro de Comando", what: "O resumo do negócio numa tela só.", href: "/", steps: ["Abra **Centro de Comando** no menu.", "Veja os números do topo: **leads no funil**, **recebido no mês**, **receita recorrente** e **compromissos**.", "Clique em **abrir** em qualquer quadro (CRM, sites, e-mails, financeiro) para ir direto à tela completa."] },
  { id: "alfred", emoji: "🎩", title: "Alfred, secretário de IA", what: "Comandos por voz ou texto que o painel executa.", href: "/", steps: ["Clique no **Alfred** (holograma verde no canto de baixo da tela).", "Fale ou digite o pedido, por exemplo: **“cria um site para a pizzaria Bella em Salvador e manda no WhatsApp 71 99999-9999”**.", "Ele executa e avisa quando terminou. Se faltar algum dado, ele pergunta."] },
  { id: "crm", emoji: "📋", title: "CRM Kanban", what: "Todos os contatos organizados por etapa.", href: "/crm", steps: ["Abra **CRM Kanban**. Cada coluna é uma etapa (Novo lead, Em atendimento IA, Agendado, Humano, Concluído).", "Arraste o card para mudar de etapa, ou deixe a IA mover sozinha.", "Clique no card para ver a conversa, etiquetas, origem e anotações.", "Use os filtros do topo (etiqueta, canal, origem, data) para achar quem você quer."] },
  { id: "conversas", emoji: "💬", title: "Todas as conversas", what: "WhatsApp, Instagram e Facebook num lugar só.", href: "/crm?view=conversas", steps: ["Abra **Todas as conversas**.", "Clique numa conversa para ler e responder.", "Para assumir o atendimento, clique em **Assumir**: a IA pausa naquela conversa até você devolver."] },
  { id: "agenda", emoji: "📅", title: "Google Agenda", what: "A IA marca horários na sua agenda.", href: "/agenda", steps: ["Conecte a agenda em **Tutoriais → Conectar o Google Agenda** (1 clique).", "Defina duração da consulta e horário de funcionamento em **Treinamento da IA → Comando**.", "A IA só oferece horários livres, cria o evento com link do Meet e manda lembrete."] },
  { id: "metricas", emoji: "📊", title: "Métricas", what: "De onde vêm os clientes e quanto viram venda.", href: "/metricas", steps: ["Abra **Métricas** e escolha o período no topo.", "Veja mensagens recebidas, respondidas pela IA, transferências e agendamentos.", "Compare as origens (anúncio, Instagram, site, orgânico) para saber onde investir."] },
  { id: "disparo", emoji: "📲", title: "Disparo no WhatsApp", what: "Mensagens em massa com proteção do número.", href: "/prospeccao?canal=whatsapp", steps: ["Vá em **Marketing & Prospecção → Disparo WhatsApp**.", "Escolha **Leads captados**, **Contatos do CRM** ou cole números avulsos.", "Escreva até **3 mensagens** usando **{nome}**, ou use o **Gerador automático com IA**.", "Deixe ligado **Variar mensagens com IA** e mantenha intervalos de 20 a 60 segundos.", "Clique em **Iniciar disparo** ou **Agendar** para outro dia e hora."] },
  { id: "oficial", emoji: "✅", title: "WhatsApp API Oficial (Meta)", what: "Disparo oficial com modelos aprovados, sem risco de bloqueio por disparo.", href: "/prospeccao?canal=whatsapp", isNew: true, steps: ["No app da Meta (developers.facebook.com) adicione o produto **WhatsApp** e escolha o número.", "Copie o **Phone number ID** e o **WABA ID** e gere um **token permanente** em Usuários do sistema.", "Cole os 3 em **Configurações → WhatsApp API Oficial** e salve.", "Em **Disparo WhatsApp**, escolha o canal **WhatsApp API Oficial**, copie a URL e o token do webhook para a Meta e marque **messages**.", "Clique em **Ligar respostas no CRM**, escolha um **modelo aprovado** (ou crie um em **Criar modelo novo**) e dispare."] },
  { id: "sms", emoji: "✉️", title: "Disparo de SMS", what: "Para lembretes e quem não tem WhatsApp.", href: "/prospeccao?canal=sms", steps: ["Configure a chave da Comtele em **Tutoriais → SMS**.", "Em **Disparo SMS**, escolha os contatos, escreva a mensagem e inicie."] },
  { id: "email", emoji: "📧", title: "E-mail Marketing", what: "Campanhas e sequências automáticas.", href: "/email-marketing", steps: ["Configure a Brevo em **Tutoriais → E-mail marketing** (grátis para começar).", "Escolha os destinatários do CRM (todos, etiqueta ou etapa).", "Escreva o assunto e o texto, ou monte uma sequência de 3 a 5 e-mails, e envie ou agende."] },
  { id: "google", emoji: "📍", title: "Prospecção no Google Maps", what: "Empresas com telefone, prontas para abordar.", href: "/prospeccao?captar=google", steps: ["Vá em **Prospecção Google**, digite o ramo (ex.: barbearia) e a cidade.", "Clique em **Buscar no Google**: aparecem nome, telefone, nota e se tem site.", "Marque as empresas e clique em **Salvar leads** ou ofereça um site direto."] },
  { id: "cnae", emoji: "🏢", title: "Prospecção por CNAE", what: "Empresas pelo CNPJ e atividade.", href: "/prospeccao?captar=cnae", steps: ["Abra **Prospecção CNAE**, escolha a atividade, a cidade e o estado.", "Filtre por data de abertura e situação e clique em **Buscar**.", "Salve os leads e mande para o disparo."] },
  { id: "importar", emoji: "⬆️", title: "Importar leads", what: "Planilha ou números colados.", href: "/prospeccao?captar=file", steps: ["Abra **Importar Leads** e envie a planilha (CSV/Excel) ou cole os números, um por linha.", "Os contatos entram no CRM e ficam disponíveis para disparo e e-mail."] },
  { id: "trafego", emoji: "📣", title: "Tráfego Pago (Meta Ads)", what: "Métricas, análise e criação de campanhas com IA.", href: "/trafego", steps: ["Clique em **Conectar com o Facebook** e escolha a conta de anúncios.", "Veja gasto, resultados, custo por resultado e alertas de cada campanha.", "Peça a análise para a IA: ela diz o que **escalar, otimizar ou pausar**.", "Em **Criar campanha com IA**, descreva o produto, cidade, público e verba: ela cria pausada para você revisar e publicar."] },
  { id: "espiao", emoji: "🕵️", title: "Espião de Anúncios", what: "Anúncios dos concorrentes para inspirar os seus.", href: "/espiao", steps: ["Digite o nome do concorrente ou um termo e o país.", "Veja os anúncios ativos e salve os melhores como referência."] },
  { id: "funis", emoji: "🔻", title: "Funis de Vendas", what: "Funis profissionais prontos com o fluxo na tela.", href: "/funis", steps: ["Abra **Funis de Vendas** e escolha o modelo: vendas, VSL, lançamento, webinar, quiz, aplicação, isca ou upsell.", "Informe o produto e o preço: a IA cria as páginas, o checkout e o remarketing.", "Veja o fluxo desenhado (página → checkout → upsell → downsell → obrigado) e edite cada página."] },
  { id: "funil", emoji: "♻️", title: "Recuperação de checkout", what: "Quem não comprou volta pelo WhatsApp e e-mail.", href: "/funis", steps: ["Dentro do funil, deixe ligado **Não comprou → remarketing**.", "Quem preenche o checkout e não paga entra no CRM com a etiqueta **Checkout abandonado**.", "Recebe mensagens em 15 min, 24 h e 72 h; ao pagar vira **Cliente** sozinho."] },
  { id: "sites", emoji: "🌐", title: "Criação de Sites", what: "Sites com vídeo do tema, link na bio e página de vendas.", href: "/sites", steps: ["Clique em **Criar novo site** ou busque empresas sem site no Google.", "Escolha o formato (site completo, link na bio ou página de vendas): a IA escreve tudo e coloca o **vídeo do ramo** no topo.", "Envie a prévia no WhatsApp: quando o cliente paga, o site fica no ar e a mensalidade é cobrada sozinha."] },
  { id: "escritorio", emoji: "🏢", title: "Escritório Virtual", what: "Sua empresa vista de cima, com a sua logo.", href: "/escritorio", steps: ["Abra **Escritório Virtual**: vendedores, agentes de IA e especialistas aparecem como bonecos.", "Escolha o **modelo do escritório** (moderno, tech, clássico, praia, industrial).", "A logo da sua empresa (Configurações → Minha marca) aparece na parede."] },
  { id: "escritorio2", emoji: "🎥", title: "Reunião com o time", what: "Link do Meet ou Teams para todos de uma vez.", href: "/escritorio", steps: ["No **Escritório Virtual**, em **Reunião com o time**, escolha **Google Meet** ou **Microsoft Teams**.", "Defina assunto e horário (no Teams, cole o link da reunião).", "Clique em **Enviar link para o time**: vai no chat da equipe e no WhatsApp de cada vendedor."] },
  { id: "agentes", emoji: "🤖", title: "Time de Vendas IA", what: "SDR, atendentes e a Sofia do RH.", href: "/agentes", steps: ["Clique em **Novo agente** e escolha o tipo (SDR, receptivo, RH).", "Use **Gerar Prompt Profissional com IA** ou um dos scripts prontos.", "Ative o agente: ele atende no WhatsApp/Instagram com o prompt escolhido."] },
  { id: "treino", emoji: "🧠", title: "Treinamento da IA com gerador de prompt", what: "Conte sobre a empresa e a IA escreve o prompt.", href: "/treinamento", isNew: true, steps: ["Abra **Treinamento da IA**. No quadro **Gerar prompt com IA**, escolha **Atendimento**, **Prospecção ativa** ou **Os dois**.", "Preencha nome, ramo, **o que você vende com preços**, diferenciais, público e funcionamento.", "Marque as **tarefas** (tirar dúvidas, agendar, vender com link, qualificar, recuperar, pós-venda, passar para humano).", "Clique em **Gerar prompt com IA**, revise, clique em **Usar este prompt** e depois em **Salvar tudo**.", "Prefere pelo Claude? Peça: **“treina a IA de atendimento da minha empresa com estas informações…”**."] },
  { id: "especialistas", emoji: "🎓", title: "Time de Especialistas", what: "9 especialistas de IA com nome e rosto, dentro do Escritório.", href: "/escritorio#especialistas", isNew: true, nov: 20, steps: ["Abra o **Escritório Virtual** e role até **Time de Especialistas**.", "Escolha o especialista (ex.: **Lucas, Copywriter**) e peça o que precisa (ex.: **“roteiro de reels para minha clínica”**).", "No **Piloto automático**, informe o WhatsApp que recebe, o horário e ligue quem você quer.", "Todo dia cada um manda o trabalho pronto **no seu WhatsApp**. No post da Social Media, responda **SIM** para publicar no Instagram ou **NÃO** para descartar."] },
  { id: "rh", emoji: "👩‍💼", title: "Recrutadora (RH) no WhatsApp", what: "Candidatos avaliados e novos afiliados todo dia.", href: "/escritorio#especialistas", isNew: true, nov: 32, steps: ["Em **Conexão WhatsApp**, escolha um número e selecione **Sofia – Recrutadora (RH)** como agente.", "Quem quiser vender o seu produto conversa com ela e é qualificado.", "Ligue a **Sofia** no **Piloto automático**: todo dia chega no seu WhatsApp quem vale **CONTRATAR**, os dados de cada um e quem se afiliou."] },
  { id: "equipe", emoji: "🤝", title: "Equipe & Comissões", what: "Vendedores com link próprio e comissão automática.", href: "/equipe", steps: ["Clique em **Novo vendedor**: nome, WhatsApp, e-mail e % de comissão.", "Cada vendedor recebe um **link monitorado**: venda pelo link divide a comissão na hora que cai no Asaas.", "O vendedor vê o saldo no painel dele, cadastra o Pix e pode ligar o **Pix automático** (a cada 30 dias)."] },
  { id: "financeiro", emoji: "💳", title: "Financeiro Asaas", what: "Cobranças, Pix Automático, cartão e nota fiscal.", href: "/financeiro", steps: ["Configure o Asaas em **Tutoriais → Receber pagamentos**.", "Veja recebidos, pendentes, saldo e extrato.", "Ligue a **nota fiscal automática** para cada pagamento confirmado."] },
  { id: "contabil", emoji: "🧾", title: "Relatório Contábil", what: "Relatórios prontos para o contador.", href: "/contabil", steps: ["Escolha o mês e veja entradas, taxas e líquido.", "Exporte ou dê ao seu contador um acesso próprio, só de leitura."] },
  { id: "vitrine", emoji: "🛍️", title: "Vitrine de Produtos", what: "Produtos com fotos, vídeos e link de pagamento.", href: "/vitrine", steps: ["Clique em **Novo produto**: nome, preço, descrição, fotos e vídeos.", "Opcional: order bump, upsell e downsell para vender mais no checkout.", "Deixe **Ativo**: a IA envia o produto quando o cliente pergunta."] },
  { id: "estoque", emoji: "📦", title: "Controle de estoque automático", what: "Só para produtos físicos: cada venda paga baixa o estoque sozinha.", href: "/vitrine", isNew: true, steps: ["Na **Vitrine**, edite o produto e em **Tipo de produto** escolha **Produto físico**. Digital, SaaS, site, curso e mentoria ficam como **Digital, serviço ou assinatura**: são ilimitados e nunca esgotam.", "Informe a **quantidade** e o **estoque mínimo** (quando avisar) e salve.", "Cada venda **paga** tira 1 unidade. Estoque baixo gera alerta; **esgotado**, a IA e o checkout param de vender.", "Chegou mercadoria? Clique no estoque do produto → **Chegou mercadoria (entrada)**. Contou o estoque? Use **Contei o estoque**. Tudo fica no **histórico**."] },
  { id: "integracoes", emoji: "🔌", title: "Integrações", what: "Plataformas de venda, CRM antigo e Claude.", href: "/integracoes", steps: ["Conecte Hotmart, Kiwify, Eduzz e outras: as vendas caem no painel e os compradores no CRM.", "Traga os contatos do seu CRM antigo em **Já usa outro CRM?**.", "No cartão **Claude (conector MCP)**, gere o link para comandar o painel pelo Claude (veja o tutorial abaixo)."] },
  { id: "config", emoji: "⚙️", title: "Configurações", what: "Empresa, chaves, canais e pagamentos.", href: "/configuracoes", steps: ["Preencha **Minha marca** (logo e nome) e **Seu negócio**.", "Cole as chaves seguindo os tutoriais de chaves acima.", "Conecte WhatsApp, Instagram, Facebook e a API Oficial, quando quiser."] },
];

export function FeatureTutorials() {
  const vid = useRef<HTMLVideoElement>(null);
  const nov = useRef<HTMLVideoElement>(null);
  const seekNov = (t: number) => {
    const v = nov.current; if (!v) return;
    v.scrollIntoView({ behavior: "smooth", block: "center" });
    const go = () => { v.currentTime = t; v.play().catch(() => {}); };
    if (v.readyState >= 1) go(); else { v.preload = "metadata"; v.addEventListener("loadedmetadata", go, { once: true }); v.load(); }
  };
  const [dev, setDev] = useState<"pc" | "cel">("pc");
  const [open, setOpen] = useState("");
  const seek = (t: number) => {
    const v = vid.current; if (!v) return;
    v.scrollIntoView({ behavior: "smooth", block: "center" });
    const go = () => { v.currentTime = t; v.play().catch(() => {}); };
    if (v.readyState >= 1) go(); else { v.preload = "metadata"; v.addEventListener("loadedmetadata", go, { once: true }); v.load(); }
  };
  return (
    <div className="mb-6 space-y-4">
      <Card title="🆕 Novidades: mapa ao vivo, especialistas no WhatsApp e mais" actions={<Badge tone="ok">NOVO</Badge>}>
        <div className="overflow-hidden rounded-2xl border border-line bg-black shadow">
          <video ref={nov} src="/videos/tutoriais/novidades.mp4?v=1" poster="/videos/tutoriais/novidades.jpg?v=1" controls playsInline preload="none" className="aspect-video w-full" />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[["Mapa ao vivo", 3], ["Time de Especialistas", 20], ["Recrutadora (RH)", 32], ["Retorno no dia e hora", 44], ["Instagram com IA", 56]].map(([l, t]) => (
            <button key={String(l)} onClick={() => seekNov(Number(t))} className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-semibold hover:border-accent/50"><PlayCircle className="h-3.5 w-3.5 text-accent" /> {l} ({mmss(Number(t))})</button>
          ))}
        </div>
      </Card>

      <Card title="🎬 Tour completo do painel: todas as funções" actions={
        <div className="flex gap-1">
          <button onClick={() => setDev("pc")} className={cn("flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold", dev === "pc" ? "border-accent bg-accent text-white" : "border-line")}><Laptop className="h-3.5 w-3.5" /> Computador</button>
          <button onClick={() => setDev("cel")} className={cn("flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold", dev === "cel" ? "border-accent bg-accent text-white" : "border-line")}><Smartphone className="h-3.5 w-3.5" /> Celular</button>
        </div>}>
        <div className="overflow-hidden rounded-2xl border border-line bg-black shadow">
          <video key={dev} ref={vid} src={dev === "pc" ? "/videos/tour-painel-scala-ai.mp4?v=3" : "/videos/celular-tablet-scala-ai.mp4?v=3"} poster={dev === "pc" ? "/videos/tour-poster.jpg?v=3" : "/videos/celular-tablet-poster.jpg?v=3"} controls playsInline preload="none" className="aspect-video w-full" />
        </div>
        <p className="mt-2 text-xs text-muted">Clique em uma função abaixo em <b>Ver no vídeo</b> para pular direto para ela.</p>
      </Card>

      <Card title="🧩 Funções do painel: passo a passo" actions={<Badge tone="accent">{FEATURES.length} tutoriais</Badge>}>
        <div className="space-y-2">
          {FEATURES.map((f) => {
            const isOpen = open === f.id; const t = (CH as Record<string, number>)[f.id];
            return (
              <div key={f.id} id={`f-${f.id}`} className="overflow-hidden rounded-xl border border-line">
                <button onClick={() => setOpen(isOpen ? "" : f.id)} className="flex w-full items-center gap-3 p-3 text-left">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-xl">{f.emoji}</span>
                  <span className="min-w-0 flex-1"><b className="flex flex-wrap items-center gap-2 text-sm">{f.title}{f.isNew && <Badge tone="ok">NOVO</Badge>}</b><span className="block text-xs text-muted">{f.what}</span></span>
                  {isOpen ? <ChevronUp className="h-4 w-4 text-muted" /> : <ChevronDown className="h-4 w-4 text-muted" />}
                </button>
                {isOpen && (
                  <div className="border-t border-line px-4 pb-4 pt-3">
                    <ol className="space-y-2">
                      {f.steps.map((s, i) => (
                        <li key={i} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-black text-white">{i + 1}</span><p className="text-sm leading-6 text-muted"><Rich t={s} /></p></li>
                      ))}
                    </ol>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {f.nov !== undefined && <button onClick={() => seekNov(f.nov!)} className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-1.5 text-xs font-bold text-white"><PlayCircle className="h-4 w-4" /> Ver no vídeo de novidades ({mmss(f.nov)})</button>}
                      {t !== undefined && <button onClick={() => seek(t)} className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-1.5 text-xs font-bold text-white"><PlayCircle className="h-4 w-4" /> Ver no vídeo ({mmss(t)})</button>}
                      <Link href={f.href} className="inline-flex items-center rounded-xl border-2 border-accent px-3 py-1.5 text-xs font-bold text-accent hover:bg-accent hover:text-white">Abrir a tela</Link>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="🤖 Comandar o painel pelo Claude (conector MCP)" actions={<Badge tone="ok">NOVO</Badge>}>
        <div className="overflow-hidden rounded-2xl border border-line bg-black shadow">
          <video src="/videos/tutoriais/claude.mp4" poster="/videos/tutoriais/claude.jpg" controls playsInline preload="none" className="aspect-video w-full" />
        </div>
        <ol className="mt-4 space-y-2">
          {["No painel, abra **Integrações** e, no cartão **Claude (conector MCP)**, clique em **Gerar link do conector** e em **Copiar**. O link só aparece uma vez e dá acesso ao seu painel: não compartilhe.",
            "No Claude (site claude.ai ou aplicativo), abra **Configurações → Conectores** e clique em **Adicionar conector personalizado**.",
            "Em **Nome**, escreva **Scala AI**. Em **URL do servidor MCP remoto**, cole o link e clique em **Adicionar**. Vai aparecer **Conectado** e a lista de ferramentas.",
            "Abra uma conversa nova no Claude, confira se o **Scala AI** está ligado no botão de ferramentas e escreva o pedido.",
            "Na primeira vez, o Claude pede permissão para usar a ferramenta: clique em **Permitir**. Ele executa e responde com o resultado.",
            "Volte ao painel e veja o que foi feito: a campanha (pausada) em **Tráfego Pago**, o estoque na **Vitrine**, o prompt em **Treinamento da IA**, e tudo registrado no histórico.",
          ].map((s, i) => <li key={i} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-black text-white">{i + 1}</span><p className="text-sm leading-6 text-muted"><Rich t={s} /></p></li>)}
        </ol>
        <div className="mt-4 rounded-xl border border-accent/30 bg-accent/5 p-3">
          <b className="text-sm">Exemplos de comandos para copiar no Claude</b>
          <ul className="mt-2 space-y-1.5">
            {CLAUDE_COMMANDS.map((c) => <li key={c} className="flex items-start gap-2 text-sm"><span className="text-accent">›</span><button onClick={() => navigator.clipboard.writeText(c)} title="Copiar" className="text-left hover:underline">“{c}”</button></li>)}
          </ul>
          <p className="mt-2 text-[11px] text-muted">Toda campanha nasce pausada e o Claude confirma com você antes de gastar dinheiro ou enviar mensagens. Se o link vazar, gere outro em Integrações: o antigo para de funcionar.</p>
        </div>
      </Card>
    </div>
  );
}
