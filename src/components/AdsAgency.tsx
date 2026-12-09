"use client";
// Visão de agência: todas as contas de anúncio (suas e dos clientes), como um Business Manager,
// + convite para o cliente autorizar a conta dele e lista de conexões.
import { useEffect, useState } from "react";
import { Building2, Link2, Copy, Check, Trash2, RefreshCw, Search, MessageCircle } from "lucide-react";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Loading } from "@/components/ui";
import { brl, cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
const ST: Record<number, [string, "ok" | "warn" | "bad"]> = { 1: ["Ativa", "ok"], 2: ["Desativada", "bad"], 3: ["Pagamento pendente", "warn"], 7: ["Em análise", "warn"], 8: ["Acerto pendente", "warn"], 9: ["Carência", "warn"], 100: ["Fechando", "bad"], 101: ["Fechada", "bad"] };

export function AdsAgency({ connections, currentId, onOpen, onChanged }: { connections: any[]; currentId?: string; onOpen: (id: string) => void; onChanged: () => void }) {
  const [period, setPeriod] = useState("30d");
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  async function load(p = period) {
    setLoading(true); setErr("");
    try { setD(await apiFetch(`/api/meta-ads/overview?periodo=${p}`)); } catch (e) { setErr((e as Error).message); } finally { setLoading(false); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  async function invite() { try { setLink((await apiFetch<{ url: string }>("/api/meta-ads/connections", { method: "POST" })).url); } catch (e) { setErr((e as Error).message); } }
  async function remove(id: string, name: string) {
    if (!confirm(`Remover a conexão de ${name}? As contas dele somem desta lista (os anúncios continuam rodando normalmente).`)) return;
    await apiFetch(`/api/meta-ads/connections?id=${id}`, { method: "DELETE" }).catch((e) => setErr(e.message)); onChanged(); load();
  }
  const rows = (d?.accounts ?? []).filter((a: any) => !q || `${a.name} ${a.business} ${a.connName} ${a.id}`.toLowerCase().includes(q.toLowerCase()));
  const msg = link ? `Olá! Para eu acompanhar e otimizar os seus anúncios, autorize o acesso por este link (leva 1 minuto): ${link}` : "";

  return (
    <div className="space-y-4">
      <Card title="Conectar a conta de anúncios de um cliente" icon={<Link2 className="h-4 w-4" />}>
        <p className="text-sm text-muted">Gere um link e envie para o cliente. Ele entra com o Facebook dele, aprova o acesso e as contas de anúncio aparecem aqui na hora. Se o cliente já te adicionou como parceiro no Business Manager dele, as contas também aparecem pela sua própria conexão.</p>
        {!link ? <Button className="mt-3" onClick={invite}><Link2 className="h-4 w-4" /> Gerar link para o cliente</Button> : (
          <div className="mt-3 space-y-2">
            <div className="flex items-center gap-2"><code className="min-w-0 flex-1 truncate rounded-lg bg-panel-2 px-3 py-2 text-xs">{link}</code>
              <Button variant="ghost" size="sm" onClick={() => { navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} Copiar</Button>
              <a href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-bold text-white"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>
            </div>
            <p className="text-[11px] text-muted">O link vale 7 dias. Enquanto o app da Meta estiver em desenvolvimento, só pessoas adicionadas como testadoras no app conseguem autorizar.</p>
          </div>
        )}
        {connections.length > 0 && (
          <div className="mt-4 divide-y divide-line rounded-xl border border-line">
            {connections.map((c) => (
              <div key={c.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <Building2 className="h-4 w-4 text-muted" /><b className="min-w-0 flex-1 truncate">{c.name}</b>
                <span className="text-xs text-muted">{c.accounts} conta(s){typeof c.daysLeft === "number" ? ` · válida por ${Math.max(0, c.daysLeft)} dias` : ""}</span>
                {!c.main && <button onClick={() => remove(c.id, c.name)} className="rounded-lg p-1.5 text-muted hover:text-bad" title="Remover"><Trash2 className="h-4 w-4" /></button>}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title={`Todas as contas de anúncio${d ? ` (${d.accounts.length})` : ""}`} icon={<Building2 className="h-4 w-4" />}
        actions={<div className="flex items-center gap-2">
          {[["7d", "7 dias"], ["30d", "30 dias"], ["mes", "Este mês"], ["max", "Máximo"]].map(([k, l]) => <button key={k} onClick={() => { setPeriod(k); load(k); }} className={cn("rounded-full border px-2.5 py-1 text-[11px] font-bold", period === k ? "border-accent bg-accent text-white" : "border-line")}>{l}</button>)}
          <Button variant="ghost" size="sm" onClick={() => load()} loading={loading}><RefreshCw className="h-3.5 w-3.5" /></Button>
        </div>}>
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-line px-3 py-2"><Search className="h-4 w-4 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar conta, cliente ou Business Manager" className="w-full bg-transparent text-sm outline-none" /></div>
        {err && <ErrorBox error={err} />}
        {!d ? <Loading label="Lendo todas as contas" /> : !rows.length ? <Empty>Nenhuma conta encontrada.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-[11px] uppercase tracking-wide text-muted"><th className="py-2 pr-2">Conta</th><th className="pr-2">Cliente / BM</th><th className="pr-2">Status</th><th className="pr-2 text-right">Investido</th><th className="pr-2 text-right">Resultados</th><th className="pr-2 text-right">Custo por resultado</th><th className="pr-2 text-right">ROAS</th><th /></tr></thead>
              <tbody>
                {rows.map((a: any) => (
                  <tr key={a.id} className={cn("border-t border-line", currentId === a.id && "bg-accent/5")}>
                    <td className="py-2 pr-2"><b className="block">{a.name}</b><span className="text-[11px] text-muted">{a.id.replace("act_", "")}</span></td>
                    <td className="pr-2 text-xs">{a.business || "—"}<span className="block text-[11px] text-muted">via {a.connName}</span></td>
                    <td className="pr-2"><Badge tone={ST[a.status]?.[1] ?? "neutral"}>{ST[a.status]?.[0] ?? a.status}</Badge></td>
                    <td className="pr-2 text-right font-semibold">{brl(a.spend)}</td>
                    <td className="pr-2 text-right">{a.results ? `${a.results} ${a.resultLabel}` : "—"}</td>
                    <td className="pr-2 text-right">{a.cpa != null ? brl(a.cpa) : "—"}</td>
                    <td className="pr-2 text-right">{a.roas != null ? `${a.roas.toFixed(2)}x` : "—"}</td>
                    <td className="text-right"><Button size="sm" variant={currentId === a.id ? "primary" : "ghost"} onClick={() => onOpen(a.id)}>{currentId === a.id ? "Aberta" : "Abrir"}</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {d?.errors?.length > 0 && <p className="mt-2 text-xs text-bad">{d.errors.join(" · ")}</p>}
      </Card>
    </div>
  );
}
