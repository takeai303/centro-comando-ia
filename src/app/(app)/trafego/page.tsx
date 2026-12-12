"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Megaphone, Link2, LogOut, RefreshCw, AlertTriangle, CheckCircle2, TrendingUp, MousePointerClick, Users, MessageCircle, DollarSign, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Loading, Select, Stat, useApi, useToast } from "@/components/ui";
import { brl, cn } from "@/lib/format";
import { AdsAnalyst } from "@/components/AdsAnalyst";
import { AdsAgency } from "@/components/AdsAgency";
import { AdsCreator } from "@/components/AdsCreator";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Account = { id: string; name: string; currency: string; status: number; spent: number; business: string };
type Status = { connections?: any[]; configured: boolean; configError?: string; connected: boolean; user?: string; accountId?: string; accountName?: string; currency?: string; daysLeft?: number | null; accounts?: Account[]; error?: string; redirectUri?: string };

const ACC_STATUS: Record<number, { label: string; tone: "ok" | "warn" | "bad" }> = {
  1: { label: "Ativa", tone: "ok" }, 2: { label: "Desativada", tone: "bad" }, 3: { label: "Pagamento pendente", tone: "warn" },
  7: { label: "Em análise", tone: "warn" }, 8: { label: "Acerto pendente", tone: "warn" }, 9: { label: "Carência", tone: "warn" }, 100: { label: "Fechando", tone: "bad" }, 101: { label: "Fechada", tone: "bad" },
};
const CAMP_STATUS: Record<string, { label: string; tone: "ok" | "warn" | "bad" | "neutral" }> = {
  ACTIVE: { label: "Ativa", tone: "ok" }, PAUSED: { label: "Pausada", tone: "neutral" }, CAMPAIGN_PAUSED: { label: "Pausada", tone: "neutral" }, ARCHIVED: { label: "Arquivada", tone: "neutral" },
  DELETED: { label: "Excluída", tone: "neutral" }, IN_PROCESS: { label: "Processando", tone: "warn" }, WITH_ISSUES: { label: "Com problemas", tone: "bad" }, PENDING_BILLING_INFO: { label: "Falta pagamento", tone: "warn" },
};
const PERIODS = [["max", "Máximo (desde o início)"], ["ano", "Este ano"], ["hoje", "Hoje"], ["ontem", "Ontem"], ["7d", "7 dias"], ["14d", "14 dias"], ["30d", "30 dias"], ["mes", "Este mês"], ["90d", "90 dias"]];
const n = (v: number) => v.toLocaleString("pt-BR");

export default function TrafegoPage() {
  return <Suspense fallback={<Loading />}><Trafego /></Suspense>;
}

