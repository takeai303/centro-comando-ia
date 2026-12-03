import { prisma } from "./db";
import { decrypt, encrypt, mask } from "./crypto";
import { currentOrgId, type ModuleId } from "./context";

export type SettingDef = {
  key: string;
  label: string;
  group: string;
  type?: "text" | "password" | "select" | "textarea";
  options?: { value: string; label: string }[];
  default?: string;
  help?: string;
  placeholder?: string;
  hidden?: boolean; // salvo por organização, mas não aparece como campo (ex.: tokens OAuth)
};

export const GROUPS: { id: string; title: string; description: string; module?: ModuleId }[] = [
  { id: "business", title: "Seu negócio", description: "Contexto usado pelos agentes de IA para escrever copies, e-mails e respostas." },
  { id: "ai", title: "Motor de IA (OpenAI + Gemini)", description: "Chaves e escolha de qual IA gera textos/estratégias e qual gera imagens." },
  { id: "asaas", title: "Asaas (Financeiro)", description: "Chave da API v3 e ambiente. O webhook atualiza as cobranças automaticamente.", module: "financeiro" },
  { id: "meta", title: "Meta Ads + Instagram", description: "Token de acesso (System User), conta de anúncios, página e Instagram Business.", module: "trafego" },
  { id: "email", title: "E-mail (Gmail + Outlook)", description: "Gmail via IMAP/SMTP com senha de app. Outlook via conta Microsoft.", module: "emails" },
  { id: "calendar", title: "Google Calendar", description: "Conecte sua agenda do Google com um clique.", module: "agenda" },
  { id: "voice", title: "ElevenLabs (Voz & Áudio IA)", description: "Transforme respostas da IA em áudio com a sua voz/locutor preferido.", module: "voz" },
];

const AI_PROVIDERS = [
  { value: "openai", label: "OpenAI" },
  { value: "gemini", label: "Google Gemini" },
];

