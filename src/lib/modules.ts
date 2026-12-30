// Módulos/permissões que o Super Admin libera por cliente. Sem dependências de servidor (usado também no navegador).
export const MODULES = [
  { id: "whatsapp", label: "WhatsApp (QR Code)" },
  { id: "instagram", label: "Instagram Direct" },
  { id: "agenda", label: "Agendamento Google Calendar" },
  { id: "crm", label: "CRM Kanban" },
  { id: "voz", label: "Áudio ElevenLabs" },
  { id: "secretario", label: "Assistente por Voz" },
  { id: "global_keys", label: "Usar Chaves Globais do Admin" },
  { id: "financeiro", label: "Financeiro (Asaas)" },
  { id: "emails", label: "E-mails" },
  { id: "marketing", label: "E-mail Marketing (Brevo)" },
  { id: "prospeccao", label: "Prospecção (Google, CNAE e listas) & Disparo em Massa" },
  { id: "disparo", label: "Disparo em Massa no WhatsApp (sem prospecção)" },
  { id: "sites", label: "Clientes de Sites (Google sem site)" },
  { id: "vitrine", label: "Vitrine de Produtos" },
  { id: "agentes", label: "Agentes de IA (Estúdio + Gerador de Prompt)" },
  { id: "escritorio", label: "Escritório Virtual & Chat da Equipe" },
  { id: "equipe", label: "Equipe, Vendedores & Comissões" },
  { id: "contador", label: "Acesso do Contador & Relatório Contábil" },
  { id: "hotmart", label: "Vendas Hotmart / PerfectPay" },
  { id: "radar", label: "Radar Google Meu Negócio (empresas sem site)" },
  { id: "sms", label: "Disparo de SMS (Comtele)" },
  { id: "trafego", label: "Tráfego Pago (Meta Ads) e gestão de contas de anúncio" },
  { id: "especialistas", label: "Time de Especialistas (copywriter, tráfego, sites, social media, jurídico e contábil)" },
  { id: "funis", label: "Funis de Vendas com IA (páginas, checkout, upsell e remarketing)" },
] as const;
export type ModuleId = (typeof MODULES)[number]["id"];
export const ALL_MODULES: ModuleId[] = MODULES.map((m) => m.id);

