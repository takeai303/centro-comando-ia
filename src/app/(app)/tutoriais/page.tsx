"use client";
// Central de tutoriais: passo a passo (clique por clique) para o cliente criar e organizar as próprias chaves
// sem precisar do suporte. Mostra o que já está configurado e leva direto ao campo certo das Configurações.
import { useEffect, useState } from "react";
import { CheckCircle2, Circle, ExternalLink, KeyRound, ChevronDown, ChevronUp, ShieldCheck, Lightbulb } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { startPanelTour } from "@/components/PanelTour";
import { FeatureTutorials } from "@/components/FeatureTutorials";
import { Badge, Card, useApi } from "@/components/ui";
import { cn } from "@/lib/format";

type Status = { openai: boolean; gemini: boolean; comtele: boolean; brevo: boolean; google: boolean; asaas: boolean; maps: boolean; espiao: boolean; voz: boolean };
type Step = string;
type Tut = {
  id: keyof Status; emoji: string; title: string; what: string; signup?: { label: string; url: string }; open?: { label: string; url: string };
  steps: Step[]; paste: { label: string; href: string }; tip?: string; cost?: string; extraVideo?: { src: string; poster: string; title: string };
};

// **texto** vira negrito (nome exato do botão ou menu)
function Rich({ t }: { t: string }) {
  return <>{t.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") ? <b key={i} className="text-fg">{p.slice(2, -2)}</b> : <span key={i}>{p}</span>))}</>;
}

const TUTS: Tut[] = [
  {
    id: "openai", emoji: "🤖", title: "Chave da OpenAI (ChatGPT)", what: "É o “cérebro” que responde seus clientes no WhatsApp, cria textos e imagens.",
    cost: "Paga por uso: comece com US$ 5 de crédito.",
    open: { label: "Abrir a página de chaves da OpenAI", url: "https://platform.openai.com/api-keys" },
    steps: [
      "Acesse **platform.openai.com** e clique em **Sign up** (criar conta) ou **Log in**, se já tiver. Pode entrar com a sua conta Google.",
      "No canto superior direito, clique no **ícone de engrenagem (Settings)** e depois em **Billing** no menu da esquerda.",
      "Clique em **Add payment details**, cadastre o cartão e depois em **Add to credit balance**. Coloque **US$ 5** (já dá para muitas conversas).",
      "Agora abra **platform.openai.com/api-keys** (ou menu **API keys**) e clique em **+ Create new secret key**.",
      "Em **Name**, escreva **Scala AI**. Deixe **Project: Default project** e **Permissions: All**. Clique em **Create secret key**.",
      "A chave começa com **sk-**. Clique em **Copy**. Atenção: ela só aparece uma vez. Se perder, é só criar outra.",
      "Volte aqui no painel: clique no botão **Colar no painel** abaixo, cole no campo **OpenAI API Key** e clique em **Salvar**.",
      "Para a IA **gerar imagens** (banners, criativos, fotos dos sites): na OpenAI clique na **engrenagem** → **Configurações da organização** → **Geral**. Em **Verifications**, clique em **Start** na linha **Individual** e envie a foto do RG ou da CNH e uma selfie. Quando aparecer **Verified**, as imagens passam a funcionar (pode levar alguns minutos).",
    ],
    paste: { label: "Colar no painel (Configurações → IA)", href: "/configuracoes#ai" },
    tip: "Coloque um limite de gasto em Settings → Limits para nunca ter surpresa na fatura.",
  },
  {
    id: "gemini", emoji: "✨", title: "Chave do Google Gemini", what: "IA do Google usada como reserva e para tarefas como análise e imagens.",
    cost: "Tem uso gratuito para começar.",
    open: { label: "Abrir o Google AI Studio", url: "https://aistudio.google.com/apikey" },
    steps: [
      "Acesse **aistudio.google.com/apikey** e entre com a sua **conta Google** (a mesma do Gmail).",
      "Se aparecer uma tela de boas-vindas ou termos, marque a caixinha de aceite e clique em **Continuar**.",
      "Clique no botão azul **Criar chave de API** (Create API key).",
      "Escolha um projeto do Google Cloud ou clique em **Criar projeto** e depois em **Criar chave**.",
      "A chave começa com **AIza**. Clique no ícone de **copiar** ao lado dela.",
      "Volte aqui no painel: clique em **Colar no painel** abaixo, cole no campo **Google Gemini API Key** e clique em **Salvar**.",
    ],
    paste: { label: "Colar no painel (Configurações → IA)", href: "/configuracoes#ai" },
  },
  {
    id: "google", emoji: "📅", title: "Conectar o Google Agenda", what: "A IA marca reuniões e consultas direto na sua agenda, com link do Google Meet. Não precisa de chave: é só conectar.",
    cost: "Grátis.",
    steps: [
      "Clique no botão **Conectar agora** abaixo (abre Configurações → Google Calendar).",
      "Clique no botão verde **Conectar Google Calendar**.",
      "Escolha a **conta Google** da agenda que você usa no dia a dia.",
      "Se aparecer **“O Google não verificou este app”**, clique em **Avançado** e depois em **Acessar (não seguro)**. É o aviso padrão do Google para apps novos.",
      "Na tela de permissões, deixe **marcadas** as caixinhas da **agenda** e clique em **Continuar**.",
      "Pronto: você volta para o painel com a mensagem de conectado. Clique em **Testar Google Calendar** para conferir.",
    ],
    paste: { label: "Conectar agora", href: "/configuracoes#calendar" },
    tip: "Defina os horários de atendimento em Treinamento da IA (Abre e Fecha) para a IA só marcar nos horários livres.",
  },
  {
    id: "comtele", emoji: "📱", title: "SMS pela Comtele", what: "Disparo de SMS para números brasileiros (lembretes, promoções e cobranças).",
    cost: "Pacotes pré-pagos de SMS.",
    signup: { label: "Criar conta na Comtele", url: "https://comtele.com.br/precos-comtele/#canais" },
    steps: [
      "Clique em **Criar conta na Comtele** abaixo e escolha o pacote de **SMS** que combina com você. Faça o cadastro e a compra dos créditos.",
      "Entre no painel da Comtele com o seu e-mail e senha.",
      "No menu, clique em **Integrações** (ou **API**).",
      "Copie a **Auth-Key** (chave de autenticação) que aparece na tela.",
      "Volte aqui no painel: clique em **Colar no painel** abaixo, cole em **Comtele Auth-Key**, coloque o seu celular em **Número de Teste** (só DDD + número) e clique em **Salvar**.",
      "Faça um teste: vá em **Disparo SMS** e envie uma mensagem para o seu número.",
    ],
    paste: { label: "Colar no painel (Configurações → SMS)", href: "/configuracoes#comtele" },
  },
  {
    id: "brevo", emoji: "✉️", title: "E-mail marketing pela Brevo", what: "Envio de e-mails em massa com métricas de abertura, cliques e conversão.",
    cost: "Plano grátis com 300 e-mails por dia.",
    signup: { label: "Criar conta grátis na Brevo", url: "https://www.brevo.com/pt/" },
    steps: [
      "Clique em **Criar conta grátis na Brevo** abaixo e depois em **Cadastre-se grátis**. Confirme o e-mail que a Brevo te enviar e preencha os dados da empresa.",
      "Cadastre o remetente: clique na **engrenagem** (canto superior direito) → **Remetentes, domínios e IPs** → aba **Remetentes** → **Adicionar remetente**. Coloque o nome e o e-mail que vai enviar e confirme pelo código que chega no e-mail.",
      "Agora a chave: clique no **seu nome** (canto superior direito) → **SMTP e API** → aba **Chaves de API** → **Gerar uma nova chave de API**.",
      "Dê o nome **Scala AI** e clique em **Gerar**. A chave começa com **xkeysib-**. Clique em **Copiar** (ela só aparece uma vez).",
      "Volte aqui no painel: clique em **Colar no painel** abaixo, cole em **API Key da Brevo**, preencha **Nome do Remetente** e **E-mail do Remetente** (o mesmo que você confirmou) e clique em **Salvar**.",
    ],
    paste: { label: "Colar no painel (Configurações → E-mail Marketing)", href: "/configuracoes#brevo" },
    tip: "IMPORTANTE: não use remetente @gmail, @outlook ou @hotmail — o Gmail e o Outlook recusam ou mandam para o spam. Use um domínio próprio (ex.: contato@suaempresa.com.br, cerca de R$ 40/ano no registro.br) e autentique na Brevo em Remetentes, domínio, IPs → Domínios. E deixe o bloqueio de IPs desativado em Segurança.",
  },
  {
    id: "maps", emoji: "🗺️", title: "Captura do Google Maps (extensão grátis)", what: "Pega empresas do Google Maps (nome, telefone, nota, endereço e se tem site) direto para a Prospecção, sem chave do Google e sem custo.",
    cost: "Grátis. Funciona no computador, no Chrome ou no Edge.",
    steps: [
      "No painel, vá em **Marketing & Prospecção → Prospecção Google** (ou clique em **Abrir a captura** abaixo) e clique em **Baixar extensão**. Vai baixar o arquivo **scala-captura-maps.zip**.",
      "Na pasta Downloads, clique com o botão direito no arquivo e escolha **Extrair tudo** (no Mac, é só dar dois cliques). Vai aparecer a pasta **scala-captura-maps**. Não apague essa pasta depois.",
      "No Chrome, digite na barra de endereço **chrome://extensions** e aperte Enter. (No Edge: **edge://extensions**.)",
      "No canto superior direito, ligue a chave **Modo do desenvolvedor**.",
      "Clique em **Carregar sem compactação** e escolha a pasta **scala-captura-maps**. A extensão **Scala AI – Captura do Google Maps** aparece na lista.",
      "Abra **google.com/maps** e pesquise o que quer prospectar, por exemplo **farmácia em Aracaju**. Espere a lista de empresas aparecer do lado esquerdo.",
      "No quadro verde **Scala AI · Captura do Maps** (canto inferior direito), escolha quantas empresas quer, deixe marcado **Criar prévia de site para quem NÃO tem site** e clique em **Capturar**.",
      "A extensão rola a lista sozinha e depois abre cada empresa para pegar **telefone, endereço e fotos** (versão 1.4). Não mexa no Maps enquanto o quadro mostrar o andamento. Se você já tinha a extensão, baixe de novo e troque a pasta para pegar a versão nova.",
      "No final ela mostra quantas empresas foram para o painel. Volte em **Prospecção**: os contatos estão lá (origem **maps**) prontos para o disparo, com a prévia do site em **{link_site}**.",
    ],
    paste: { label: "Abrir a captura (Prospecção Google)", href: "/prospeccao?captar=google" },
    extraVideo: { src: "/videos/tutoriais/maps-real.mp4", poster: "/videos/tutoriais/maps-real.jpg", title: "Na prática: captura real no Google Maps (vídeo acelerado, clique por clique)" },
    tip: "Capture com calma, em lotes de até 100 empresas. Muitas buscas seguidas podem fazer o Google pedir uma verificação; é só esperar alguns minutos.",
  },
  {
    id: "espiao", emoji: "🛰️", title: "Apify (Central de Inteligência)", what: "Pesquisa preços e produtos na Shopee, Mercado Livre e Amazon, anúncios da Meta e do Google dos concorrentes e o que os clientes comentam no Instagram.",
    cost: "A Apify dá US$ 5 grátis por mês; depois, paga só o que usar. Disponível no plano Grande Empresa & Agência.",
    signup: { label: "Criar conta grátis na Apify", url: "https://console.apify.com/sign-up" },
    open: { label: "Abrir a página da chave", url: "https://console.apify.com/settings/integrations" },
    steps: [
      "Crie a conta grátis na **Apify** (pode entrar com o Google).",
      "No menu da esquerda, clique em **Settings** e depois em **API & Integrations**.",
      "Em **Personal API tokens**, clique em **copiar** ao lado do token (começa com **apify_api_**).",
      "No painel, abra **Escritório → Central de Inteligência**, cole a chave no campo **Conecte a sua Apify** e clique em **Salvar chave**.",
    ],
    paste: { label: "Abrir a Central de Inteligência", href: "/inteligencia" },
    tip: "Cada pesquisa traz no máximo 20 resultados para não gastar o seu saldo. Reabrir uma pesquisa salva não gasta nada.",
  },
  {
    id: "voz", emoji: "🎙️", title: "Voz da IA pela ElevenLabs", what: "Deixa a IA mandar áudios com voz natural no WhatsApp e narrar os Reels da Bia.",
    cost: "Tem plano grátis para testar; os pagos começam em US$ 5 por mês.",
    signup: { label: "Criar conta na ElevenLabs", url: "https://elevenlabs.io/sign-up" },
    open: { label: "Abrir a página de chaves", url: "https://elevenlabs.io/app/settings/api-keys" },
    steps: [
      "Crie a conta na **ElevenLabs** e entre.",
      "Clique em **Developers** e depois em **API Keys** → **Create API Key**.",
      "Se aparecer permissões, libere **Text to Speech**, **Voices** (leitura) e **User** (leitura). Clique em **Create** e copie a chave (começa com **sk_**).",
      "No painel, vá em **Configurações → Voz**, cole a chave, escolha a voz e clique em **Salvar**.",
    ],
    paste: { label: "Colar no painel (Configurações → Voz)", href: "/configuracoes#voice" },
  },
  {
    id: "asaas", emoji: "💳", title: "Receber pagamentos pelo Asaas", what: "Pix Automático, cartão, cobranças, links de pagamento e nota fiscal automática para os seus clientes.",
    cost: "Sem mensalidade: taxa só quando você recebe.",
    signup: { label: "Criar conta no Asaas", url: "https://www.asaas.com/r/DSE5XQB7" },
    steps: [
      "Clique em **Criar conta no Asaas** abaixo e faça o cadastro com os dados da sua empresa (ou CPF). Envie os documentos que o Asaas pedir para liberar a conta.",
      "Com a conta aprovada, clique no **ícone de perfil** (canto superior direito) → **Integrações** → **Chaves de API** → **Gerar chave de API**.",
      "Copie a chave (começa com **$aact_**). Ela só aparece uma vez.",
      "Volte aqui no painel: clique em **Colar no painel** abaixo, cole em **Asaas API Key**, escolha **Ambiente: Produção** e clique em **Salvar**.",
      "Para emitir nota fiscal: no Asaas, configure em **Notas Fiscais**. Depois, aqui no painel, ligue em **Financeiro → Notas fiscais → Nota fiscal automática**.",
    ],
    paste: { label: "Colar no painel (Configurações → Asaas)", href: "/configuracoes#asaas" },
  },
];

export default function Tutoriais() {
  const st = useApi<Status>("/api/tutorials/status");
  const [open, setOpen] = useState<string>("");
  useEffect(() => {
    const h = window.location.hash;
    if (h.startsWith("#t-")) { setOpen(h.slice(3)); setTimeout(() => document.getElementById(h.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }), 300); }
  }, []);
  const s = st.data;
  const done = s ? TUTS.filter((t) => s[t.id]).length : 0;
  return (
    <div>
      <PageHeader title="Tutoriais & Minhas Chaves" subtitle="Tour em vídeo de todas as funções, passo a passo de cada uma e das chaves, clique por clique."
        actions={<button onClick={startPanelTour} className="rounded-xl bg-green-500 px-4 py-2 text-sm font-bold text-white shadow hover:bg-green-600">🧭 Fazer o tour do painel</button>} />
      <Card className="mb-5" title="🔑 Conexões que você precisa colocar" icon={<KeyRound className="h-4 w-4" />} actions={s ? <Badge tone={done === TUTS.length ? "ok" : "accent"}>{done} de {TUTS.length} prontas</Badge> : null}>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {TUTS.map((t) => (
            <button key={t.id} onClick={() => { setOpen(t.id); setTimeout(() => document.getElementById(`t-${t.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }}
              className="flex items-center gap-3 rounded-xl border border-line bg-panel px-3 py-2.5 text-left text-sm transition hover:border-accent">
              {s?.[t.id] ? <CheckCircle2 className="h-5 w-5 shrink-0 text-ok" /> : <Circle className="h-5 w-5 shrink-0 text-muted" />}
              <span className="flex-1"><b>{t.emoji} {t.title}</b><span className="block text-xs text-muted">{s?.[t.id] ? "Configurada" : "Falta configurar: ver o vídeo"}</span></span>
            </button>
          ))}
        </div>
        <p className="mt-3 flex items-start gap-2 text-xs text-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok" />Suas chaves ficam guardadas com criptografia e nunca aparecem inteiras na tela. Nunca envie suas chaves por WhatsApp ou e-mail para ninguém.</p>
      </Card>

      <FeatureTutorials />


      <div className="space-y-4">
        {TUTS.map((t) => {
          const isOpen = open === t.id;
          return (
            <div key={t.id} id={`t-${t.id}`} className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-panel shadow-sm">
              <button onClick={() => setOpen(isOpen ? "" : t.id)} className="flex w-full items-center gap-4 p-5 text-left">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-2xl">{t.emoji}</span>
                <span className="flex-1">
                  <b className="flex flex-wrap items-center gap-2 text-base">{t.title} {s && (s[t.id] ? <Badge tone="ok">✓ configurada</Badge> : <Badge tone="warn">falta configurar</Badge>)}</b>
                  <span className="mt-0.5 block text-sm text-muted">{t.what}</span>
                </span>
                {isOpen ? <ChevronUp className="h-5 w-5 text-muted" /> : <ChevronDown className="h-5 w-5 text-muted" />}
              </button>
              {isOpen && (
                <div className="border-t border-line px-5 pb-6 pt-4">
                  <div className="mb-5 overflow-hidden rounded-2xl border border-line bg-black shadow">
                    <video src={`/videos/tutoriais/${t.id}.mp4`} poster={`/videos/tutoriais/${t.id}.jpg`} controls playsInline preload="none" className="aspect-video w-full" />
                  </div>
                  {t.extraVideo && (
                    <div className="mb-5">
                      <p className="mb-2 text-sm font-bold">▶ {t.extraVideo.title}</p>
                      <div className="overflow-hidden rounded-2xl border border-line bg-black shadow">
                        <video src={t.extraVideo.src} poster={t.extraVideo.poster} controls playsInline preload="none" className="aspect-video w-full" />
                      </div>
                    </div>
                  )}
                  {t.cost && <p className="mb-4 text-sm"><b>Custo:</b> <span className="text-muted">{t.cost}</span></p>}
                  <div className="mb-5 flex flex-wrap gap-2">
                    {t.signup && <a href={t.signup.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white shadow hover:opacity-90"><ExternalLink className="h-4 w-4" />{t.signup.label}</a>}
                    {t.open && <a href={t.open.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white shadow hover:opacity-90"><ExternalLink className="h-4 w-4" />{t.open.label}</a>}
                  </div>
                  <ol className="space-y-3">
                    {t.steps.map((step, i) => (
                      <li key={i} className="flex gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-black text-white">{i + 1}</span>
                        <p className="pt-0.5 text-sm leading-6 text-muted"><Rich t={step} /></p>
                      </li>
                    ))}
                  </ol>
                  {t.tip && <p className="mt-4 flex items-start gap-2 rounded-xl bg-[#f5b301]/10 p-3 text-sm"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#b07d00]" /><span><b>Dica:</b> {t.tip}</span></p>}
                  <a href={t.paste.href} className={cn("mt-5 inline-flex items-center gap-2 rounded-xl border-2 border-accent px-4 py-2 text-sm font-bold text-accent hover:bg-accent hover:text-white")}><KeyRound className="h-4 w-4" />{t.paste.label}</a>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
