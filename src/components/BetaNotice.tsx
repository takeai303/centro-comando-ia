"use client";
// Aviso das funções em liberação pela Meta (postar no Instagram e criar campanhas) para os clientes
import { Hourglass } from "lucide-react";
import { useApi } from "./ui";

export function useMetaBeta() {
  const { data } = useApi<{ meta: boolean; label: string; text: string }>("/api/beta");
  return data ?? { meta: false, label: "", text: "" };
}

export function BetaNotice({ beta, what }: { beta: { meta: boolean; label: string; text: string }; what: string }) {
  if (!beta.meta) return null;
  return (
    <div className="flex items-start gap-3 rounded-xl border border-accent-2/40 bg-accent-2/10 p-3 text-sm">
      <Hourglass className="mt-0.5 h-5 w-5 shrink-0 text-accent-2" />
      <span><b className="mr-2 inline-block rounded-full bg-accent-2 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">Beta</b><b>{what}: em liberação pela Meta.</b> <span className="text-muted">{beta.text}</span></span>
    </div>
  );
}