export const SETTINGS: SettingDef[] = [
  { key: "BUSINESS_NAME", label: "Nome da empresa", group: "business", placeholder: "Minha Empresa" },
  { key: "BUSINESS_DESCRIPTION", label: "O que você vende / público / tom de voz", group: "business", type: "textarea", placeholder: "Ex.: Consultoria de marketing para clínicas. Tom profissional e próximo." },
  { key: "TIMEZONE", label: "Fuso horário", group: "business", default: "America/Sao_Paulo" },

  { key: "OPENAI_API_KEY", label: "OpenAI API Key", group: "ai", type: "password", placeholder: "sk-..." },
  { key: "GEMINI_API_KEY", label: "Google Gemini API Key", group: "ai", type: "password", placeholder: "AIza..." },
  { key: "AI_TEXT_PROVIDER", label: "IA para textos, estratégias e análises", group: "ai", type: "select", options: AI_PROVIDERS, default: "openai" },
  { key: "AI_IMAGE_PROVIDER", label: "IA para imagens dos anúncios", group: "ai", type: "select", options: AI_PROVIDERS, default: "openai" },
  { key: "OPENAI_TEXT_MODEL", label: "Modelo de texto OpenAI", group: "ai", default: "gpt-4o" },
  { key: "OPENAI_IMAGE_MODEL", label: "Modelo de imagem OpenAI", group: "ai", default: "gpt-image-1" },
  { key: "GEMINI_TEXT_MODEL", label: "Modelo de texto Gemini", group: "ai", default: "gemini-2.5-flash", help: "Ex.: gemini-2.5-pro, gemini-2.5-flash, gemini-2.0-flash" },
  { key: "GEMINI_IMAGE_MODEL", label: "Modelo de imagem Gemini (Imagen)", group: "ai", default: "imagen-4.0-generate-001" },

  { key: "ASAAS_API_KEY", label: "Asaas API Key", group: "asaas", type: "password", placeholder: "$aact_..." },
  { key: "ASAAS_ENV", label: "Ambiente", group: "asaas", type: "select", default: "sandbox", options: [ { value: "sandbox", label: "Sandbox (testes)" }, { value: "production", label: "Produção" } ] },
  { key: "ASAAS_WEBHOOK_TOKEN", label: "Token do webhook (authToken)", group: "asaas", type: "password", help: "Invente um token e cole o mesmo valor no campo 'Token de autenticação' do webhook no Asaas." },

  { key: "META_ACCESS_TOKEN", label: "Meta Access Token", group: "meta", type: "password", help: "Token de System User com ads_management, ads_read, pages_manage_metadata, instagram_manage_messages, instagram_manage_comments." },
  { key: "META_AD_ACCOUNT_ID", label: "Ad Account ID", group: "meta", placeholder: "act_1234567890" },
  { key: "META_PAGE_ID", label: "Facebook Page ID", group: "meta", help: "Página usada como identidade dos anúncios." },
  { key: "INSTAGRAM_BUSINESS_ID", label: "Instagram Business ID", group: "meta" },
  { key: "META_APP_SECRET", label: "App Secret (valida assinatura do webhook)", group: "meta", type: "password" },
  { key: "META_WEBHOOK_VERIFY_TOKEN", label: "Verify Token do webhook do Instagram", group: "meta", type: "password", help: "Invente um texto e cole o mesmo valor no painel do app da Meta." },
  { key: "INSTAGRAM_AUTO_REPLY", label: "Respostas do Instagram com IA", group: "meta", type: "select", default: "approval", options: [ { value: "approval", label: "Gerar e mandar para 'Para Aprovar'" }, { value: "auto", label: "Responder automaticamente" }, { value: "off", label: "Desligado" } ] },
  { key: "META_API_VERSION", label: "Versão da Graph API", group: "meta", default: "v23.0" },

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
  { key: "GOOGLE_ACCOUNT_EMAIL", label: "Google – conta conectada", group: "calendar", hidden: true },
  { key: "GOOGLE_CALENDAR_ID", label: "Calendar ID", group: "calendar", default: "primary", hidden: true },

  { key: "ELEVENLABS_API_KEY", label: "ElevenLabs API Key", group: "voice", type: "password", placeholder: "sk_...", help: "elevenlabs.io > Developers > API Keys. Se a chave for restrita, libere Text to Speech, Voices (leitura) e User (leitura)." },
  { key: "ELEVENLABS_VOICE_ID", label: "Voz (Voice ID)", group: "voice", help: "Clique em 'Carregar vozes' para escolher da sua conta." },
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

// Credenciais globais (do Super Admin), definidas nas variáveis de ambiente da Netlify
export const GLOBAL_OAUTH = {
  google: () => ({ clientId: process.env.GOOGLE_CLIENT_ID ?? "", clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "" }),
  microsoft: () => ({ clientId: process.env.MS_CLIENT_ID ?? "", clientSecret: process.env.MS_CLIENT_SECRET ?? "", tenant: process.env.MS_TENANT ?? "" }),
};

const SECRET_KEYS = new Set(SETTINGS.filter((s) => s.type === "password").map((s) => s.key));
export const isSecretKey = (k: string) => SECRET_KEYS.has(k);

export type Config = Record<string, string>;

// Configurações da organização do contexto atual (isolado por organizationId + RLS)
export async function getConfig(): Promise<Config> {
  const rows = await prisma.setting.findMany({ where: { organizationId: currentOrgId() } });
  const cfg: Config = {};
  for (const def of SETTINGS) cfg[def.key] = def.default ?? "";
  for (const r of rows) {
    try {
      cfg[r.key] = r.secret ? decrypt(r.value) : r.value;
    } catch {
      cfg[r.key] = "";
    }
  }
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
  const out: Record<string, { value: string; set: boolean }> = {};
  for (const def of SETTINGS) {
    const v = cfg[def.key] ?? "";
    out[def.key] = { value: def.type === "password" ? mask(v) : v, set: Boolean(v) };
  }
  return out;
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
