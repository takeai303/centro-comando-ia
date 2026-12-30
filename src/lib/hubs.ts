// Menus internos: "Marketing & Prospecção" e "Escritório Virtual" juntam várias funções num lugar só.
// Usado no menu lateral (item único) e no menu interno de cada área.
export type HubItem = { section?: string; href: string; label: string; icon: string; module?: string; anyModule?: string[]; owner?: boolean; contador?: boolean; vendedor?: boolean; vendedorOnly?: boolean; desc?: string };
export type HubId = "marketing" | "escritorio";

// Tudo da empresa fica dentro do Escritório, separado por colunas (seções). O time todo junto aparece só no Escritório Virtual.
const OFFICE: { title: string; home: string; items: HubItem[] } = {
  title: "Escritório", home: "/escritorio",
  items: [
    { href: "/escritorio", label: "Escritório Virtual", icon: "office", anyModule: ["escritorio", "especialistas"], contador: true, vendedor: true, desc: "Toda a empresa e o time num lugar só" },
    { href: "/vendedor", label: "Meu Painel de Vendas", icon: "trophy", vendedorOnly: true },

    { section: "Marketing e Prospecção", href: "/inteligencia", label: "Central de Inteligência", icon: "radar", module: "especialistas", desc: "Preços, anúncios e o que os clientes pedem" },
    { section: "Marketing e Prospecção", href: "/prospeccao?canal=whatsapp", label: "Disparo WhatsApp", icon: "whatsapp", anyModule: ["disparo", "prospeccao"], desc: "Disparos em massa com variações da IA" },
    { section: "Marketing e Prospecção", href: "/prospeccao?canal=sms", label: "Disparo SMS", icon: "sms", module: "sms", desc: "Campanhas de SMS" },
    { section: "Marketing e Prospecção", href: "/email-marketing", label: "E-mail Marketing", icon: "mail", module: "marketing", desc: "Campanhas e sequências de e-mail" },
    { section: "Marketing e Prospecção", href: "/trafego", label: "Tráfego Pago", icon: "ads", module: "trafego", desc: "Anúncios na Meta" },
    { section: "Marketing e Prospecção", href: "/prospeccao?captar=google", label: "Prospecção Google", icon: "map", module: "prospeccao", desc: "Empresas do Google Maps pela extensão" },
    { section: "Marketing e Prospecção", href: "/prospeccao?captar=cnae", label: "Prospecção CNAE", icon: "cnae", module: "prospeccao", desc: "Empresas por CNPJ e CNAE" },
    { section: "Marketing e Prospecção", href: "/prospeccao?captar=file", label: "Importar Leads", icon: "upload", anyModule: ["disparo", "prospeccao"], desc: "Planilha ou números colados" },
    { section: "Marketing e Prospecção", href: "/funis", label: "Funis de Vendas", icon: "funnel", module: "funis", desc: "Páginas e checkout com recuperação" },

    { section: "Time de Marketing", href: "/missao", label: "Missão do Time", icon: "rocket", module: "especialistas", desc: "Dê um objetivo e o time faz tudo, etapa por etapa" },
    { section: "Time de Marketing", href: "/estudio", label: "Estúdio de Vídeo", icon: "film", module: "especialistas", desc: "Vídeo animado ou o Edu edita o vídeo que você gravou (Claude, ChatGPT ou Gemini)" },
    { section: "Time de Marketing", href: "/time/marketing", label: "Time de Marketing", icon: "experts", module: "especialistas", desc: "Bia, Lucas, Rafael, Camila, Pedro e Thiago" },

    { section: "Time de Vendas", href: "/agentes?tipo=vendas", label: "Receptivo e SDR", icon: "bot", module: "agentes", desc: "Agentes que atendem e vendem no WhatsApp" },
    { section: "Time de Vendas", href: "/treinamento", label: "Treinamento da IA", icon: "brain", anyModule: ["whatsapp", "instagram"], desc: "O que a IA sabe e como fala" },

    { section: "RH", href: "/agentes?tipo=rh", label: "Recrutamento", icon: "team", module: "agentes", desc: "Agente que recruta e qualifica candidatos" },

    { section: "Financeiro", href: "/time/financeiro", label: "Contador", icon: "sheet", module: "especialistas", desc: "Marcos, consultor contábil" },
    { section: "Financeiro", href: "/financeiro", label: "Cobranças Asaas", icon: "wallet", module: "financeiro", contador: true, desc: "Cobranças automáticas, saldo e extrato" },
    { section: "Financeiro", href: "/contabil", label: "Relatório Contábil", icon: "sheet", module: "contador", contador: true, desc: "Relatórios para o contador" },

    { section: "Jurídico", href: "/time/juridico", label: "Jurídico", icon: "legal", module: "especialistas", desc: "Dr. Henrique, consultor jurídico" },

    { section: "Equipe", href: "/equipe", label: "Equipe & Comissões", icon: "team", anyModule: ["equipe", "contador"], owner: true, desc: "Vendedores, links e comissões" },
  ],
};
export const HUBS: Record<HubId, { title: string; home: string; items: HubItem[] }> = { marketing: OFFICE, escritorio: OFFICE };

// Onde fica cada especialista agora
export function specialistHref(id: string) {
  if (id === "vendas") return "/agentes?tipo=vendas";
  if (id === "contabil") return "/time/financeiro";
  if (id === "juridico") return "/time/juridico";
  return "/time/marketing";
}

export function hubVisible(i: HubItem, app: { role: string; modules: string[] }) {
  const has = (m: string) => app.modules.includes(m);
  if (app.role === "vendedor") return Boolean(i.vendedor || i.vendedorOnly);
  if (i.vendedorOnly) return false;
  if (app.role === "contador" && !i.contador) return false;
  if (i.owner && app.role === "contador") return false;
  return (!i.module || has(i.module)) && (!i.anyModule || i.anyModule.some(has));
}
// Rotas que pertencem a cada área (para marcar o menu lateral como ativo)
export const hubRoutes = (h: HubId) => [HUBS[h].home, ...HUBS[h].items.map((i) => i.href.split("?")[0]), "/marketing", "/sites", "/espiao", "/bia", "/time", "/especialistas", "/reels", "/linkedin", "/ligacoes", "/voz"];
export const hubModules = (h: HubId) => [...new Set(HUBS[h].items.flatMap((i) => [i.module, ...(i.anyModule ?? [])]).filter(Boolean) as string[])];
