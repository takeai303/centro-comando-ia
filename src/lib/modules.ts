// Módulos/permissões que o Super Admin libera por cliente. Sem dependências de servidor (usado também no navegador).
export const MODULES = [
  { id: "whatsapp", label: "WhatsApp (QR Code)" },
  { id: "instagram", label: "Instagram Direct" },
  { id: "agenda", label: "Agendamento Google Calendar" },
  { id: "crm", label: "CRM Kanban" },
  { id: "voz", label: "Áudio ElevenLabs" },
  { id: "secretario", label: "Secretário por Voz" },
  { id: "global_keys", label: "Usar Chaves Globais do Admin" },
  { id: "financeiro", label: "Financeiro (Asaas)" },
  { id: "emails", label: "E-mails" },
  { id: "marketing", label: "E-mail Marketing (Brevo)" },
  { id: "prospeccao", label: "Prospecção & Disparo em Massa" },
  { id: "sites", label: "Clientes de Sites (Google sem site)" },
  { id: "vitrine", label: "Vitrine de Produtos" },
  { id: "agentes", label: "Agentes de IA (Estúdio + Gerador de Prompt)" },
  { id: "escritorio", label: "Escritório Virtual & Chat da Equipe" },
  { id: "equipe", label: "Equipe, Vendedores & Comissões" },
  { id: "contador", label: "Acesso do Contador & Relatório Contábil" },
  { id: "hotmart", label: "Vendas Hotmart / PerfectPay" },
  { id: "radar", label: "Radar Google Meu Negócio (empresas sem site)" },
  { id: "sms", label: "Disparo de SMS (Comtele)" },
] as const;
export type ModuleId = (typeof MODULES)[number]["id"];
export const ALL_MODULES: ModuleId[] = MODULES.map((m) => m.id);

// ===================== Planos oficiais da Scala AI =====================
export type PlanTier = "essencial" | "negocio" | "empresa" | "agencia";
export type PlanDef = {
  id: PlanTier; name: string; tagline: string; wa: number; agents: number; // agents 0 = ilimitado
  modules: ModuleId[]; keysOption: boolean; highlights: string[];
  segments: string[]; // para quais segmentos o plano é ideal
};
const BASE: ModuleId[] = ["whatsapp", "crm", "agentes"];
const ESSENCIAL: ModuleId[] = [...BASE, "agenda", "instagram", "financeiro"];
const NEGOCIO: ModuleId[] = [...ESSENCIAL, "voz", "vitrine", "equipe", "escritorio", "contador", "prospeccao", "secretario"];
const EMPRESA: ModuleId[] = [...NEGOCIO, "hotmart", "marketing", "emails"];
const AGENCIA: ModuleId[] = [...EMPRESA, "sites", "radar", "sms"];
export const PLANS: PlanDef[] = [
  { id: "essencial", name: "Essencial", tagline: "Para quem atende sozinho", wa: 1, agents: 1, modules: ESSENCIAL, keysOption: false,
    highlights: ["1 WhatsApp + 1 Agente de IA (receptivo)", "IA com texto e áudio (GPT ou Gemini)", "CRM Kanban e todas as conversas", "Google Agenda + Instagram/Facebook", "Financeiro Asaas"],
    segments: ["Barbearias e salões de beleza", "Consultórios com 1 profissional (dentista, psicólogo, nutricionista)", "Lojas, delivery e lanchonetes pequenas", "Autônomos: oficina, personal, estética, manicure"] },
  { id: "negocio", name: "Negócio", tagline: "Para equipes pequenas e médias", wa: 2, agents: 2, modules: NEGOCIO, keysOption: true,
    highlights: ["2 WhatsApps + 2 Agentes (receptivo + SDR)", "Voz ElevenLabs e Secretário por Voz", "Vitrine de Produtos", "Equipe, comissões e contador", "Escritório Virtual", "Disparo em massa"],
    segments: ["Clínicas de estética e odontologia", "Imobiliárias e corretores", "Academias, escolas e cursos presenciais", "Lojas com equipe de vendas", "Infoprodutores começando"] },
  { id: "empresa", name: "Empresa", tagline: "Para redes e operações grandes", wa: 3, agents: 3, modules: EMPRESA, keysOption: true,
    highlights: ["3 WhatsApps + 3 Agentes (1 por número)", "Tudo do Negócio", "Vendas Hotmart / PerfectPay", "E-mail marketing (Brevo)", "Gmail e Outlook no painel"],
    segments: ["Redes de clínicas e franquias", "Imobiliárias com vários corretores", "Infoprodutores e lançamentos (Hotmart/PerfectPay)", "Empresas B2B: contabilidade, advocacia, energia solar, software", "E-commerce com vendas, suporte e pós-venda"] },
  { id: "agencia", name: "Agência", tagline: "Agências e autônomos: 100% da plataforma", wa: 4, agents: 10, modules: AGENCIA, keysOption: true,
    highlights: ["4 WhatsApps + 10 Agentes de IA", "Tudo do Empresa", "Gerador de Sites com IA (27 nichos)", "Radar Google: empresas sem site", "Disparo de SMS (Comtele)"],
    segments: ["Agências de marketing digital", "Gestores de tráfego e social media", "Freelancers que vendem sites", "Consultores e revendedores de IA"] },
];
export const PLAN_BY_ID = Object.fromEntries(PLANS.map((p) => [p.id, p])) as Record<PlanTier, PlanDef>;
export const isPlanTier = (v: unknown): v is PlanTier => typeof v === "string" && v in PLAN_BY_ID;
export const planRank = (t: string) => PLANS.findIndex((p) => p.id === t);
// Menor plano que libera um recurso (para o botão de upgrade)
export const planFor = (m: string) => PLANS.find((p) => p.modules.includes(m as ModuleId)) ?? null;

// Setores: deixam o painel mais limpo escondendo o que aquele tipo de negócio não usa
export const SECTORS: Record<string, { label: string; hide: ModuleId[] }> = {
  clinica: { label: "Clínicas e Saúde", hide: ["vitrine", "hotmart", "sites", "radar"] },
  imobiliaria: { label: "Imobiliárias e Corretores", hide: ["sites", "radar", "hotmart"] },
  comercio: { label: "Comércio, Loja e Delivery", hide: ["agenda", "sites", "radar", "hotmart"] },
  servicos: { label: "Serviços Locais (salão, barbearia, oficina)", hide: ["sites", "radar", "hotmart"] },
  infoprodutor: { label: "Infoprodutores e Vendas Online", hide: ["sites", "radar"] },
};
export function planModules(tier: PlanTier, keys: boolean, sector = ""): ModuleId[] {
  const hide = SECTORS[sector]?.hide ?? [];
  const mods = PLAN_BY_ID[tier].modules.filter((m) => !hide.includes(m));
  return keys ? [...mods, "global_keys"] : mods;
}

// Preços padrão (editáveis no Super Admin). "keys" = com as chaves de IA da Matriz inclusas
export type PlanPrices = Record<PlanTier, { monthly: number; yearly: number; monthlyKeys: number; yearlyKeys: number }>;
export const DEFAULT_PLAN_PRICES: PlanPrices = {
  essencial: { monthly: 97, yearly: 970, monthlyKeys: 0, yearlyKeys: 0 },
  negocio: { monthly: 297, yearly: 2970, monthlyKeys: 447, yearlyKeys: 4470 },
  empresa: { monthly: 497, yearly: 4970, monthlyKeys: 697, yearlyKeys: 6970 },
  agencia: { monthly: 597, yearly: 5970, monthlyKeys: 797, yearlyKeys: 7970 },
};
