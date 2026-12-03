// Módulos (abas) que podem ser liberados por cliente. Sem dependências de servidor: pode ser usado no navegador.
export const MODULES = [
  { id: "trafego", label: "Tráfego & Instagram" },
  { id: "financeiro", label: "Financeiro" },
  { id: "agenda", label: "Agenda" },
  { id: "emails", label: "E-mails" },
  { id: "voz", label: "Voz / Áudio IA" },
] as const;
export type ModuleId = (typeof MODULES)[number]["id"];
export const ALL_MODULES: ModuleId[] = MODULES.map((m) => m.id);
