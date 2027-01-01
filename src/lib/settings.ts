import { prisma } from "./db";
import { decrypt, encrypt, mask } from "./crypto";
import { currentOrgId, withOrg, type ModuleId } from "./context";

export type SettingDef = {
  key: string;
  label: string;
  group: string;
  type?: "text" | "password" | "select" | "textarea" | "switch" | "number";
  options?: { value: string; label: string }[];
  default?: string;
  help?: string;
  placeholder?: string;
  hidden?: boolean; // salvo por organização, mas não aparece como campo (ex.: tokens OAuth)
  advanced?: boolean; // só o Super Admin vê (o cliente fica só com o essencial: chaves Gemini e GPT)
};

export type GroupDef = {
  id: string;
  title: string;
  description: string;
  module?: ModuleId | ModuleId[];
  superAdminOnly?: boolean; // só o Super Admin vê e edita (ex.: Evolution API)
  page?: "treinamento" | "interno" | "especialistas" | "bia" | "inteligencia"; // grupos que não aparecem na tela de Configurações
};

export const GROUPS: GroupDef[] = [
  { id: "evolution", title: "WhatsApp – Evolution API (global)", description: "Servidor Evolution API usado por TODAS as clínicas. Os clientes nunca veem estes dados: eles só clicam em 'Gerar QR Code'.", superAdminOnly: true },
  { id: "business", title: "Seu negócio", description: "Nome e contexto usados pela IA em respostas, e-mails e no Secretário." },
  { id: "ai", title: "Configurações de IA (OpenAI + Gemini)", description: "Use suas próprias chaves ou, se liberado pelo administrador, as chaves globais da plataforma." },
  { id: "asaas", title: "Asaas (Financeiro + Assinaturas de Sites R$ 79,90/mês)", description: "Chave da API v3 ($aact_...), ambiente Produção (https://api.asaas.com/v3) ou Sandbox, e mensalidade padrão dos sites. O webhook atualiza cobranças e ativa os sites automaticamente.", module: "financeiro" },
  { id: "instagram", title: "Instagram Direct", description: "Conecte o Direct para a IA responder pacientes, agendar e vender automaticamente.", module: "instagram" },
  { id: "email", title: "E-mail (Gmail + Outlook)", description: "Gmail via IMAP/SMTP com senha de app. Outlook via conta Microsoft.", module: "emails" },
  { id: "calendar", title: "Google Calendar", description: "Conecte sua agenda do Google com um clique.", module: "agenda" },
  { id: "voice", title: "ElevenLabs (Voz & Áudio IA)", description: "Transforme respostas da IA em áudio com a sua voz/locutor preferido.", module: "voz" },
  { id: "instagram_app", title: "App do Instagram (login rápido – global)", description: "App da Meta usado pelo botão 'Conectar Instagram' de TODOS os clientes (Instagram API com login do Instagram). Os clientes só clicam em conectar.", superAdminOnly: true },
  { id: "facebook", title: "Facebook Messenger", description: "Conecte a Página do Facebook: as conversas do Messenger aparecem no painel e a IA responde. Pegue o ID da Página e um Token de acesso da Página no Meta Business (Configurações da Página → Acesso avançado / Graph API Explorer).", module: "instagram" },
  { id: "manychat", title: "Instagram / ManyChat", description: "Atendimento do Direct do Instagram pela IA usando o ManyChat (bloco External Request). A IA usa as mesmas funções: CRM, agendamento com Google Meet e links de pagamento (Asaas) e vitrine de produtos.", module: "instagram" },
  { id: "places", title: "Google Meu Negócio Oficial (Google Places API)", description: "Busca empresas no Google Maps/Meu Negócio por nicho e cidade e identifica as que não têm site. Crie a chave em console.cloud.google.com → APIs → Places API (New).", module: ["radar", "sites"] },
  { id: "waoficial", title: "WhatsApp API Oficial (Meta)", description: "Disparos pela API oficial da Meta (WhatsApp Cloud API) com modelos aprovados. Os dados ficam em Meta for Developers → seu app → WhatsApp → Configuração da API.", module: ["prospeccao", "disparo"] },
  { id: "comtele", title: "Disparo de SMS Brasil (Comtele)", description: "SMS para números brasileiros pela Comtele. A Auth-Key fica em comtele.com.br → Integrações/API.", module: "sms" },
  { id: "afiliados", title: "Afiliados (Radar)", description: "Seus IDs de afiliado para os Produtos Campeões.", page: "inteligencia", module: "especialistas" },
  { id: "bia", title: "Bia · Social Media", description: "Reels e Stories todo dia para o seu Instagram, do jeito que você pedir.", page: "bia", module: "especialistas" },
  { id: "autopilot", title: "Piloto automático dos especialistas", description: "Os especialistas trabalham sozinhos e mandam para você APROVAR no WhatsApp antes de publicar. Social Media: 1 post por dia para o Instagram. Copywriter: copys da semana (toda segunda). Gestor de tráfego: relatório diário das campanhas (não mexe em nada). Estrategista: resumo do dia com 3 ações.", page: "especialistas", module: "especialistas" },
  { id: "kiwify", title: "Kiwify (reembolso automático do painel)", description: "Liga o botão \"Solicitar estorno\" do painel dos clientes à Kiwify: o reembolso é pedido na hora pela API. Na Kiwify: Apps → API → Criar API Key (marque a permissão de reembolso); copie o Client ID, o Client Secret e o Account ID.", superAdminOnly: true },
  { id: "snovio", title: "LinkedIn automático (Snov.io)", description: "Manda as pessoas do LinkedIn (cadência) para uma lista do Snov.io; a campanha de lá envia convite e mensagens sozinha. Chaves em app.snov.io/account/api.", module: "marketing" },
  { id: "brevo", title: "E-mail Marketing (Brevo)", description: "Envio de e-mails em massa pela Brevo. Crie a chave em Brevo → SMTP & API → API Keys (xkeysib-...).", module: "marketing" },
  { id: "agent", title: "Prompt e modelo", description: "Instruções do atendimento automático.", page: "treinamento" },
  { id: "resp", title: "Configurações de Resposta", description: "Como a IA responde no WhatsApp.", page: "treinamento" },
  { id: "timing", title: "Tempo e Mensagens", description: "Delay humanizado, reativação da IA e mensagens padrão.", page: "treinamento" },
  { id: "handoff", title: "Alerta de atendimento humano", description: "A IA só transfere quando o cliente pedir ou quando suas regras mandarem.", page: "treinamento" },
  { id: "filters", title: "Filtros de Número", description: "Escolha quais números a IA atende ou ignora.", page: "treinamento" },
  { id: "followup", title: "Mensagens de Follow-Up", description: "Recuperação de vendas e agendamentos para quem parou de responder (somente WhatsApp).", page: "treinamento" },
  { id: "audio", title: "Áudio com IA", description: "Respostas em áudio com voz nativa GPT ou ElevenLabs.", page: "treinamento" },
  { id: "media", title: "Mídia com IA", description: "Cardápios, fotos, PDFs, vídeos e links de pagamento que a IA envia quando fizer sentido.", page: "treinamento" },
  { id: "groupsChat", title: "Grupos", description: "Responder quando a IA for mencionada em grupos.", page: "treinamento" },
  { id: "internal", title: "Interno", description: "", page: "interno" },
];

