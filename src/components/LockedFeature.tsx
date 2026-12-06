"use client";
// Aviso de recurso fora do plano do cliente com o atalho para o upgrade (Meu Plano & Upgrade)
import Link from "next/link";
import { Lock, Sparkles } from "lucide-react";
import { planFor, MODULES } from "@/lib/modules";

export function LockedFeature({ module, label, compact = false }: { module: string; label?: string; compact?: boolean }) {
  const plan = planFor(module);
  const name = label || MODULES.find((m) => m.id === module)?.label || "Este recurso";
  const href = `/assinatura?recurso=${module}`;
  if (compact) return <Link href={href} className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"><Lock className="h-3 w-3" /> Liberar no plano {plan?.name ?? "superior"}</Link>;
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-accent/40 bg-accent/5 p-6 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/15 text-accent"><Lock className="h-5 w-5" /></span>
      <div><b>{name}</b><p className="text-sm text-muted">Disponível a partir do plano <b className="text-ink">{plan?.name ?? "superior"}</b>.</p></div>
      <Link href={href} className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#1565c0] to-[#22c55e] px-4 py-2.5 text-sm font-bold text-white"><Sparkles className="h-4 w-4" /> Fazer Upgrade Agora</Link>
    </div>
  );
}
