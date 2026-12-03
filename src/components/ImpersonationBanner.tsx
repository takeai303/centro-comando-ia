"use client";
import { useState } from "react";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export function ImpersonationBanner({ orgName }: { orgName: string }) {
  const [busy, setBusy] = useState(false);
  async function back() {
    setBusy(true);
    await fetch("/api/admin/impersonate", { method: "DELETE" });
    window.location.href = "/admin/clientes";
  }
  return (
    <div className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-3 border-b border-warn/40 bg-warn/10 px-4 py-2 text-sm text-warn backdrop-blur">
      <ShieldAlert className="h-4 w-4" />
      Modo suporte: você está vendo o painel de <b>{orgName}</b>
      <button onClick={back} disabled={busy} className="inline-flex items-center gap-1 rounded-md border border-warn/50 px-2 py-0.5 text-xs hover:bg-warn/20">
        <ArrowLeft className="h-3 w-3" /> {busy ? "Voltando..." : "Voltar ao Super Admin"}
      </button>
    </div>
  );
}