const AI_PROVIDERS = [
  { value: "openai", label: "OpenAI" },
  { value: "gemini", label: "Google Gemini" },
];

export const SETTINGS: SettingDef[] = [
  { key: "BUSINESS_NAME", label: "Nome da empresa", group: "business", placeholder: "Minha Empresa" },
  { key: "BUSINESS_DESCRIPTION", label: "O que você vende / público / tom de voz", group: "business", type: "textarea", placeholder: "Ex.: Consultoria de marketing para clínicas. Tom profissional e próximo." },

  { key: "EVOLUTION_API_URL", label: "URL do servidor Evolution API", group: "evolution", placeholder: "https://evolution.seudominio.com" },
  { key: "EVOLUTION_API_KEY", label: "Global API Key (AUTHENTICATION_API_KEY)", group: "evolution", type: "password" },
  { key: "WA_ADDON_PRICE", label: "Valor Mensal por Conexão WhatsApp Adicional (R$)", group: "evolution", type: "number", default: "49.90", help: "Preço do upsell “+1 Conexão WhatsApp” cobrado pelo Asaas da Matriz (assinatura mensal)." },
  { key: "EVOLUTION_DELAY_SECONDS", label: "Tempo de Delay (em segundos)", group: "evolution", type: "number", default: "5", help: "Espera humanizada (\"digitando...\") antes de cada mensagem e áudio enviados. Vale para todas as clínicas que não definirem um valor próprio." },

  { key: "OPENAI_API_KEY", label: "OpenAI API Key", group: "ai", type: "password", placeholder: "sk-..." },
  { key: "GEMINI_API_KEY", label: "Google Gemini API Key", group: "ai", type: "password", placeholder: "AIza..." },
  { key: "GAMMA_API_KEY", label: "Gamma API Key – e-books e apresentações diagramados pelo Gamma", group: "ai", type: "password", placeholder: "sk-gamma-...", help: "gamma.app > Configurações > Chaves API (precisa do plano Pro ou maior no Gamma). Com a chave, a Missão do Time faz o e-book pelo Gamma e entrega em PDF." },
  { key: "GAMMA_THEME_ID", label: "Gamma – tema (ID, opcional)", group: "ai", advanced: true },
  { key: "GAMMA_IMAGES", label: "Gamma – imagens do e-book (aiGenerated, pexels, noImages…)", group: "ai", default: "aiGenerated", advanced: true },
  { key: "ANTHROPIC_API_KEY", label: "Claude (Anthropic) API Key – programação de sites, apps e páginas do Pedro", group: "ai", type: "password", placeholder: "sk-ant-..." },
  { key: "ANTHROPIC_MODEL", label: "Modelo do Claude para programação", group: "ai", default: "claude-opus-5-5", advanced: true },
  { key: "AI_TEXT_PROVIDER", label: "IA para textos, estratégias e análises", group: "ai", type: "select", options: AI_PROVIDERS, default: "openai" , advanced: true },
  { key: "AI_IMAGE_PROVIDER", label: "IA para imagens", group: "ai", type: "select", options: AI_PROVIDERS, default: "openai" , advanced: true },
  { key: "OPENAI_TEXT_MODEL", label: "Modelo de texto OpenAI", group: "ai", default: "gpt-4o" , advanced: true },
  { key: "SPECIALIST_MODEL", label: "Modelo do Time de Especialistas (vazio = o mais avançado da sua conta)", group: "ai", default: "", advanced: true },
  { key: "OPENAI_IMAGE_MODEL", label: "Modelo de imagem OpenAI", group: "ai", default: "gpt-image-1" , advanced: true },
  { key: "WHATSAPP_MODEL", label: "Modelo do atendimento no WhatsApp (econômico)", group: "ai", default: "gpt-4o-mini", advanced: true },
  { key: "OPENAI_IMAGE_ECONOMY", label: "Imagens no modo econômico (1 = sim, 0 = usar o modelo mais caro)", group: "ai", default: "1", advanced: true },
  { key: "GEMINI_TEXT_MODEL", label: "Modelo de texto Gemini", group: "ai", default: "gemini-2.5-flash", help: "Ex.: gemini-2.5-pro, gemini-2.5-flash, gemini-2.0-flash" , advanced: true },
  { key: "GEMINI_IMAGE_MODEL", label: "Modelo de imagem Gemini (Imagen)", group: "ai", default: "imagen-4.0-generate-001" , advanced: true },

  { key: "ASAAS_API_KEY", label: "Asaas API Key", group: "asaas", type: "password", placeholder: "$aact_..." },
  { key: "ASAAS_ENV", label: "Ambiente", group: "asaas", type: "select", default: "sandbox", options: [ { value: "sandbox", label: "Sandbox (testes)" }, { value: "production", label: "Produção" } ] },
  { key: "SITE_MONTHLY_PRICE", label: "Mensalidade padrão dos Sites (R$)", group: "asaas", type: "number", default: "79.90", help: "Valor da assinatura 'Site Profissional + Hospedagem' cobrada dos Clientes de Sites." },
  { key: "ASAAS_WEBHOOK_TOKEN", label: "Token do webhook (authToken)", group: "asaas", type: "password", help: "Invente um token e cole o mesmo valor no campo 'Token de autenticação' do webhook no Asaas." },
  { key: "NF_AUTO", label: "Emitir nota fiscal automática", group: "asaas", type: "switch", default: "off", help: "A cada pagamento confirmado no Asaas, a NFS-e é emitida sozinha para o cliente. Escolha o serviço em Financeiro → Notas fiscais." },
  { key: "NF_SERVICE_ID", label: "NF: ID do serviço municipal", group: "asaas", hidden: true },
  { key: "NF_SERVICE_CODE", label: "NF: código do serviço", group: "asaas", hidden: true },
  { key: "NF_SERVICE_NAME", label: "NF: nome do serviço", group: "asaas", hidden: true },
  { key: "NF_ISS", label: "NF: alíquota de ISS (%)", group: "asaas", hidden: true },

  { key: "META_ACCESS_TOKEN", label: "Token de acesso do Instagram", group: "instagram", type: "password", help: "Token da Página/Instagram com instagram_basic, instagram_manage_messages e pages_messaging (Meta for Developers).", hidden: true },
  { key: "INSTAGRAM_BUSINESS_ID", label: "Instagram Business ID", group: "instagram", hidden: true },
  { key: "META_APP_SECRET", label: "App Secret (valida o webhook)", group: "instagram", type: "password", hidden: true },
  { key: "META_WEBHOOK_VERIFY_TOKEN", label: "Verify Token do webhook", group: "instagram", type: "password", help: "Invente um texto e cole o mesmo valor no painel do app da Meta.", hidden: true },
  { key: "META_API_VERSION", label: "Versão da Graph API", group: "instagram", default: "v23.0", hidden: true },
  { key: "IG_DM_AI", label: "Quem a IA responde no Direct", group: "instagram", type: "select", default: "all", options: [ { value: "all", label: "Todo mundo que mandar mensagem" }, { value: "comment", label: "Só quem comentou nos meus posts (amigos ficam de fora)" }, { value: "off", label: "Ninguém (só respondo eu)" } ], help: "Com \"Só quem comentou\", as mensagens de amigos no Direct não aparecem no painel e a IA não responde." },
  { key: "IG_COMMENT_DM", label: "Comentou no post ou Reels? A IA chama no Direct e prospecta", group: "instagram", type: "select", default: "ai", options: [ { value: "ai", label: "A IA decide: responde de acordo com o post e só chama no Direct quem quer comprar (recomendado)" }, { value: "all", label: "Sim, todo mundo que comentar" }, { value: "keyword", label: "Só quem comentar uma palavra-chave" }, { value: "off", label: "Não" } ], help: "A IA manda 1 mensagem no Direct de quem comentou (regra da Meta). Se a pessoa responder, a IA segue o roteiro de prospecção até a venda." },
  { key: "IG_COMMENT_KEYWORDS", label: "Palavras-chave do comentário (separe por vírgula)", group: "instagram", placeholder: "Ex.: EU QUERO, quero, preço, info" },
  { key: "IG_COMMENT_DM_TEXT", label: "1ª mensagem no Direct (deixe vazio para a IA escrever)", group: "instagram", type: "textarea", placeholder: "Ex.: Oi {nome}! Vi seu comentário no nosso post 😊 Posso te mandar mais detalhes por aqui?" },
  { key: "IG_COMMENT_PUBLIC", label: "Responder o comentário em público", group: "instagram", type: "select", default: "on", options: [ { value: "on", label: "Sim" }, { value: "off", label: "Não" } ] },
  { key: "IG_COMMENT_PUBLIC_TEXT", label: "Resposta pública no comentário", group: "instagram", default: "Te chamei no Direct! 😉", placeholder: "Te chamei no Direct! 😉" },
  { key: "IG_COMMENTS_SUB", label: "Comentários assinados no webhook", group: "internal", hidden: true },

  { key: "EMAIL_DEFAULT_ACCOUNT", label: "Conta padrão para envios automáticos", group: "email", type: "select", default: "gmail", options: [ { value: "gmail", label: "Gmail" }, { value: "outlook", label: "Outlook" } ] },
  { key: "GMAIL_USER", label: "Gmail – endereço", group: "email", placeholder: "voce@gmail.com" },
  { key: "GMAIL_APP_PASSWORD", label: "Gmail – senha de app (16 letras)", group: "email", type: "password", help: "Conta Google > Segurança > Verificação em duas etapas > Senhas de app." },
  // Outlook: se MS_CLIENT_ID/MS_CLIENT_SECRET estiverem nas variáveis de ambiente, estes campos ficam ocultos
  { key: "MS_CLIENT_ID", label: "Outlook – Client ID (Azure App)", group: "email" },
  { key: "MS_CLIENT_SECRET", label: "Outlook – Client Secret", group: "email", type: "password" },
  { key: "MS_TENANT", label: "Outlook – Tenant", group: "email", default: "common" },
  { key: "MS_REFRESH_TOKEN", label: "Outlook – conexão", group: "email", type: "password", hidden: true },
  { key: "MS_ACCOUNT_EMAIL", label: "Outlook – conta conectada", group: "email", hidden: true },

  // Google: Client ID/Secret ficam nas variáveis de ambiente do servidor (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET)
  { key: "GOOGLE_REFRESH_TOKEN", label: "Google – conexão", group: "calendar", type: "password", hidden: true },
  // Tráfego Pago (Meta Ads): token da conexão e conta de anúncios escolhida (por organização)
  { key: "META_ADS_TOKEN", label: "Meta Ads – conexão", group: "meta_ads", type: "password", hidden: true },
  { key: "META_ADS_TOKEN_EXP", label: "Meta Ads – validade", group: "meta_ads", hidden: true },
  { key: "META_ADS_USER", label: "Meta Ads – usuário", group: "meta_ads", hidden: true },
  { key: "META_ADS_ACCOUNT_ID", label: "Meta Ads – conta", group: "meta_ads", hidden: true },
  { key: "META_ADS_ACCOUNT_NAME", label: "Meta Ads – nome da conta", group: "meta_ads", hidden: true },
  { key: "META_ADS_CURRENCY", label: "Meta Ads – moeda", group: "meta_ads", hidden: true },
  { key: "META_ADS_LAST_REPORT", label: "Meta Ads – último relatório da IA", group: "meta_ads", hidden: true },
  { key: "META_ADS_EXTRA", label: "Meta Ads – contas de clientes conectadas", group: "meta_ads", type: "password", hidden: true },
  { key: "META_ADS_DRAFTS", label: "Meta Ads – campanhas criadas pela IA", group: "meta_ads", hidden: true },
  { key: "PANEL_PENDING_PURCHASES", label: "Compras do painel aguardando cadastro", group: "meta_ads", hidden: true },
  { key: "CRM_CONNECTIONS", label: "CRMs externos conectados", group: "meta_ads", type: "password", hidden: true },
  { key: "SPY_SAVED", label: "Espião de Anúncios – anúncios salvos", group: "meta_ads", hidden: true },
  { key: "APIFY_TOKEN", label: "Apify – chave da API (Espião de Anúncios do Brasil)", group: "meta_ads", type: "password", hidden: true },
  { key: "INTEL_LIMIT", label: "Central de Inteligência – máximo de resultados por busca (clientes)", group: "meta_ads", hidden: true },
  { key: "APIFY_SPY_ACTOR", label: "Apify – leitor da Biblioteca de Anúncios", group: "meta_ads", hidden: true },
  { key: "META_PAGES_USER_TOKEN", label: "Facebook/Instagram – conexão", group: "meta_ads", type: "password", hidden: true },
  { key: "GOOGLE_ACCOUNT_EMAIL", label: "Google – conta conectada", group: "calendar", hidden: true },
  { key: "GOOGLE_ACCESS_TOKEN", label: "Google – access token", group: "internal", type: "password", hidden: true },
  { key: "GOOGLE_TOKEN_EXPIRES_AT", label: "Google – validade do token", group: "internal", hidden: true },
  { key: "GOOGLE_CALENDAR_ID", label: "Calendar ID", group: "calendar", default: "primary", hidden: true },

  { key: "ELEVENLABS_API_KEY", label: "ElevenLabs API Key", group: "voice", type: "password", placeholder: "sk_...", help: "elevenlabs.io > Developers > API Keys. Se a chave for restrita, libere Text to Speech, Voices (leitura) e User (leitura)." },
  { key: "ELEVENLABS_VOICE_ID", label: "Voz (Voice ID)", group: "voice", help: "Clique em 'Carregar vozes' para escolher da sua conta." },
  { key: "VSL_VOICE_ID", label: "Voz do narrador da VSL (Voice ID, opcional)", group: "voice", help: "Se vazio, usa a mesma voz acima. Use um Voice ID do ElevenLabs (ex.: a sua voz clonada)." },
  {
    key: "ELEVENLABS_MODEL", label: "Modelo", group: "voice", type: "select", default: "eleven_multilingual_v2",
    options: [
      { value: "eleven_multilingual_v2", label: "eleven_multilingual_v2 (melhor qualidade)" },
      { value: "eleven_turbo_v2_5", label: "eleven_turbo_v2_5 (rápido e barato)" },
      { value: "eleven_flash_v2_5", label: "eleven_flash_v2_5 (latência mínima)" },
      { value: "eleven_v3", label: "eleven_v3 (mais expressivo)" },
    ],
  },
];

