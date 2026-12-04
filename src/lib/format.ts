export const brl = (v: number | null | undefined) =>
  (v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const num = (v: number | null | undefined, d = 2) =>
  (v ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });

export const dateBR = (d: string | Date | null | undefined) => {
  if (!d) return "-";
  const date = typeof d === "string" ? new Date(d.length === 10 ? d + "T12:00:00" : d) : d;
  return date.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
};

export const dateTimeBR = (d: string | Date | null | undefined) => {
  if (!d) return "-";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
};

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function errMsg(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

// Data por extenso para a IA ler/falar certo: "sexta-feira, 5 de dezembro de 2026, às 15:00"
export function dataCompleta(d: Date | string, tz = "America/Sao_Paulo", withYear = true) {
  const date = new Date(d);
  const dia = date.toLocaleDateString("pt-BR", { timeZone: tz, weekday: "long", day: "numeric", month: "long", ...(withYear ? { year: "numeric" } : {}) });
  const hora = date.toLocaleTimeString("pt-BR", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
  return `${dia}, às ${hora}`;
}
