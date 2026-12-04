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
  { id: "infinitepay", label: "Financeiro InfinitePay" },
  { id: "emails", label: "E-mails" },
  { id: "marketing", label: "E-mail Marketing (Brevo)" },
  { id: "prospeccao", label: "Prospecção & Disparo em Massa" },
] as const;
export type ModuleId = (typeof MODULES)[number]["id"];
export const ALL_MODULES: ModuleId[] = MODULES.map((m) => m.id);
