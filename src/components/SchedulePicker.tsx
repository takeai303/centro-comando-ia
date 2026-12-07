"use client";
import { CalendarClock } from "lucide-react";
import { cn } from "@/lib/format";

// Valor no formato do <input type="datetime-local"> (hora local do navegador)
export const toLocalInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const localInputToIso = (v: string) => (v ? new Date(v).toISOString() : "");
export const fmtWhen = (v: string | Date) =>
  new Date(v).toLocaleString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

function preset(daysAhead: number, hour: number) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, 0, 0, 0);
  return d;
}

// Programador de envio: dia, data e hora
export function SchedulePicker({ enabled, onEnabled, value, onChange, label = "Agendar envio" }: {
  enabled: boolean; onEnabled: (v: boolean) => void; value: string; onChange: (v: string) => void; label?: string;
}) {
  const now = new Date();
  const presets = [
    ...(now.getHours() < 17 ? [{ l: "Hoje 18h", d: preset(0, 18) }] : []),
    { l: "Amanhã 9h", d: preset(1, 9) },
    { l: "Amanhã 14h", d: preset(1, 14) },
    { l: "Em 7 dias 9h", d: preset(7, 9) },
  ];
  return (
    <div className={cn("rounded-xl border p-3", enabled ? "border-accent/40 bg-accent/5" : "border-line")}>
      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={enabled} onChange={(e) => { onEnabled(e.target.checked); if (e.target.checked && !value) onChange(toLocalInput(preset(1, 9))); }} className="accent-[var(--color-accent)]" />
        <CalendarClock className="h-4 w-4 text-accent" /> {label}
      </label>
      {enabled && (
        <div className="mt-2 space-y-2">
          <input type="datetime-local" value={value} min={toLocalInput(now)} onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm outline-none focus:border-accent" />
          <div className="flex flex-wrap gap-1">
            {presets.map((p) => (
              <button key={p.l} type="button" onClick={() => onChange(toLocalInput(p.d))} className="rounded-full border border-line px-2.5 py-0.5 text-[11px] text-muted hover:border-accent/40 hover:text-accent">{p.l}</button>
            ))}
          </div>
          {value && <p className="text-xs text-muted">Envio programado para <b className="text-ink">{fmtWhen(value)}</b>. A fila roda no servidor, com o painel fechado.</p>}
        </div>
      )}
    </div>
  );
}
