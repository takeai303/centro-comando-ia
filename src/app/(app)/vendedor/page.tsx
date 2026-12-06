"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Trophy, Wallet, Receipt, Link2, Copy, Building, Share2, Users, Clock, CreditCard, CheckCircle2, Store } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Loading, useApi, useToast } from "@/components/ui";
import { brl, dateTimeBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Toast = (t: string, tone?: "ok" | "bad") => void;

// Card do Wallet ID: aparece no topo até o vendedor cadastrar a carteira do Asaas
function WalletCard({ data, toast, reload }: { data: any; toast: Toast; reload: () => void }) {
  const [w, setW] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const r = await apiFetch<any>("/api/seller/wallet", { method: "POST", json: { walletId: w } });
      toast(`Carteira salva! Suas próximas comissões caem direto na sua conta Asaas.${r.splitsUpdated ? ` Split ativado em ${r.splitsUpdated} assinatura(s) que você já vendeu.` : ""}`);
      reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  if (data.seller.walletId) return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-ok/30 bg-ok/5 px-4 py-3 text-sm">
      <CheckCircle2 className="h-5 w-5 text-ok" /> <b>Split automático ativo.</b> <span className="text-muted">Suas comissões caem direto na sua carteira Asaas</span>
      <code className="ml-auto rounded bg-panel-2 px-2 py-0.5 text-[11px]">{data.seller.walletId}</code>
    </div>
  );
  if (!data.canEditWallet) return <div className="mb-4 rounded-2xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">⏳ Este vendedor ainda não cadastrou o Wallet ID do Asaas: as vendas dele ficam como “Comissão Pendente de Wallet ID”.</div>;
  return (
    <div className="mb-4 rounded-2xl border-2 border-accent/40 bg-gradient-to-r from-accent/10 to-[#22c55e]/10 p-4">
      <div className="flex items-center gap-2 font-bold"><CreditCard className="h-5 w-5 text-accent" /> Receba suas comissões automaticamente</div>
      <p className="mt-1 text-sm text-muted">Para receber suas comissões automaticamente na sua conta a cada venda, crie sua conta gratuita no Asaas (<a href="https://www.asaas.com" target="_blank" rel="noreferrer" className="text-accent underline">asaas.com</a>), copie o seu <b className="text-ink">Wallet ID</b> em Configurações → Integrações e cole abaixo:</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Input className="min-w-[280px] flex-1 font-mono text-xs" value={w} onChange={(e) => setW(e.target.value)} placeholder="ex.: 0b1c2d3e-4f5a-6b7c-8d9e-0f1a2b3c4d5e" />
        <Button onClick={save} loading={busy} disabled={!w.trim()}><Wallet className="h-4 w-4" /> Salvar Minha Carteira Asaas</Button>
      </div>
      {data.pendingCount > 0 && <p className="mt-2 text-xs text-warn">Você tem {brl(data.pendingCommission)} em comissões de {data.pendingCount} venda(s) aguardando o Wallet ID.</p>}
    </div>
  );
}

function LinkRow({ l, toast }: { l: any; toast: Toast }) {
  const share = `https://wa.me/?text=${encodeURIComponent(`${l.name}${l.price ? ` – ${brl(l.price)}/${l.period}` : ""}\n${l.url}`)}`;
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line p-2.5">
      <div className="min-w-0 flex-1">
        <b className="block truncate text-sm">{l.name}{l.price ? <span className="ml-1 font-semibold text-ok">{brl(l.price)}/{l.period}</span> : null}</b>
        <span className="block truncate font-mono text-[11px] text-muted">{l.url}</span>
      </div>
      <Button size="sm" variant="ghost" title="Copiar Link" onClick={() => { navigator.clipboard.writeText(l.url); toast("Link copiado!"); }}><Copy className="h-3.5 w-3.5" /> Copiar</Button>
      <a href={share} target="_blank" rel="noreferrer" title="Compartilhar no WhatsApp" className="flex items-center gap-1 rounded-lg bg-[#25D366] px-2.5 py-1.5 text-xs font-semibold text-white"><Share2 className="h-3.5 w-3.5" /> WhatsApp</a>
    </div>
  );
}

