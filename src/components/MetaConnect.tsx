"use client";
// Conectar Facebook + Instagram pelo login do Facebook, escolher a Página e ver os dados do Webhook
import { useEffect, useState } from "react";
import { Copy, Check } from "lucide-react";
import { apiFetch, Button } from "@/components/ui";
import { FacebookLogo } from "@/components/BrandLogos";
import { cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
export function MetaConnectButton({ from = "instagram" }: { from?: "instagram" | "facebook" }) {
  return (
    <a href={`/api/meta-pages/start${from === "facebook" ? "?de=facebook" : ""}`}>
      <Button className="!bg-[#1877f2] !text-white"><FacebookLogo className="h-4 w-4" /> Conectar com o Facebook (Página + Instagram)</Button>
    </a>
  );
}

export function MetaPagePicker({ onDone }: { onDone?: () => void }) {
  const [d, setD] = useState<any>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { apiFetch("/api/meta-pages").then(setD).catch((e) => setErr(e.message)); }, []);
  async function pick(id: string) {
    setBusy(id); setErr("");
    try { await apiFetch("/api/meta-pages", { method: "POST", json: { pageId: id } }); onDone?.(); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  }
  if (!d) return <p className="text-sm text-muted">Carregando suas Páginas...</p>;
  return (
    <div className="w-full max-w-lg space-y-2 text-left">
      <p className="text-sm font-bold">Escolha a Página que vai responder no Messenger (e o Instagram ligado a ela):</p>
      {d.pages.map((p: any) => (
        <button key={p.id} disabled={!!busy} onClick={() => pick(p.id)} className={cn("flex w-full items-center gap-3 rounded-xl border p-3 text-left transition hover:border-accent/60", d.current === p.id ? "border-accent bg-accent/10" : "border-line")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.picture ? <img src={p.picture} alt="" className="h-9 w-9 rounded-full" /> : <span className="h-9 w-9 rounded-full bg-panel-2" />}
          <span className="min-w-0 flex-1"><b className="block truncate">{p.name}</b><span className="text-xs text-muted">{p.igUsername ? `Instagram: @${p.igUsername}` : "Sem Instagram ligado a esta Página"}</span></span>
          {busy === p.id ? <span className="text-xs">Conectando...</span> : d.current === p.id ? <span className="text-xs font-bold text-accent">Conectada</span> : null}
        </button>
      ))}
      {!d.pages.length && <p className="text-sm text-muted">Nenhuma Página encontrada. Clique em Conectar de novo e marque a sua Página na janela do Facebook.</p>}
      {err && <p className="text-sm text-bad">{err}</p>}
    </div>
  );
}

export function MetaWebhookInfo() {
  const [d, setD] = useState<any>(null);
  const [copied, setCopied] = useState("");
  useEffect(() => { apiFetch("/api/meta-pages").then(setD).catch(() => {}); }, []);
  if (!d?.webhook) return null;
  const copy = (k: string, v: string) => { navigator.clipboard.writeText(v); setCopied(k); setTimeout(() => setCopied(""), 1500); };
  return (
    <div className="w-full max-w-lg rounded-xl border border-line p-3 text-left text-xs">
      <p className="mb-2 font-bold">Dados para o Webhook no app da Meta (para a IA receber as mensagens):</p>
      {[["URL de retorno de chamada", d.webhook.url, "u"], ["Token de verificação", d.webhook.token, "t"]].map(([l, v, k]) => (
        <div key={k} className="mb-1.5">
          <p className="text-muted">{l}</p>
          <div className="flex items-center gap-2"><code className="min-w-0 flex-1 truncate rounded bg-panel-2 px-2 py-1">{v}</code><button onClick={() => copy(k, v)} className="rounded-lg border border-line p-1.5">{copied === k ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}</button></div>
        </div>
      ))}
    </div>
  );
}
