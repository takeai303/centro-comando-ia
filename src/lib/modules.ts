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
  { id: "equipe", label: "Equipe, Vendedores & Comissões (Hotmart/PerfectPay)" },
] as const;
export type ModuleId = (typeof MODULES)[number]["id"];
export const ALL_MODULES: ModuleId[] = MODULES.map((m) => m.id);
