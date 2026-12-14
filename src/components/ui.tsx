"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Loader2, AlertTriangle, Settings } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/format";

export async function apiFetch<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  if (res.status === 401 && typeof window !== "undefined") window.location.href = "/login";
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
  return data as T;
}

export function useApi<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(url));
  const load = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    setError(null);
    try {
      setData(await apiFetch<T>(url));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [url]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, loading, reload: load, setData };
}

export function Card({ title, icon, actions, children, className }: { title?: ReactNode; icon?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-line bg-panel/80 backdrop-blur shadow-[0_0_0_1px_rgba(34,229,143,0.02)]", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line px-3 py-3 md:px-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-ink">
            {icon && <span className="text-accent">{icon}</span>}
            {title}
          </h2>
          {actions && <div className="flex flex-wrap items-center gap-1.5 md:gap-2">{actions}</div>}
        </header>
      )}
      <div className="p-3 md:p-4">{children}</div>
    </section>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "success"; loading?: boolean; size?: "sm" | "md" };
function hasText(n: React.ReactNode): boolean {
  if (n == null || typeof n === "boolean") return false;
  if (typeof n === "string") return n.trim().length > 0;
  if (typeof n === "number") return true;
  if (Array.isArray(n)) return n.some(hasText);
  if (typeof n === "object" && "props" in n) return hasText((n.props as { children?: React.ReactNode }).children);
  return false;
}
// "Copiar link de pagamento" -> "Copiar link"; textos curtos ficam iguais
function shortLabel(t: string) {
  const w = t.replace(/\(.*?\)/g, "").trim().split(/\s+/);
  return w.length > 3 ? w.slice(0, 2).join(" ") : w.join(" ");
}
export function Button({ variant = "primary", loading, size = "md", className, children, disabled, ...rest }: BtnProps) {
  const v = {
    primary: "btn-primary bg-accent/15 text-accent border-accent/40 hover:bg-accent/25",
    ghost: "bg-transparent text-ink border-line hover:bg-panel-2",
    danger: "bg-bad/10 text-bad border-bad/40 hover:bg-bad/20",
    success: "bg-ok/15 text-ok border-ok/40 hover:bg-ok/25",
  }[variant];
  // No celular, botão só com ícone ganha o nome escrito ao lado (vem do title/aria-label), para saber o que apertar
  const label = !hasText(children) ? (rest.title ?? rest["aria-label"]) : undefined;
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cn("inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border font-medium transition disabled:cursor-not-allowed disabled:opacity-50 max-md:min-h-9", size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-2 text-sm", v, className)}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
      {label && <span className="max-w-[9rem] truncate md:hidden">{shortLabel(String(label))}</span>}
    </button>
  );
}