function Panel() {
  const sp = useSearchParams();
  const q = sp.get("seller");
  const { data, loading, error, reload } = useApi<any>(`/api/seller/me${q ? `?seller=${q}` : ""}`);
  const { toast, node } = useToast();
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  const m = data.month ?? { total: 0, count: 0, commission: 0, bySource: {} };
  const a = data.all ?? { total: 0, count: 0, commission: 0 };
  const groups: Record<string, any[]> = {};
  for (const l of data.plans ?? []) (groups[l.group] ??= []).push(l);
  return (
    <>
      {node}
      <PageHeader title={`Olá, ${data.seller.name.split(" ")[0]}! 🏆`} subtitle={`Meus Links de Venda & Comissões · código ${String(data.seller.code).toLowerCase()} · comissão de ${data.seller.commissionPct}% em cada venda e renovação.`}
        actions={<Link href="/escritorio"><Button variant="ghost"><Building className="h-4 w-4" /> Escritório Virtual</Button></Link>} />
      <WalletCard data={data} toast={toast} reload={reload} />
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="kpi-vivid kpi-green"><div className="flex items-center gap-2 text-sm font-medium opacity-90"><Wallet className="h-4 w-4" /> Total vendido</div><div className="mt-1 text-3xl font-extrabold">{brl(a.total)}</div><div className="text-xs font-semibold opacity-90">{brl(m.total)} este mês</div></div>
        <div className="kpi-vivid kpi-blue"><div className="flex items-center gap-2 text-sm font-medium opacity-90"><Users className="h-4 w-4" /> Vendas ativas</div><div className="mt-1 text-3xl font-extrabold">{data.activeClients}</div><div className="text-xs font-semibold opacity-90">{a.count} pagamentos no total</div></div>
        <div className="kpi-vivid kpi-orange"><div className="flex items-center gap-2 text-sm font-medium opacity-90"><Trophy className="h-4 w-4" /> Comissão acumulada</div><div className="mt-1 text-3xl font-extrabold">{brl(a.commission)}</div><div className="text-xs font-semibold opacity-90">{brl(m.commission)} este mês</div></div>
        <div className="kpi-vivid kpi-pink"><div className="flex items-center gap-2 text-sm font-medium opacity-90"><Clock className="h-4 w-4" /> Pendente de Wallet ID</div><div className="mt-1 text-3xl font-extrabold">{brl(data.pendingCommission)}</div><div className="text-xs font-semibold opacity-90">{data.pendingCount} venda(s)</div></div>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
        <div className="space-y-4">
          {!!data.plans?.length && (
            <Card title="Vitrine de Produtos Prontos para Vender" icon={<Store className="h-4 w-4" />}>
              <div className="space-y-4">
                {Object.entries(groups).map(([g, list]) => (
                  <div key={g}>
                    <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-accent">{g}</div>
                    <div className="space-y-1.5">{list.map((l) => <LinkRow key={l.url} l={l} toast={toast} />)}</div>
                  </div>
                ))}
              </div>
            </Card>
          )}
          <Card title="Outros produtos (Hotmart, PerfectPay e Vitrine)" icon={<Link2 className="h-4 w-4" />}>
            {!data.links.length ? <Empty>Nenhum produto externo cadastrado ainda.</Empty> : <div className="space-y-1.5">{data.links.map((l: any) => <LinkRow key={l.url} l={l} toast={toast} />)}</div>}
            <p className="mt-2 text-[11px] text-muted">Toda venda feita pelos seus links (ref={String(data.seller.code).toLowerCase()}) entra automaticamente no seu painel.</p>
          </Card>
        </div>
        <Card title="Suas últimas vendas" icon={<Receipt className="h-4 w-4" />}>
          {!data.recent.length ? <Empty>Nenhuma venda ainda. Bora vender! 🚀</Empty> : (
            <div className="max-h-[640px] divide-y divide-line overflow-y-auto">
              {data.recent.map((r: any, i: number) => (
                <div key={i} className="flex items-center gap-3 py-2 text-sm">
                  <span className="rounded-md bg-accent/12 px-2 py-0.5 text-[10px] font-bold text-accent">{r.platform}</span>
                  <div className="min-w-0 flex-1"><b className="block truncate">{r.product || "Venda"}</b><span className="text-[11px] text-muted">{r.buyer} · {dateTimeBR(r.at)}</span></div>
                  <div className="text-right">
                    <b>{brl(r.value)}</b><div className="text-[11px] text-ok">+{brl((r.value * (r.pct ?? 0)) / 100)}</div>
                    {r.status === "pending_wallet" && <Badge tone="warn">Pendente de Wallet ID</Badge>}
                    {r.status === "split" && <Badge tone="ok">Split Asaas</Badge>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<Loading />}><Panel /></Suspense>;
}