// ===================== Planos oficiais da Scala AI =====================
export type PlanTier = "start" | "essencial" | "negocio" | "empresa" | "agencia";
export type PlanDef = {
  id: PlanTier; name: string; tagline: string; wa: number; agents: number; // agents 0 = ilimitado
  modules: ModuleId[]; keysOption: boolean; highlights: string[];
  segments: string[]; // para quais segmentos o plano é ideal
};
const BASE: ModuleId[] = ["whatsapp", "crm", "agentes"];
// Start: plano de entrada, oferecido só como downsell (não aparece na página de planos)
const START: ModuleId[] = [...BASE];
// Autônomo (R$ 97): 1 WhatsApp, CRM e agendamento. Sem Instagram/Facebook.
const ESSENCIAL: ModuleId[] = [...BASE, "agenda"];
// Pequena e Média Empresa: + gestão financeira, disparos em massa (WhatsApp e SMS) e equipe. Prospecção e marketing ficam no plano maior.
const NEGOCIO: ModuleId[] = [...ESSENCIAL, "instagram", "voz", "vitrine", "financeiro", "contador", "disparo", "sms", "emails", "equipe", "escritorio", "secretario", "hotmart"];
// Plano antigo (clientes que já assinaram continuam com ele, com prospecção e marketing)
const EMPRESA: ModuleId[] = [...ESSENCIAL, "instagram", "voz", "vitrine", "financeiro", "contador", "prospeccao", "sms", "marketing", "emails", "equipe", "escritorio", "secretario", "hotmart"];
// Grande Empresa & Agência: painel completo (prospecção, marketing, tráfego pago, sites para clientes, radar). Usa a chave de IA do próprio cliente.
const AGENCIA: ModuleId[] = [...NEGOCIO, "prospeccao", "marketing", "sites", "radar", "trafego", "especialistas", "funis"];
// Planos à venda: só estes 3. O "empresa" continua existindo para quem já assinou, mas não é mais oferecido.
export const PLANS_ALL: (PlanDef & { legacy?: boolean })[] = [
  { id: "start", name: "Start", tagline: "Para começar com 1 vendedor de IA", wa: 1, agents: 1, modules: START, keysOption: false, legacy: true,
    highlights: ["1 WhatsApp + 1 vendedor de IA 24h", "CRM com todas as conversas", "Usa a sua própria chave de IA"], segments: ["Quem quer começar pequeno e crescer depois"] },
  { id: "essencial", name: "Autônomo", tagline: "Para quem atende e vende sozinho", wa: 1, agents: 1, modules: ESSENCIAL, keysOption: true,
    highlights: ["1 WhatsApp + 1 vendedor de IA 24h", "IA com texto e áudio, que atende e agenda", "CRM com todas as conversas", "Agendamento no Google Agenda com lembretes"],
    segments: ["Manicures, cabeleireiras e esteticistas", "Psicólogos, nutricionistas e terapeutas", "Personal trainers e professores particulares", "Barbeiros e autônomos de serviços"] },
  { id: "negocio", name: "Pequena e Média Empresa", tagline: "O mais escolhido por clínicas, salões e lojas", wa: 2, agents: 2, modules: NEGOCIO, keysOption: false,
    highlights: ["2 WhatsApps + 2 vendedores de IA (1 por número: receptivo ou SDR)", "Gestão financeira completa: Pix, cartão, nota fiscal e contador", "1 site profissional grátis, com 2 atualizações por mês (sem pagar domínio nem hospedagem)", "Disparos em massa no WhatsApp e SMS", "Equipe, comissões e escritório virtual", "A mesma IA atende no Instagram Direct e no Messenger (conecta em 1 clique)", "Vitrine: a IA envia foto, preço e link de pagamento", "Em breve: ligações por IA humanizada (adicional por conexão)", "Tudo do Autônomo"],
    segments: ["Clínicas de estética, odontologia e saúde", "Salões de beleza e barbearias com equipe", "Lojas, delivery e comércio local", "Academias, escolas e cursos", "Imobiliárias e corretores"] },
  { id: "empresa", name: "Empresa", tagline: "Plano anterior", wa: 3, agents: 3, modules: EMPRESA, keysOption: true, legacy: true,
    highlights: ["3 WhatsApps + 3 Agentes"], segments: [] },
  { id: "agencia", name: "Grande Empresa & Agência", tagline: "O painel completo para escalar sem contratar", wa: 4, agents: 4, modules: AGENCIA, keysOption: false,
    highlights: ["4 WhatsApps + 4 vendedores de IA (1 por número)", "Em breve: ligações por IA humanizada para o seu time de vendas (incluso)", "Prospecção no Google, por CNAE e LinkedIn + E-mail Marketing e Reels", "Time de especialistas IA: copywriter, gestor de tráfego, web designer, social media, consultor jurídico e contábil", "Piloto automático: o Social Media cria 1 post por dia, o Copywriter as copys da semana, o Gestor de tráfego o relatório diário e o Estrategista o plano da semana, e tudo chega no seu WhatsApp para você aprovar", "Tráfego pago com IA (várias contas, análise e relatórios) + Espião de Anúncios dos concorrentes", "Funis de vendas criados pela IA: páginas, checkout, upsell e remarketing no WhatsApp e e-mail", "Sites para vender aos seus clientes, com cobrança recorrente", "Assistente por voz e radar do Google Maps", "Tudo da Pequena e Média Empresa"],
    segments: ["Redes de clínicas, franquias e grandes operações", "Agências de marketing e gestores de tráfego", "Infoprodutores e lançamentos", "Empresas B2B: contabilidade, advocacia, energia solar"] },
];
export const PLANS: PlanDef[] = PLANS_ALL.filter((p) => !p.legacy);
export const PLAN_BY_ID = Object.fromEntries(PLANS_ALL.map((p) => [p.id, p])) as Record<PlanTier, PlanDef>;
export const isPlanTier = (v: unknown): v is PlanTier => typeof v === "string" && v in PLAN_BY_ID;
const RANK: PlanTier[] = ["start", "essencial", "negocio", "empresa", "agencia"];
export const planRank = (t: string) => RANK.indexOf(t as PlanTier);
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
  // Todos os planos usam as chaves de IA da Matriz, controladas por créditos de IA (quem coloca a própria chave não gasta créditos).
  void keys;
  return [...mods, "global_keys"];
}

