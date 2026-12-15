// Ancoragem de valor: quanto cada plano substitui por mês (valores médios de mercado no Brasil, com encargos).
// Usado na página de vendas, na página de planos, no downsell e no conhecimento das IAs.
export type SavingItem = [string, number];
export const PLAN_SAVINGS: Record<string, { items: SavingItem[] }> = {
  start: { items: [["Atendente de meio período para o WhatsApp", 1300], ["Sistema de CRM", 150]] },
  essencial: { items: [["Secretária ou recepcionista", 2500], ["Agenda online e CRM", 150], ["Lembretes e confirmações", 100], ["Horários perdidos por falta de resposta", 500]] },
  negocio: { items: [["Atendente e vendedor", 5000], ["Auxiliar financeiro e cobrança", 2000], ["Ferramentas de disparo no WhatsApp e SMS", 250], ["Site, domínio, hospedagem e manutenção", 250], ["Sistema de nota fiscal e financeiro", 150]] },
  agencia: { items: [["Agência de marketing e branding", 4000], ["Gestor de tráfego + ferramenta de espionagem de anúncios", 3300], ["Copywriter, social media e designer", 4500], ["SDR para prospecção", 3500], ["Consultoria jurídica e contábil", 2500], ["Equipe comercial e financeira", 7000]] },
};
PLAN_SAVINGS.empresa = { items: [...PLAN_SAVINGS.negocio.items, ["Ferramentas de e-mail marketing e prospecção", 300]] };
export const savingTotal = (tier: string) => (PLAN_SAVINGS[tier]?.items ?? []).reduce((t, [, v]) => t + v, 0);
export const money0 = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