const field = "rounded-lg border border-line bg-bg/70 px-3 py-2 text-sm text-ink placeholder:text-muted/60 outline-none focus:border-accent/60 focus:ring-1 focus:ring-accent/30";
// Largura total por padrão, a menos que a tela passe uma largura própria (w-36, w-auto…)
const width = (c?: string) => (c && /(^|\s)(w-|flex-1)/.test(c) ? "" : "w-full");
export function Input(p: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cn(field, width(p.className), p.className)} />;
}
export function Textarea(p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...p} className={cn(field, width(p.className), "min-h-24", p.className)} />;
}
export function Select(p: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cn(field, width(p.className), p.className)} />;
}
export function Label({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted">
      {children}
      {hint && <span className="ml-1 normal-case tracking-normal text-muted/70">{hint}</span>}
    </label>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "ok" | "warn" | "bad" | "accent" | "violet" }) {
  const t = {
    neutral: "bg-panel-2 text-muted border-line",
    ok: "bg-ok/10 text-ok border-ok/30",
    warn: "bg-warn/10 text-warn border-warn/30",
    bad: "bg-bad/10 text-bad border-bad/30",
    accent: "bg-accent/10 text-accent border-accent/30",
    violet: "bg-accent-2/10 text-accent-2 border-accent-2/30",
  }[tone];
  return <span className={cn("inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium", t)}>{children}</span>;
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "ok" | "warn" | "bad" | "accent" }) {
  const c = tone ? { ok: "text-ok", warn: "text-warn", bad: "text-bad", accent: "text-accent" }[tone] : "text-ink";
  return (
    <div className="kpi-card rounded-xl border border-line bg-panel-2/60 p-3.5">
      <div className="text-[11px] uppercase tracking-wider text-muted">{label}</div>
      <div className={cn("mt-1 font-mono text-xl font-semibold", c)}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function Loading({ label = "Carregando" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-6 text-sm text-muted">
      <Loader2 className="h-4 w-4 animate-spin text-accent" /> {label}...
    </div>
  );
}

export function ErrorBox({ error }: { error: string }) {
  const config = /configur/i.test(error);
  return (
    <div className="flex items-start gap-3 rounded-lg border border-warn/30 bg-warn/5 p-3 text-sm text-warn">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">
        <p className="break-words">{error}</p>
        {config && (
          <Link href="/configuracoes" className="mt-2 inline-flex items-center gap-1 text-xs text-accent hover:underline">
            <Settings className="h-3 w-3" /> Abrir Configurações
          </Link>
        )}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="py-6 text-center text-sm text-muted">{children}</div>;
}

export function Modal({ open, onClose, title, children, wide, full }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean; full?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className={cn("mt-10 w-full rounded-xl border border-line bg-panel shadow-2xl", full ? "max-w-6xl" : wide ? "max-w-4xl" : "max-w-xl")} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h3 className="font-semibold">{title}</h3>
          <button onClick={onClose} className="text-muted hover:text-ink">✕</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState<{ text: string; tone: "ok" | "bad" } | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 4500);
    return () => clearTimeout(t);
  }, [msg]);
  const node = msg ? (
    <div className={cn("fixed right-4 top-[calc(env(safe-area-inset-top)+1rem)] z-[80] max-w-[calc(100vw-2rem)] md:max-w-md rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur", msg.tone === "ok" ? "border-ok/40 bg-panel/95 text-ok" : "border-bad/40 bg-panel/95 text-bad")}>{msg.text}</div>
  ) : null;
  const toast = useCallback((text: string, tone: "ok" | "bad" = "ok") => setMsg({ text, tone }), []);
  return { toast, node };
}

export function BarChart({ data, series, height = 180, format }: { data: { label: string; [k: string]: number | string }[]; series: { key: string; color: string; name: string }[]; height?: number; format?: (v: number) => string }) {
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key] || 0))));
  const groupW = 100 / Math.max(1, data.length);
  const barW = (groupW * 0.7) / series.length;
  return (
    <div>
      <div className="relative" style={{ height }}>
        <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="h-full w-full">
          {[0.25, 0.5, 0.75, 1].map((g) => (
            <line key={g} x1="0" x2="100" y1={height - g * (height - 10)} y2={height - g * (height - 10)} style={{ stroke: "var(--color-line)" }} strokeWidth="0.3" />
          ))}
          {data.map((d, i) =>
            series.map((s, j) => {
              const v = Number(d[s.key] || 0);
              const h = (v / max) * (height - 10);
              return (
                <rect key={`${i}-${s.key}`} x={i * groupW + groupW * 0.15 + j * barW} y={height - h} width={barW * 0.9} height={h} fill={s.color} rx="0.6">
                  <title>{`${d.label} • ${s.name}: ${format ? format(v) : v}`}</title>
                </rect>
              );
            })
          )}
        </svg>
      </div>
      <div className="mt-2 flex">
        {data.map((d) => (
          <div key={String(d.label)} className="text-center text-[11px] text-muted" style={{ width: `${groupW}%` }}>
            {d.label}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-4 text-xs text-muted">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} /> {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Switch({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
      className={cn("relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition disabled:opacity-50",
        checked ? "border-accent/60 bg-accent" : "border-line bg-panel-2")}>
      <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow transition", checked ? "translate-x-5" : "translate-x-0.5")} />
    </button>
  );
}

// Seção recolhível (accordion) no estilo dos painéis de configuração
export function Section({ title, icon, badge, children, defaultOpen = false, description }: { title: ReactNode; icon?: ReactNode; badge?: ReactNode; children: ReactNode; defaultOpen?: boolean; description?: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-xl border border-line bg-panel/80">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
        {icon && <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent/30 bg-accent/10 text-accent">{icon}</span>}
        <span className="flex-1">
          <span className="flex items-center gap-2 font-semibold">{title}{badge}</span>
          {description && <span className="block text-xs text-muted">{description}</span>}
        </span>
        <span className={cn("text-muted transition", open && "rotate-180")}>▾</span>
      </button>
      {open && <div className="border-t border-line p-4">{children}</div>}
    </section>
  );
}
