// Menus internos: "Marketing & Prospecção" e "Escritório Virtual" juntam várias funções num lugar só.
// Usado no menu lateral (item único) e no menu interno de cada área.
export type HubItem = { href: string; label: string; icon: string; module?: string; anyModule?: string[]; owner?: boolean; contador?: boolean; vendedor?: boolean; vendedorOnly?: boolean; desc?: string };
export type HubId = "marketing" | "escritorio";

export const HUBS: Record<HubId, { title: string; home: string; items: HubItem[] }> = {
  marketing: {
    title: "Marketing & Prospecção", home: "/marketing",
    items: [
      { href: "/prospeccao?canal=whatsapp", label: "Disparo WhatsApp", icon: "whatsapp", anyModule: ["disparo", "prospeccao"], desc: "Disparos em massa com variações da IA" },
      { href: "/prospeccao?canal=sms", label: "Disparo SMS", icon: "sms", module: "sms", desc: "Campanhas de SMS" },
      { href: "/email-marketing", label: "E-mail Marketing", icon: "mail", module: "marketing", desc: "Campanhas e sequências de e-mail" },
      { href: "/prospeccao?captar=google", label: "Prospecção Google", icon: "map", module: "prospeccao", desc: "Empresas do Google Maps" },
      { href: "/prospeccao?captar=cnae", label: "Prospecção CNAE", icon: "cnae", module: "prospeccao", desc: "Empresas por CNPJ e CNAE" },
      { href: "/prospeccao?captar=file", label: "Importar Leads", icon: "upload", anyModule: ["disparo", "prospeccao"], desc: "Planilha ou números colados" },
      { href: "/trafego", label: "Tráfego Pago", icon: "ads", module: "trafego", desc: "Anúncios na Meta" },
      { href: "/espiao", label: "Espião de Anúncios", icon: "spy", module: "trafego", desc: "Anúncios dos concorrentes" },
      { href: "/linkedin", label: "LinkedIn (cadência)", icon: "linkedin", module: "marketing", desc: "Convite e mensagens no LinkedIn, etapa por etapa" },
      { href: "/reels", label: "Reels & Instagram", icon: "film", module: "marketing", desc: "Biblioteca de Reels e postagem no Instagram" },
      { href: "/funis", label: "Funis de Vendas", icon: "funnel", module: "funis", desc: "Páginas e checkout com recuperação" },
      { href: "/sites", label: "Criação de Sites", icon: "globe", module: "sites", desc: "Sites 3D e clientes de sites" },
    ],
  },
  escritorio: {
    title: "Escritório Virtual", home: "/escritorio",
    items: [
      { href: "/escritorio", label: "Escritório", icon: "office", module: "escritorio", contador: true, vendedor: true, desc: "Toda a empresa num lugar só" },
      { href: "/vendedor", label: "Meu Painel de Vendas", icon: "trophy", vendedorOnly: true },
      { href: "/agentes", label: "Time de Vendas IA", icon: "bot", module: "agentes", desc: "Agentes SDR, atendentes e RH" },
      { href: "/treinamento", label: "Treinamento da IA", icon: "brain", anyModule: ["whatsapp", "instagram"], desc: "O que a IA sabe e como fala" },
      { href: "/ligacoes", label: "Ligações com IA (em breve)", icon: "voice", owner: true, desc: "IA humanizada que liga para os leads" },
      { href: "/especialistas", label: "Especialistas IA", icon: "experts", module: "especialistas", desc: "Copy, tráfego, vendas, estratégia…" },
      { href: "/equipe", label: "Equipe & Comissões", icon: "team", anyModule: ["equipe", "contador"], owner: true, desc: "Vendedores, links e comissões" },
      { href: "/financeiro", label: "Financeiro Asaas", icon: "wallet", module: "financeiro", contador: true, desc: "Cobranças, saldo e extrato" },
      { href: "/contabil", label: "Relatório Contábil", icon: "sheet", module: "contador", contador: true, desc: "Relatórios para o contador" },
    ],
  },
};

export function hubVisible(i: HubItem, app: { role: string; modules: string[] }) {
  const has = (m: string) => app.modules.includes(m);
  if (app.role === "vendedor") return Boolean(i.vendedor || i.vendedorOnly);
  if (i.vendedorOnly) return false;
  if (app.role === "contador" && !i.contador) return false;
  if (i.owner && app.role === "contador") return false;
  return (!i.module || has(i.module)) && (!i.anyModule || i.anyModule.some(has));
}
// Rotas que pertencem a cada área (para marcar o menu lateral como ativo)
export const hubRoutes = (h: HubId) => [HUBS[h].home, ...HUBS[h].items.map((i) => i.href.split("?")[0])];
export const hubModules = (h: HubId) => [...new Set(HUBS[h].items.flatMap((i) => [i.module, ...(i.anyModule ?? [])]).filter(Boolean) as string[])];
