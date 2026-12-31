"use client";
import { useEffect, useState } from "react";
import { Eye, RefreshCw, Search } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Input, Select } from "@/components/ui";
import { cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = { id: string; phone: string; preview: string; kind: string; status: string; sentAt: string; deliveredAt: string | null; readAt: string | null; playedAt: string | null; name: string; company: string; contactId: string | null; origin: string };
type Data = { rows: Row[]; totals: { enviadas: number; entregues: number; lidas: number; ouvidas: number } };

const ST: Record<string, { label: string; tone: "neutral" | "ok" | "warn" | "accent" | "violet" }> = {
  enviada: { label: "✓ Enviada", tone: "neutral" },
  entregue: { label: "✓✓ Entregue", tone: "warn" },
  lida: { label: "👁️ Visualizou", tone: "ok" },
  ouvida: { label: "🎧 Ouviu o áudio", tone: "violet" },
};
const when = (s: string | null) => (s ? new Date(s).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
const fmtPhone = (p: string) => { const d = p.replace(/^55/, ""); return d.length >= 10 ? `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` : p; };
const gap = (a: string, b: string | null) => {
  if (!b) return "";
  const m = Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000);
  return m < 1 ? "na hora" : m < 60 ? `${m} min depois` : m < 1440 ? `${Math.round(m / 60)} h depois` : `${Math.round(m / 1440)} dia(s) depois`;
};

export default function Page() {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [dias, setDias] = useState("7");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    try { setData(await apiFetch<Data>(`/api/receipts?dias=${dias}&status=${status}&q=${encodeURIComponent(q)}`)); setErr(""); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  useEffect(() => { load(); }, [dias, status]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(load, 30000); return () => clearInterval(t); }, [dias, status, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = data?.totals;
  const pct = (n: number) => (t?.enviadas ? `${Math.round((n / t.enviadas) * 100)}%` : "0%");

  return (
    <div className="space-y-4">
      <PageHeader title="Quem visualizou" subtitle="Cada mensagem que o painel mandou pelo WhatsApp (disparos, atendimento da IA, follow-ups e mensagens do time): quem recebeu, quem visualizou e quem ouviu o áudio, com nome e horário." />
      <div className="grid gap-3 sm:grid-cols-4">
        {[["Enviadas", t?.enviadas ?? 0, ""], ["Entregues", t?.entregues ?? 0, pct(t?.entregues ?? 0)], ["Visualizaram", t?.lidas ?? 0, pct(t?.lidas ?? 0)], ["Ouviram o áudio", t?.ouvidas ?? 0, pct(t?.ouvidas ?? 0)]].map(([l, v, p]) => (
          <div key={l as string} className="rounded-2xl border border-line bg-panel p-4"><div className="text-xs font-bold uppercase text-muted">{l}</div><div className="mt-1 text-2xl font-black">{v as number}</div>{p && <div className="text-xs text-muted">{p} das enviadas</div>}</div>
        ))}
      </div>
      <Card title="Mensagens" icon={<Eye className="h-4 w-4" />} actions={<Button size="sm" variant="ghost" onClick={load} loading={busy}><RefreshCw className="h-3.5 w-3.5" /> Atualizar</Button>}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Select value={dias} onChange={(e) => setDias(e.target.value)} className="w-auto"><option value="1">Hoje e ontem</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option></Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto"><option value="">Todas</option><option value="lida">Visualizaram</option><option value="entregue">Só entregues (não abriram)</option><option value="enviada">Só enviadas</option><option value="ouvida">Ouviram o áudio</option></Select>
          <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex min-w-[220px] flex-1 items-center gap-2"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome, empresa, número ou campanha" /><Button size="sm" type="submit"><Search className="h-3.5 w-3.5" /></Button></form>
        </div>
        <p className="mb-3 rounded-xl bg-panel-2 p-2.5 text-xs text-muted">O &quot;Visualizou&quot; só aparece para quem deixa a <b>confirmação de leitura</b> ligada no WhatsApp (os dois risquinhos azuis). Quem desligou aparece como &quot;Entregue&quot;, mesmo que tenha lido.</p>
        {err && <p className="text-sm text-bad">{err}</p>}
        {data && !data.rows.length && <p className="text-sm text-muted">Nenhuma mensagem nesse período ainda. As mensagens enviadas a partir de agora aparecem aqui.</p>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead><tr className="border-b border-line text-left text-xs uppercase text-muted"><th className="py-2 pr-3">Quem</th><th className="pr-3">Situação</th><th className="pr-3">Enviada</th><th className="pr-3">Entregue</th><th className="pr-3">Visualizou</th><th className="pr-3">Origem</th><th>Mensagem</th></tr></thead>
            <tbody>{(data?.rows ?? []).map((r) => (
              <tr key={r.id} className={cn("border-b border-line/60 align-top", (r.status === "lida" || r.status === "ouvida") && "bg-green-500/5")}>
                <td className="py-2 pr-3"><div className="font-semibold">{r.name || "Sem nome"}</div>{r.company && r.company !== r.name && <div className="text-xs text-muted">{r.company}</div>}<div className="font-mono text-xs text-muted">{fmtPhone(r.phone)}</div>{r.contactId && <a href="/crm" className="text-xs text-accent underline">abrir conversa</a>}</td>
                <td className="pr-3"><Badge tone={ST[r.status]?.tone ?? "neutral"}>{ST[r.status]?.label ?? r.status}</Badge></td>
                <td className="whitespace-nowrap pr-3">{when(r.sentAt)}</td>
                <td className="whitespace-nowrap pr-3">{when(r.deliveredAt)}</td>
                <td className="whitespace-nowrap pr-3">{r.readAt ? <><b className="text-ok">{when(r.readAt)}</b><div className="text-xs text-muted">{gap(r.sentAt, r.readAt)}</div></> : "—"}{r.playedAt && <div className="text-xs text-violet-600">🎧 ouviu {when(r.playedAt)}</div>}</td>
                <td className="pr-3 text-xs">{r.origin}</td>
                <td className="max-w-[320px] text-xs text-muted"><span className="line-clamp-3">{r.preview}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
