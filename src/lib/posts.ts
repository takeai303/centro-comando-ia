import { getConfig } from "./settings";
import { computeNextRun } from "./followup";

export type PostInput = { targetJid: string; targetName?: string; text?: string; mediaId?: string | null; mode: "once" | "daily" | "weekly"; time?: string; weekdays?: number[]; runAt?: string; active?: boolean };

export async function postData(b: PostInput) {
  let target = (b.targetJid || "").trim();
  if (!target) throw new Error("Escolha um grupo ou informe um número.");
  if (!target.includes("@")) target = target.replace(/\D/g, "");
  if (!b.text?.trim() && !b.mediaId) throw new Error("Escreva a mensagem ou escolha uma mídia.");
  const tz = (await getConfig()).TIMEZONE || "America/Sao_Paulo";
  const nextRunAt = computeNextRun(b.mode, b.time || "09:00", b.weekdays ?? [], tz, new Date(), b.runAt ? new Date(b.runAt) : null);
  if (!nextRunAt) throw new Error(b.mode === "once" ? "Escolha uma data/hora no futuro." : b.mode === "weekly" ? "Escolha pelo menos um dia da semana." : "Horário inválido.");
  return {
    targetJid: target, targetName: b.targetName ?? "", text: b.text ?? "", mediaId: b.mediaId || null, mode: b.mode,
    time: b.time || "09:00", weekdays: b.weekdays ?? [], nextRunAt, active: b.active ?? true,
  };
}

