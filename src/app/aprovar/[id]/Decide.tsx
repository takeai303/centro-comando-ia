"use client";
import { useState } from "react";

export function Decide({ id, t, status, type, error }: { id: string; t: string; status: string; type: string; error: string }) {
  const [st, setSt] = useState(status);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(error);
  const act = async (action: "approve" | "reject") => {
    setBusy(true); setErr("");
    const r = await fetch("/api/public/aprovar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, t, action }) }).then((x) => x.json()).catch(() => ({ error: "Sem conexão." }));
    setBusy(false);
    if (r.error) setErr(r.error); else setSt(r.status);
  };
  if (st === "APPROVED") return <p className="mt-5 rounded-2xl bg-emerald-50 p-4 text-center font-bold text-emerald-700">✅ Aprovado! {type === "IG_POST" ? "O post está sendo publicado no Instagram." : "As copys ficaram salvas em Aprovações no painel."}</p>;
  if (st === "REJECTED") return <p className="mt-5 rounded-2xl bg-slate-100 p-4 text-center font-bold text-slate-600">Recusado. Amanhã vem uma nova sugestão.</p>;
  return (
    <div className="mt-5">
      {err && <p className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      <div className="grid grid-cols-2 gap-3">
        <button disabled={busy} onClick={() => act("reject")} className="rounded-2xl border border-slate-300 px-4 py-3.5 font-bold text-slate-600">Recusar</button>
        <button disabled={busy} onClick={() => act("approve")} className="rounded-2xl bg-gradient-to-r from-[#22c55e] to-[#38bdf8] px-4 py-3.5 font-black text-white shadow-lg">{busy ? "Aguarde…" : type === "IG_POST" ? "Aprovar e publicar" : "Aprovar"}</button>
      </div>
    </div>
  );
}