// Treinamento & Comando da IA (atendimento automático no WhatsApp/Instagram)
SETTINGS.push(
  { key: "AGENT_ENABLED", label: "IA respondendo pacientes", group: "agent", type: "select", default: "on", options: [ { value: "on", label: "Ativada" }, { value: "off", label: "Desativada" } ] },
  { key: "AGENT_NAME", label: "Nome da assistente", group: "agent", default: "Carla" },
  { key: "AGENT_PROMPT", label: "Instruções do atendimento", group: "agent", type: "textarea" },
  { key: "AGENT_MODEL", label: "Modelo", group: "agent", type: "select", default: "openai", options: [ { value: "openai", label: "ChatGPT (OpenAI)" }, { value: "gemini", label: "Google Gemini" } ] },
  { key: "AGENT_AUDIO_REPLY", label: "(legado) áudio", group: "agent", default: "off", hidden: true },
  { key: "AGENT_SLOT_MINUTES", label: "Duração padrão da consulta (min)", group: "agent", default: "60" },
  { key: "AGENT_WORK_START", label: "Início do expediente (hora)", group: "agent", default: "8" },
  { key: "AGENT_WORK_END", label: "Fim do expediente (hora)", group: "agent", default: "18" },
  { key: "WA_INSTANCE", label: "Instância WhatsApp", group: "internal", hidden: true },
  { key: "LINKEDIN_TEMPLATES", label: "LinkedIn – mensagens da cadência", group: "internal", type: "textarea", hidden: true },
  { key: "WA_WEBHOOK_SECRET", label: "Segredo do webhook WhatsApp", group: "internal", type: "password", hidden: true },
  { key: "VOICE_ALERTS", label: "Alertas por voz", group: "internal", default: "off", hidden: true },
  { key: "WA_MAIN_AGENT_ID", label: "Agente da conexão principal", group: "internal", hidden: true },
  { key: "WA_MAIN_NAME", label: "Nome da conexão principal", group: "internal", hidden: true },
  { key: "SIGNUP_ENABLED", label: "Link universal de cadastro ativo", group: "internal", hidden: true },
  { key: "SIGNUP_GLOBAL_KEYS", label: "Cadastro pelo link usa as chaves globais", group: "internal", hidden: true },
  { key: "SIGNUP_AUTOBLOCK", label: "Bloqueio automático para novos cadastros", group: "internal", hidden: true },
  { key: "TRIAL_ENABLED", label: "Teste grátis de 7 dias (cartão) ligado", group: "internal", hidden: true },
  { key: "TRIAL_AI_DAILY", label: "Teste grátis: respostas da IA por dia", group: "internal", hidden: true },
  { key: "SIGNUP_REQUIRE_PAYMENT", label: "Cadastro só libera após pagamento no Asaas", group: "internal", hidden: true },
  { key: "PANEL_PRICE_MONTHLY", label: "Preço do painel – mensal", group: "internal", hidden: true },
  { key: "PANEL_PRICE_YEARLY", label: "Preço do painel – anual", group: "internal", hidden: true },
  { key: "PLANS_PRICES", label: "Preços dos 4 planos (JSON)", group: "internal", hidden: true },
  { key: "ASAAS_WALLET_ID", label: "Wallet ID da conta Asaas da Matriz", group: "internal", hidden: true },
  { key: "VSL_VIDEO_URL", label: "Vídeo da VSL (YouTube, Vimeo ou MP4)", group: "internal", hidden: true },
  { key: "TOUR_VIDEO_URL", label: "Vídeo do tour do painel (YouTube, Vimeo ou MP4)", group: "internal", hidden: true },
  { key: "VSL_REVEAL_SECONDS", label: "Mostrar a oferta após X segundos (0 = só no fim do vídeo)", group: "internal", hidden: true },
  { key: "VAPID_PUBLIC", label: "Chave pública das notificações push", group: "internal", hidden: true },
  { key: "VAPID_PRIVATE", label: "Chave privada das notificações push", group: "internal", hidden: true, type: "password" },
  { key: "MCP_KEY_HASH", label: "Conector Claude (hash da chave)", group: "internal", hidden: true },
  { key: "MCP_KEY_HINT", label: "Conector Claude (final da chave)", group: "internal", hidden: true },
  { key: "MCP_KEY_AT", label: "Conector Claude (gerada em)", group: "internal", hidden: true },
  { key: "WA_CLOUD_TOKEN", label: "Token de acesso permanente", group: "waoficial", type: "password", help: "Gerado em Configurações do Negócio → Usuários do sistema → Gerar token (permissões whatsapp_business_messaging e whatsapp_business_management)." },
  { key: "WA_CLOUD_PHONE_ID", label: "ID do número de telefone (Phone number ID)", group: "waoficial", placeholder: "Ex.: 123456789012345" },
  { key: "WA_CLOUD_WABA_ID", label: "ID da conta do WhatsApp Business (WABA ID)", group: "waoficial", placeholder: "Ex.: 109876543210987" },
  { key: "WA_CLOUD_VERIFY", label: "Verify Token do webhook (gerado pelo painel)", group: "waoficial", type: "password", hidden: true },
  { key: "TEAM_SALES_GROUP", label: "Grupo do WhatsApp para avisos de vendas", group: "internal", hidden: true },
  { key: "OFFICE_THEME", label: "Modelo do Escritório Virtual", group: "internal", hidden: true },
  { key: "EXTERNAL_SALES_TOKEN", label: "Token do webhook de vendas externas", group: "internal", hidden: true },
  { key: "EXTERNAL_CHECKOUT_LINKS", label: "Links de checkout (Hotmart/PerfectPay)", group: "internal", hidden: true },
  { key: "VOICE_ALERT_LEADS", label: "Anunciar novos leads", group: "internal", default: "on", hidden: true },
  { key: "VOICE_ALERT_LEAD_NAME", label: "Falar o nome do lead", group: "internal", default: "on", hidden: true },
  { key: "VOICE_ALERT_AGENDA", label: "Anunciar agendamentos", group: "internal", default: "on", hidden: true },
  { key: "VOICE_WAKE_WORD", label: "Palavra de ativação", group: "internal", default: "", hidden: true },
  { key: "APP_PALETTE", label: "Tema de cores do painel", group: "internal", default: "zaapo", hidden: true },
  { key: "SECRETARY_AVATAR_ID", label: "Rosto da Secretária (imagem)", group: "internal", hidden: true },
  { key: "SECRETARY_AVATAR_MOUTH", label: "Posição da boca no rosto", group: "internal", hidden: true },
  { key: "SECRETARY_AVATAR_JOB", label: "Geração do rosto em andamento", group: "internal", hidden: true },
  { key: "ALFRED_AVATAR_ID", label: "Alfred – foto realista (imagem)", group: "internal", hidden: true },
  { key: "ALFRED_AVATAR_MOUTH", label: "Alfred – posição da boca", group: "internal", hidden: true },
  { key: "ALFRED_AVATAR_JOB", label: "Alfred – geração da foto em andamento", group: "internal", hidden: true },
  { key: "SECRETARY_VOICE", label: "Voz da Secretária", group: "internal", default: "elevenlabs", hidden: true },
  { key: "WA_NUMBER", label: "Número conectado", group: "internal", hidden: true },

  // Configurações de Resposta
  { key: "RESP_KEEP_UNREAD", label: "Manter não lida ao responder", group: "resp", type: "switch", default: "on", help: "Desligado: a conversa é marcada como lida no celular quando a IA responde." },
  { key: "RESP_SINGLE_MESSAGE", label: "Enviar resposta em uma mensagem", group: "resp", type: "switch", default: "off", help: "Desligado: respostas longas são divididas em mensagens curtas, como uma pessoa digitando." },
  { key: "RESP_INCLUDE_NAME", label: "Incluir nome do contato na resposta", group: "resp", type: "switch", default: "on" },
  { key: "RESP_CANCEL_ON_NEW", label: "Cancelar respostas ao receber nova mensagem", group: "resp", type: "switch", default: "on", help: "Se o paciente mandar outra mensagem enquanto a IA pensa, ela responde tudo de uma vez." },
  { key: "RESP_STOP_AFTER_MANUAL", label: "Não responder após mensagem manual", group: "resp", type: "switch", default: "on", help: "Quando alguém da clínica responde pelo celular, a IA pausa para aquele contato." },

  // Tempo e Mensagens
  { key: "WA_DELAY_SECONDS", label: "Tempo de Delay (em segundos)", group: "timing", type: "number", placeholder: "padrão da plataforma (5)", help: "Vazio = usa o padrão definido pelo administrador." },
  { key: "HUMAN_INTERVENTION", label: "Intervenção Humana", group: "timing", type: "switch", default: "on", help: "Permite que atendentes assumam conversas (pausando a IA)." },
  { key: "HUMAN_REACTIVATE_HOURS", label: "Reativação da IA (horas)", group: "timing", type: "number", default: "24", help: "Depois desse tempo sem atendente, a IA volta a responder o contato. 0 = nunca reativa sozinha." },
  { key: "UNKNOWN_TYPE_MESSAGE", label: "Mensagem para tipos desconhecidos", group: "timing", default: "Desculpe! Eu ainda não sou capaz de entender esse tipo de mensagem. Pode me escrever ou mandar um áudio?" },
  {
    key: "TIMEZONE", label: "Fuso Horário", group: "timing", type: "select", default: "America/Sao_Paulo",
    options: [
      { value: "America/Sao_Paulo", label: "Brasil - São Paulo (GMT-3)" },
      { value: "America/Manaus", label: "Brasil - Manaus (GMT-4)" },
      { value: "America/Cuiaba", label: "Brasil - Cuiabá (GMT-4)" },
      { value: "America/Rio_Branco", label: "Brasil - Rio Branco (GMT-5)" },
      { value: "America/Noronha", label: "Brasil - Fernando de Noronha (GMT-2)" },
      { value: "Europe/Lisbon", label: "Portugal - Lisboa" },
    ],
  },

  // Alerta de atendimento humano
  { key: "HANDOFF_ALERT_WHATSAPP", label: "Enviar alertas por WhatsApp", group: "handoff", type: "switch", default: "off" },
  { key: "HANDOFF_ALERT_NUMBERS", label: "Números que recebem o alerta", group: "handoff", placeholder: "5511988888888, 5511977777777", help: "Separe por vírgula, com DDI e DDD." },
  { key: "HANDOFF_STOP_AI", label: "Parar IA após pedir atendimento", group: "handoff", type: "switch", default: "on" },
  { key: "HANDOFF_PAUSE_HOURS", label: "Duração da pausa", group: "handoff", type: "select", default: "6", options: [ { value: "1", label: "1 hora" }, { value: "3", label: "3 horas" }, { value: "6", label: "6 horas" }, { value: "12", label: "12 horas" }, { value: "24", label: "24 horas" }, { value: "0", label: "Até eu reativar" } ] },
  { key: "HANDOFF_INCLUDE_SUMMARY", label: "Incluir resumo da conversa", group: "handoff", type: "switch", default: "on" },
  { key: "HANDOFF_CUSTOM_RULES", label: "Usar regras customizadas para intervenção", group: "handoff", type: "switch", default: "off" },
  { key: "HANDOFF_RULES", label: "Regras de intervenção humana", group: "handoff", type: "textarea" },

  // Filtros de Número
  { key: "NUMBER_FILTER_MODE", label: "Modo do filtro", group: "filters", type: "select", default: "all", options: [ { value: "all", label: "Atender todos os números" }, { value: "allow", label: "Atender SOMENTE os números da lista" }, { value: "block", label: "IGNORAR os números da lista" } ] },
  { key: "NUMBER_FILTER_LIST", label: "Lista de números", group: "filters", type: "textarea", placeholder: "5511988888888\n5521977777777", help: "Um número por linha (ou separados por vírgula), com DDI e DDD." },

  // Follow-up
  { key: "FOLLOWUP_ENABLED", label: "Ativar Follow-Up", group: "followup", type: "switch", default: "off" },
  { key: "FOLLOWUP_AI", label: "Gerar mensagens por IA", group: "followup", type: "switch", default: "on", help: "A IA escreve cada mensagem de acordo com a conversa (recuperar venda ou agendamento)." },
  { key: "FOLLOWUP_PROMPT", label: "Personalizar prompt da IA", group: "followup", type: "textarea" },
  { key: "FOLLOWUP_MESSAGES", label: "Mensagens fixas (quando a IA estiver desligada)", group: "followup", type: "textarea", help: "Uma mensagem por bloco, separadas por uma linha com ---. Use {nome} para o primeiro nome." },
  { key: "FOLLOWUP_COUNT", label: "Qtd mensagens", group: "followup", type: "select", default: "3", options: [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} mensage${n > 1 ? "ns" : "m"}` })) },
  { key: "FOLLOWUP_INTERVAL_HOURS", label: "Intervalo entre mensagens (hrs)", group: "followup", type: "number", default: "24" },
  { key: "FOLLOWUP_BUSINESS_HOURS", label: "Respeitar horário comercial", group: "followup", type: "switch", default: "off" },

  // Áudio com IA
  { key: "AUDIO_ENABLED", label: "Habilitar Áudio com IA", group: "audio", type: "switch", default: "off" },
  { key: "AUDIO_MODE", label: "Quando responder em áudio", group: "audio", type: "select", default: "smart", options: [ { value: "replace", label: "Substituir: sempre responder em áudio" }, { value: "smart", label: "Inteligente: áudio quando o paciente mandar áudio" } ] },
  { key: "AUDIO_PROVIDER", label: "Provedor de voz", group: "audio", type: "select", default: "openai", options: [ { value: "openai", label: "Voz Nativa GPT (OpenAI)" }, { value: "elevenlabs", label: "ElevenLabs Premium" } ] },
  {
    key: "AUDIO_OPENAI_VOICE", label: "Voz GPT", group: "audio", type: "select", default: "nova",
    options: [
      { value: "nova", label: "Nova (Feminino)" }, { value: "shimmer", label: "Shimmer (Feminino)" }, { value: "coral", label: "Coral (Feminino)" },
      { value: "sage", label: "Sage (Feminino)" }, { value: "alloy", label: "Alloy (Neutro)" }, { value: "ash", label: "Ash (Masculino)" },
      { value: "echo", label: "Echo (Masculino)" }, { value: "onyx", label: "Onyx (Masculino)" }, { value: "fable", label: "Fable (Masculino)" },
    ],
  },
  { key: "MEDIA_ENABLED", label: "Habilitar Mídia com IA", group: "media", type: "switch", default: "off" },
  { key: "GROUP_REPLY", label: "Responder menções em grupos", group: "groupsChat", type: "switch", default: "off" },
  { key: "GROUP_KEYWORD", label: "Palavra-chave nos grupos", group: "groupsChat", placeholder: "@assistente", help: "A IA responde no grupo quando for mencionada (@número) ou quando a mensagem tiver esta palavra." },

  // App do Instagram (Super Admin)
  { key: "META_APP_APPROVED", label: "A Meta aprovou o app (libera para os clientes: postar no Instagram e criar campanhas)", group: "instagram_app", type: "switch", default: "", help: "Deixe desligado até a Análise do App da Meta ser aprovada. Desligado: essas funções aparecem como Beta · em liberação para os clientes (para você continuam funcionando)." },
  { key: "INSTAGRAM_APP_ID", label: "Instagram App ID", group: "instagram_app", help: "Meta for Developers → seu app → Instagram → Configuração da API com login do Instagram.", hidden: true },
  { key: "INSTAGRAM_APP_SECRET", label: "Instagram App Secret", group: "instagram_app", type: "password", hidden: true },
  { key: "IG_LOGIN_MODE", label: "Modo de conexão do Instagram", group: "internal", hidden: true },
  { key: "IG_USERNAME", label: "Instagram conectado", group: "internal", hidden: true },
  { key: "IG_TOKEN_EXPIRES_AT", label: "Validade do token do Instagram", group: "internal", hidden: true },

  // Facebook Messenger
  { key: "FB_PAGE_ID", label: "ID da Página do Facebook", group: "facebook", hidden: true },
  { key: "FB_PAGE_TOKEN", label: "Token de acesso da Página", group: "facebook", type: "password", hidden: true },
  { key: "FB_AI_ENABLED", label: "IA responde no Messenger", group: "facebook", type: "switch", default: "on" },

  // ManyChat
  { key: "MANYCHAT_AI_ENABLED", label: "Atendimento automático por IA no Instagram (ManyChat)", group: "manychat", type: "switch", default: "on" },
  { key: "MANYCHAT_API_KEY", label: "ManyChat API Key (opcional)", group: "manychat", type: "password", help: "ManyChat → Settings → API. Só é necessária para envios proativos (follow-up, resposta humana pelo CRM)." },
  { key: "MANYCHAT_WEBHOOK_KEY", label: "Chave do webhook ManyChat", group: "internal", type: "password", hidden: true },

  // Google Places (New)
  { key: "GOOGLE_PLACES_API_KEY", label: "Google Places API Key", group: "places", type: "password", placeholder: "AIzaSy..." },
  { key: "PEXELS_API_KEY", label: "Pexels API Key (fotos e vídeos dos sites – grátis)", group: "places", type: "password", help: "Fotos e vídeos do ramo (pizza, hambúrguer, unhas, barbearia…) diferentes em cada site, grátis. Crie em pexels.com/api → Your API Key. Na Matriz vale para todos os clientes." },
  { key: "MAPS_EXT_TOKEN", label: "Token da extensão Captura do Maps", group: "places", type: "password", hidden: true },

  // SMS Brasil (Comtele)
  { key: "COMTELE_AUTH_KEY", label: "Comtele Auth-Key", group: "comtele", type: "password" },
  { key: "COMTELE_TEST_NUMBER", label: "Número de Teste", group: "comtele", placeholder: "71936195887", help: "Apenas DDD + número." },

  // E-mail Marketing (Brevo)
  { key: "AFF_AMAZON_TAG", label: "ID de afiliado da Amazon (Associates)", group: "afiliados", placeholder: "seunome-20", help: "Em associados.amazon.com.br → seu ID de rastreamento (termina em -20). Os links da Amazon já saem com ele." },
  { key: "AUTOPILOT_PHONE", label: "WhatsApp que recebe as aprovações", group: "bia", placeholder: "5571999999999", help: "Com DDI e DDD. Pode colocar mais de um separado por vírgula." },
  { key: "AUTOPILOT_HOUR", label: "Horário de envio", group: "autopilot", type: "select", default: "9", options: [7, 8, 9, 10, 11, 12, 14, 16, 18].map((h) => ({ value: String(h), label: `${h}h` })) },
  { key: "AUTOPILOT_SOCIAL", label: "Social Media: 1 Reel em vídeo + Stories em carrossel por dia, para aprovar e publicar no Instagram", group: "bia", type: "switch", default: "off" },
  { key: "AUTOPILOT_COPY", label: "Copywriter: 3 anúncios + 1 disparo por dia, para aprovar", group: "autopilot", type: "switch", default: "off" },
  { key: "AUTOPILOT_TRAFEGO", label: "Gestor de tráfego: relatório diário das campanhas da Meta", group: "autopilot", type: "switch", default: "off" },
  { key: "AUTOPILOT_ESTRATEGISTA", label: "Estrategista: resumo do dia com 3 ações", group: "autopilot", type: "switch", default: "off" },
  { key: "AUTOPILOT_WEB", label: "Web Designer: 1 melhoria do site por dia", group: "autopilot", type: "switch", default: "off" },
  { key: "AUTOPILOT_JURIDICO", label: "Consultor jurídico: 1 orientação por dia", group: "autopilot", type: "switch", default: "off" },
  { key: "AUTOPILOT_CONTABIL", label: "Consultor contábil: resumo financeiro do dia", group: "autopilot", type: "switch", default: "off" },
  { key: "AUTOPILOT_VENDAS", label: "Consultora de vendas: análise das conversas e script do dia", group: "autopilot", type: "switch", default: "off" },
  { key: "AUTOPILOT_RH", label: "Recrutadora (RH): candidatos e novos afiliados do dia", group: "autopilot", type: "switch", default: "off" },
  { key: "AUTOPILOT_HOUR_SOCIAL", label: "Horário da Bia", group: "bia" },
  { key: "AUTOPILOT_SOCIAL_AUTO", label: "Bia publica sozinha", group: "bia" },
  { key: "BIA_BRIEF", label: "Como você quer os conteúdos", group: "bia", type: "textarea", placeholder: "Ex.: Falar com donas de salão de beleza. Temas: atrair clientes, fidelizar, preço. Tom leve e direto. Nunca falar de concorrentes." },
  { key: "BIA_COLOR", label: "Cor principal dos vídeos", group: "bia", default: "#1565c0" },
  { key: "AUTOPILOT_HOUR_COPY", label: "Horário", group: "autopilot" },
  { key: "AUTOPILOT_HOUR_TRAFEGO", label: "Horário", group: "autopilot" },
  { key: "AUTOPILOT_HOUR_ESTRATEGISTA", label: "Horário", group: "autopilot" },
  { key: "AUTOPILOT_HOUR_WEB", label: "Horário", group: "autopilot" },
  { key: "AUTOPILOT_HOUR_JURIDICO", label: "Horário", group: "autopilot" },
  { key: "AUTOPILOT_HOUR_CONTABIL", label: "Horário", group: "autopilot" },
  { key: "AUTOPILOT_HOUR_VENDAS", label: "Horário", group: "autopilot" },
  { key: "AUTOPILOT_HOUR_RH", label: "Horário", group: "autopilot" },
  { key: "AUTOPILOT_LAST_RH", label: "", group: "internal", hidden: true },
  { key: "AUTOPILOT_LAST_WEB", label: "", group: "internal", hidden: true },
  { key: "AUTOPILOT_LAST_JURIDICO", label: "", group: "internal", hidden: true },
  { key: "AUTOPILOT_LAST_CONTABIL", label: "", group: "internal", hidden: true },
  { key: "AUTOPILOT_LAST_VENDAS", label: "", group: "internal", hidden: true },
  { key: "STOCK_FACES", label: "", group: "internal", hidden: true },
  { key: "SCHEDULED_JOBS", label: "", group: "internal", hidden: true },
  { key: "AUTOPILOT_LAST_SOCIAL", label: "", group: "internal", hidden: true },
  { key: "AUTOPILOT_LAST_COPY", label: "", group: "internal", hidden: true },
  { key: "AUTOPILOT_LAST_TRAFEGO", label: "", group: "internal", hidden: true },
  { key: "AUTOPILOT_LAST_ESTRATEGISTA", label: "", group: "internal", hidden: true },
  { key: "KIWIFY_CLIENT_ID", label: "Kiwify – Client ID", group: "kiwify", placeholder: "ex.: be161f42-1d05-..." },
  { key: "KIWIFY_CLIENT_SECRET", label: "Kiwify – Client Secret", group: "kiwify", type: "password" },
  { key: "KIWIFY_ACCOUNT_ID", label: "Kiwify – Account ID", group: "kiwify", placeholder: "ID da conta (x-kiwify-account-id)" },
  { key: "SNOVIO_CLIENT_ID", label: "Snov.io – User ID (client_id)", group: "snovio", placeholder: "ex.: 1a2b3c..." },
  { key: "SNOVIO_CLIENT_SECRET", label: "Snov.io – Secret (client_secret)", group: "snovio", type: "password" },
  { key: "SNOVIO_LIST_ID", label: "Snov.io – ID da lista da campanha", group: "snovio", placeholder: "escolha na tela do LinkedIn (cadência)", help: "A lista que a sua campanha do Snov.io usa. Dá para escolher direto na tela LinkedIn (cadência)." },
  { key: "SNOVIO_AUTO", label: "Mandar automaticamente para o Snov.io quem eu adicionar", group: "snovio", type: "switch" },
  { key: "BREVO_API_KEY", label: "API Key da Brevo", group: "brevo", type: "password", placeholder: "xkeysib-..." },
  { key: "BREVO_SENDER_NAME", label: "Nome do Remetente", group: "brevo", placeholder: "Clínica Exemplo" },
  { key: "EMAIL_REPLY_DOMAIN", label: "Domínio de respostas (opcional)", group: "brevo", placeholder: "reply.seudominio.com.br", help: "Para o painel saber quem respondeu e tirar da sequência. Veja o passo a passo logo abaixo." },
  { key: "BREVO_SENDER_EMAIL", label: "E-mail do Remetente", group: "brevo", placeholder: "contato@seudominio.com", help: "Precisa ser um remetente validado na sua conta Brevo." },

  // Contador (editado na tela Equipe)
  { key: "ACCOUNTANT_NAME", label: "Nome do contador", group: "internal", hidden: true },
  { key: "ACCOUNTANT_OFFICE", label: "Escritório", group: "internal", hidden: true },
  { key: "ACCOUNTANT_EMAIL", label: "E-mail do contador", group: "internal", hidden: true },
  { key: "ACCOUNTANT_WHATSAPP", label: "WhatsApp do contador", group: "internal", hidden: true },
);

// Chaves que a clínica pode herdar do Super Admin (permissão "Usar Chaves Globais do Admin")
export const GLOBAL_KEY_FALLBACK = ["OPENAI_API_KEY", "GEMINI_API_KEY", "ANTHROPIC_API_KEY", "ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID"];
export const MASTER_ORG = "org_matriz";

// Credenciais globais (do Super Admin), definidas nas variáveis de ambiente da Netlify
export const GLOBAL_OAUTH = {
  google: () => ({ clientId: process.env.GOOGLE_CLIENT_ID ?? "", clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "" }),
  microsoft: () => ({ clientId: process.env.MS_CLIENT_ID ?? "", clientSecret: process.env.MS_CLIENT_SECRET ?? "", tenant: process.env.MS_TENANT ?? "" }),
};

const SECRET_KEYS = new Set(SETTINGS.filter((s) => s.type === "password").map((s) => s.key));
export const isSecretKey = (k: string) => SECRET_KEYS.has(k);

export type Config = Record<string, string>;

async function readOrgSettings(orgId: string) {
  const rows = await prisma.setting.findMany({ where: { organizationId: orgId } });
  const out: Config = {};
  for (const r of rows) {
    try {
      out[r.key] = r.secret ? decrypt(r.value) : r.value;
    } catch {
      out[r.key] = "";
    }
  }
  return out;
}

async function masterOrgIdCached() {
  const org = await prisma.organization.findFirst({ where: { isMaster: true }, select: { id: true } });
  return org?.id ?? MASTER_ORG;
}

// Configurações do Super Admin (Evolution API, chaves globais)
export async function getMasterConfig(): Promise<Config> {
  const id = await masterOrgIdCached();
  return withOrg(id, () => readOrgSettings(id));
}

// Configurações da organização do contexto atual (isolado por organizationId + RLS).
// Se o cliente tiver a permissão "global_keys", chaves vazias são preenchidas com as do Super Admin.
export async function getConfig(): Promise<Config> {
  const orgId = currentOrgId();
  const cfg: Config = {};
  for (const def of SETTINGS) cfg[def.key] = def.default ?? "";
  Object.assign(cfg, await readOrgSettings(orgId));
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { isMaster: true, modules: true } });
  const allowGlobal = !org?.isMaster && Array.isArray(org?.modules) && (org!.modules as string[]).includes("global_keys");
  const used: string[] = [];
  if (allowGlobal && GLOBAL_KEY_FALLBACK.some((k) => !cfg[k])) {
    const master = await getMasterConfig();
    for (const k of GLOBAL_KEY_FALLBACK) {
      if (!cfg[k] && master[k]) {
        cfg[k] = master[k];
        used.push(k);
      }
    }
    if (used.includes("ELEVENLABS_VOICE_ID") && master.ELEVENLABS_MODEL) cfg.ELEVENLABS_MODEL = cfg.ELEVENLABS_MODEL || master.ELEVENLABS_MODEL;
  }
  cfg.__GLOBAL_USED = used.join(",");
  cfg.__GLOBAL_ALLOWED = allowGlobal ? "1" : "";
  return cfg;
}

export async function getSetting(key: string) {
  return (await getConfig())[key] ?? "";
}

export function requireKeys(cfg: Config, keys: string[], modulo: string) {
  const missing = keys.filter((k) => !cfg[k]);
  if (missing.length) {
    const labels = missing.map((k) => SETTINGS.find((s) => s.key === k)?.label ?? k);
    throw new Error(`${modulo}: configure em Configurações → ${labels.join(", ")}`);
  }
}

// Valores mascarados para exibir no painel (nunca devolve o segredo completo ao navegador)
export async function getPublicSettings() {
  const cfg = await getConfig();
  const own = await readOrgSettings(currentOrgId());
  const usedGlobal = (cfg.__GLOBAL_USED || "").split(",").filter(Boolean);
  const out: Record<string, { value: string; set: boolean; global?: boolean }> = {};
  for (const def of SETTINGS) {
    const isGlobal = usedGlobal.includes(def.key);
    const v = isGlobal ? "" : own[def.key] ?? cfg[def.key] ?? "";
    out[def.key] = { value: def.type === "password" ? mask(v) : v, set: Boolean(v) || isGlobal, ...(isGlobal ? { global: true } : {}) };
  }
  return { values: out, globalAllowed: Boolean(cfg.__GLOBAL_ALLOWED) };
}

export async function saveSettings(values: Record<string, string | null | undefined>) {
  for (const [key, raw] of Object.entries(values)) {
    const def = SETTINGS.find((s) => s.key === key);
    if (!def) continue;
    const secret = def.type === "password";
    if (raw === undefined) continue;
    const value = (raw ?? "").trim();
    if (secret && value.includes("••••")) continue; // valor mascarado: mantém o atual
    if (!value) {
      await prisma.setting.deleteMany({ where: { key, organizationId: currentOrgId() } });
      continue;
    }
    const stored = secret ? encrypt(value) : value;
    const organizationId = currentOrgId();
    await prisma.setting.upsert({
      where: { organizationId_key: { organizationId, key } },
      create: { organizationId, key, value: stored, secret },
      update: { value: stored, secret },
    });
  }
}

export function appUrl(req?: Request) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.URL) return process.env.URL.replace(/\/$/, ""); // Netlify
  if (req) return new URL(req.url).origin;
  return "http://localhost:3000";
}