function Trafego() {
  const sp = useSearchParams();
  const { toast, node } = useToast();
  const st = useApi<Status>("/api/meta-ads/status");
  const [period, setPeriod] = useState("max");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"conta" | "contas">("conta");
  const s = st.data;

  useEffect(() => {
    const ok = sp.get("ok"), e = sp.get("erro");
    if (ok) toast(ok);
    if (e) setErr(e);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [delBusy, setDelBusy] = useState("");
  async function del(scope: "one" | "created" | "account", campaignId?: string, name?: string) {
    const msg = scope === "account" ? "Apagar TODAS as campanhas desta conta de anúncios (inclusive as criadas no Gerenciador)? Não dá para desfazer."
      : scope === "created" ? "Apagar todas as campanhas criadas pelo painel? Não dá para desfazer." : `Apagar a campanha "${name}"? Não dá para desfazer.`;
    if (!window.confirm(msg)) return;
    setDelBusy(campaignId || scope);
    try {
      const r = await apiFetch<{ apagadas: number; falhas: string[] }>("/api/meta-ads/delete", { method: "POST", json: { scope, campaignId } });
      toast(r.falhas.length ? `${r.apagadas} apagada(s). Não consegui apagar: ${r.falhas.join(" | ").slice(0, 200)}` : `${r.apagadas} campanha(s) apagada(s) ✅`, r.falhas.length ? "bad" : "ok");
      load();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setDelBusy(""); }
  }
  async function load(p = period) {
    setLoading(true); setErr("");
    try { setData(await apiFetch(`/api/meta-ads/campaigns?periodo=${p}`)); } catch (e) { setErr((e as Error).message); } finally { setLoading(false); }
  }
  useEffect(() => { if (s?.connected && s.accountId) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [s?.connected, s?.accountId]);

  async function pick(id: string) {
    try { await apiFetch("/api/meta-ads/status", { method: "POST", json: { accountId: id } }); await st.reload(); } catch (e) { setErr((e as Error).message); }
  }
  async function disconnect() {
    if (!confirm("Desconectar a conta de anúncios? (as campanhas na Meta continuam rodando normalmente)")) return;
    await apiFetch("/api/meta-ads/status", { method: "DELETE" }); setData(null); st.reload();
  }

  const acc = s?.accounts?.find((a) => a.id === s.accountId);
  const t = data?.totals;

  return (
    <div className="space-y-5">
      {node}
      <PageHeader title="Tráfego Pago" subtitle="Conecte a conta de anúncios da Meta (Facebook e Instagram) e acompanhe o que dá resultado e o que está queimando dinheiro." />
      {err && <ErrorBox error={err} />}
      {st.loading && <Loading />}
      {st.error && <ErrorBox error={st.error} />}

      {s && !s.connected && (
        <Card>
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-[#1877F2]/15 text-[#1877F2]"><Megaphone className="h-8 w-8" /></div>
            <div>
              <h2 className="text-xl font-black">Conecte sua conta de anúncios</h2>
              <p className="mx-auto mt-1 max-w-lg text-sm text-muted">Você entra com o Facebook, escolhe a conta de anúncios e pronto: o painel lê suas campanhas, mostra o custo por lead e aponta o que precisa melhorar.</p>
            </div>
            {s.configured
              ? <a href="/api/meta-ads/start" className="inline-flex items-center gap-2 rounded-xl bg-[#1877F2] px-5 py-3 font-bold text-white shadow hover:opacity-90"><Link2 className="h-4 w-4" /> Conectar com o Facebook</a>
              : <p className="rounded-xl border border-warn/40 bg-warn/10 px-4 py-2 text-sm">{s.configError || "O servidor ainda não tem o app da Meta configurado (META_APP_ID e META_APP_SECRET)."}</p>}
            <p className="text-[11px] text-muted">Só lemos os dados das campanhas. Nada é criado, pausado ou alterado sem você mandar.</p>
          </div>
        </Card>
      )}

      {s?.connected && (
        <>
          <Card>
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#1877F2]/15 text-[#1877F2]"><Megaphone className="h-5 w-5" /></div>
              <div className="min-w-0 flex-1">
                <p className="text-sm">Conectado como <b>{s.user}</b>{typeof s.daysLeft === "number" && <span className="text-muted"> · conexão válida por mais {Math.max(0, s.daysLeft)} dias</span>}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Select value={s.accountId ?? ""} onChange={(e) => pick(e.target.value)} className="max-w-sm">
                    {!s.accountId && <option value="">Escolha a conta de anúncios</option>}
                    {s.accounts?.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.id.replace("act_", "")}){a.business ? ` · ${a.business}` : ""}</option>)}
                  </Select>
                  {acc && <Badge tone={ACC_STATUS[acc.status]?.tone ?? "neutral"}>{ACC_STATUS[acc.status]?.label ?? `Status ${acc.status}`}</Badge>}
                  {acc && <span className="text-xs text-muted">Gasto total da conta: {brl(acc.spent)}</span>}
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={disconnect}><LogOut className="h-3.5 w-3.5" /> Desconectar</Button>
            </div>
            {acc?.status === 3 && <p className="mt-3 rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-xs"><AlertTriangle className="mr-1 inline h-3.5 w-3.5" />Esta conta tem <b>pagamento pendente</b> na Meta. Dá para ver os dados, mas os anúncios só voltam a rodar depois de quitar em Gerenciador de Anúncios → Cobrança e pagamentos.</p>}
            {s.error && <p className="mt-3 text-xs text-bad">{s.error}</p>}
          </Card>

          <div className="inline-flex rounded-xl border border-line bg-panel p-1">
            {([["conta", `Conta aberta${s.accountName ? `: ${s.accountName}` : ""}`], ["contas", `Todas as contas e clientes (${s.accounts?.length ?? 0})`]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold", tab === k ? "bg-accent text-on-accent shadow" : "text-muted")}>{l}</button>
            ))}
          </div>

          {tab === "contas" && <AdsAgency connections={s.connections ?? []} currentId={s.accountId} onOpen={async (id) => { await pick(id); setTab("conta"); }} onChanged={() => st.reload()} />}

          {tab === "conta" && s.accountId && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {PERIODS.map(([k, l]) => (
                  <button key={k} onClick={() => { setPeriod(k); load(k); }} className={cn("rounded-full border px-3 py-1 text-xs font-bold", period === k ? "border-accent bg-accent text-white" : "border-line hover:border-accent/50")}>{l}</button>
                ))}
                <Button variant="ghost" size="sm" onClick={() => load()} loading={loading}><RefreshCw className="h-3.5 w-3.5" /> Atualizar</Button>
              </div>

              {loading && !data && <Loading label="Lendo as campanhas na Meta" />}
              {t && (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                  <Stat label="Investido" value={brl(t.spend)} />
                  <Stat label="Leads" value={n(t.leads)} sub={t.cpl ? `${brl(t.cpl)} por lead` : "—"} tone="accent" />
                  <Stat label="Conversas no WhatsApp/Direct" value={n(t.messages)} sub={t.costPerMessage ? `${brl(t.costPerMessage)} por conversa` : "—"} tone="ok" />
                  <Stat label="Vendas no site" value={n(t.purchases)} sub={t.cpa ? `${brl(t.cpa)} por venda${t.roas ? ` · ROAS ${t.roas.toFixed(2)}` : ""}` : "—"} tone="ok" />
                  <Stat label="Cliques no link" value={n(t.clicks)} sub={`CTR ${t.ctr.toFixed(2)}%`} />
                  <Stat label="Impressões" value={n(t.impressions)} sub={`Alcance ${n(t.reach)}`} />
                </div>
              )}

              <AdsCreator accountName={s.accountName} />

              {t && <AdsAnalyst period={period} periodLabel={PERIODS.find(([k]) => k === period)?.[1] ?? period} />}

              {data && (
                <Card title={`Campanhas (${data.campaigns.length})`} icon={<TrendingUp className="h-4 w-4" />} actions={data.campaigns.length ? <div className="flex flex-wrap gap-1.5"><Button size="sm" variant="ghost" loading={delBusy === "created"} onClick={() => del("created")}><Trash2 className="h-3.5 w-3.5" /> Apagar as criadas pelo painel</Button><Button size="sm" variant="danger" loading={delBusy === "account"} onClick={() => del("account")}><Trash2 className="h-3.5 w-3.5" /> Apagar todas</Button></div> : undefined}>
                  {!data.campaigns.length ? <Empty>Nenhuma campanha nesta conta ainda.</Empty> : (
                    <div className="space-y-2">
                      {data.campaigns.map((c: any) => (
                        <div key={c.id} className={cn("rounded-2xl border p-3", c.alerts.some((a: any) => a.tone === "bad") ? "border-bad/40" : "border-line")}>
                          <div className="flex flex-wrap items-center gap-2">
                            <b className="min-w-0 flex-1 truncate">{c.name}</b>
                            <Badge tone={(CAMP_STATUS[c.status]?.tone as any) ?? "neutral"}>{CAMP_STATUS[c.status]?.label ?? c.status}</Badge>
                            {c.budget != null && <span className="text-xs text-muted">Verba {c.budgetType}: {brl(c.budget)}</span>}
                            <Button size="sm" variant="ghost" loading={delBusy === c.id} onClick={() => del("one", c.id, c.name)} className="text-bad"><Trash2 className="h-3.5 w-3.5" /> Apagar</Button>
                          </div>
                          <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 lg:grid-cols-6">
                            <Metric icon={<DollarSign className="h-3 w-3" />} label="Investido" value={brl(c.spend)} />
                            <Metric icon={<Users className="h-3 w-3" />} label={`Resultado (${c.resultLabel})`} value={n(c.result)} strong />
                            <Metric icon={<DollarSign className="h-3 w-3" />} label={`Custo por ${c.resultLabel.replace(/s$/, "")}`} value={c.costPerResult ? brl(c.costPerResult) : "—"} strong />
                            <Metric icon={<MousePointerClick className="h-3 w-3" />} label="CTR" value={`${c.ctr.toFixed(2)}%`} />
                            <Metric icon={<MessageCircle className="h-3 w-3" />} label="CPM" value={c.cpm ? brl(c.cpm) : "—"} />
                            <Metric icon={<Users className="h-3 w-3" />} label="Frequência" value={c.frequency ? c.frequency.toFixed(2) : "—"} />
                            {c.roas != null && <Metric icon={<TrendingUp className="h-3 w-3" />} label="ROAS (retorno)" value={`${c.roas.toFixed(2)}x · ${brl(c.revenue)}`} strong />}
                            <Metric icon={<Users className="h-3 w-3" />} label="Impressões / alcance" value={`${n(c.impressions)} / ${n(c.reach)}`} />
                          </div>
                          {!!c.alerts.length && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {c.alerts.map((a: any, i: number) => (
                                <span key={i} className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold", a.tone === "bad" ? "bg-bad/15 text-bad" : a.tone === "ok" ? "bg-ok/15 text-ok" : "bg-warn/15 text-warn")}>
                                  {a.tone === "ok" ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}{a.text}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

function Metric({ icon, label, value, strong }: { icon: React.ReactNode; label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-xl bg-black/5 px-2.5 py-1.5 dark:bg-white/5">
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted">{icon}{label}</p>
      <p className={cn("text-sm", strong ? "font-black" : "font-bold")}>{value}</p>
    </div>
  );
}