// Preços padrão (editáveis no Super Admin). "keys" = com as chaves de IA da Matriz inclusas
// Oferta de entrada: plano Autônomo com a IA já ligada (chave da Matriz) por R$ 29,90 no 1º mês e R$ 97,00/mês depois
export const PROMO = { tier: "essencial" as const, first: 29.9, then: 97, path: "/primeiro-mes" };
// Valor por dia usado em todo o funil (mês de 30 dias): R$ 97 = R$ 3,23 por dia
export const perDay = (price: number, days = 30) => Math.round((price / days) * 100) / 100;
export const brlDay = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
// Checkout de cada plano na PerfectPay (a venda aprovada chega pelo webhook e libera o painel)
export const CHECKOUT_LINKS: Partial<Record<PlanTier | "scripts" | "online" | "lancha", string>> = {
  essencial: "https://pay.kiwify.com.br/oB2utfp", // Kiwify: R$ 29,90 no 1º mês, depois R$ 97
  negocio: "https://pay.kiwify.com.br/mA0U96i", // Kiwify: Pequena e Média Empresa R$ 497 (downsell)
  agencia: "https://pay.kiwify.com.br/tK9nbey", // Kiwify: Grande Empresa & Agência R$ 797 (upsell)
  online: "https://pay.kiwify.com.br/gRjXQs9", // Kiwify: Mentoria Black Arkan Online R$ 3.997
  lancha: "https://pay.kiwify.com.br/GMeg3hp", // Kiwify: Mentoria Black Arkan Lancha R$ 10.846
  scripts: "https://pay.kiwify.com.br/91M5gxg", // produto "Script de Vendas para WhatsApp" na Kiwify
};
// Funil duplicado na Ticto (/t/oferta → /t/upgrade → /t/upgrade/ultima-chance → /t/obrigado).
// Enquanto um link da Ticto não for cadastrado aqui, aquela etapa usa o link da Kiwify.
export const CHECKOUT_LINKS_TICTO: Partial<Record<PlanTier | "scripts" | "online" | "lancha", string>> = {
  essencial: "https://payment.ticto.app/O49944842", // Autônomo: R$ 29,90 no 1º mês, depois R$ 97
  agencia: "https://payment.ticto.app/O14E0FF92", // Grande Empresa & Agência R$ 797 (upsell)
  negocio: "https://payment.ticto.app/O2E6241B1", // Pequena e Média Empresa R$ 497 (downsell)
  online: "https://payment.ticto.app/O17607DB6", // Mentoria Black Arkan Online R$ 3.997 (/mentoria?gw=ticto)
  lancha: "https://payment.ticto.app/O1BF3558E", // Mentoria Black Arkan Lancha R$ 10.846 (/mentoria?gw=ticto)
};
export type Gateway = "kiwify" | "ticto";
export const checkoutLinks = (gw: Gateway = "kiwify") =>
  gw === "ticto" ? { ...CHECKOUT_LINKS, ...Object.fromEntries(Object.entries(CHECKOUT_LINKS_TICTO).filter(([, v]) => v)) } as typeof CHECKOUT_LINKS : CHECKOUT_LINKS;
// Prefixo dos endereços do funil de cada gateway
export const funnelBase = (gw: Gateway = "kiwify") => (gw === "ticto" ? "/t" : "");
// Downsell do funil: upgrade para o Pequena e Média Empresa (chave própria) por R$ 197 no 1º mês e R$ 397 depois
export const PROMO_UP = { tier: "negocio" as const, first: 197, then: 397 };

export type PlanPrices = Record<PlanTier, { monthly: number; yearly: number; monthlyKeys: number; yearlyKeys: number }>;
export const DEFAULT_PLAN_PRICES: PlanPrices = {
  start: { monthly: 143.4, yearly: 1434, monthlyKeys: 0, yearlyKeys: 0 },
  essencial: { monthly: 97, yearly: 970, monthlyKeys: 97, yearlyKeys: 970 }, // IA da Matriz já inclusa
  negocio: { monthly: 497, yearly: 4970, monthlyKeys: 0, yearlyKeys: 0 },
  empresa: { monthly: 497, yearly: 4970, monthlyKeys: 697, yearlyKeys: 6970 },
  agencia: { monthly: 797, yearly: 7970, monthlyKeys: 0, yearlyKeys: 0 },
};
