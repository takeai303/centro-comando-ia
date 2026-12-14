"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Trophy, Wallet, Receipt, Link2, Copy, Building, Share2, Users, Clock, CreditCard, CheckCircle2, Store } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Loading, Select, Switch, useApi, useToast } from "@/components/ui";
import { brl, dateTimeBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Toast = (t: string, tone?: "ok" | "bad") => void;

// Saldo de comissões no painel: cai na hora, libera em 30 dias e sai por Pix (botão ou automático)
function PayoutCard({ q, toast }: { q: string | null; toast: Toast }) {
  const url = `/api/seller/payout${q ? `?seller=${q}` : ""}`;
  const { data, reload } = useApi<any>(url);
  const [f, setF] = useState<{ pixKey: string; pixKeyType: string; autoPix: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  if (!data) return null;
  const v = f ?? { pixKey: data.pixKey ?? "", pixKeyType: data.pixKeyType ?? "", autoPix: !!data.autoPix };
  const save = async (next = v) => { setBusy("save"); try { await apiFetch(url, { method: "POST", json: next }); toast("Dados de recebimento salvos."); setF(null); reload(); } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); } };
  const withdraw = async () => { setBusy("pix"); try { const r = await apiFetch<any>(url, { method: "POST", json: { action: "withdraw" } }); toast(`Pix de ${brl(r.amount)} enviado para a sua chave!`); reload(); } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); } };
  const photo = (file?: File) => {
    if (!file) return;
    const img = new Image();
    img.onload = async () => {
      const c = document.createElement("canvas"); c.width = c.height = 256; const m = Math.min(img.width, img.height);
      c.getContext("2d")!.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 256, 256);
      try { await apiFetch(url, { method: "POST", json: { photoUrl: c.toDataURL("image/jpeg", 0.85) } }); toast("Foto salva! Ela aparece no Escritório Virtual."); reload(); } catch (e) { toast((e as Error).message, "bad"); }
    };
    img.src = URL.createObjectURL(file);
  };
  return (
    <Card title="Meu saldo de comissões" icon={<Wallet className="h-4 w-4" />} actions={
      <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-accent">
        {data.photoUrl ? <img src={data.photoUrl} alt="" className="h-8 w-8 rounded-full object-cover" /> : null}
        {data.photoUrl ? "Trocar minha foto" : "Enviar minha foto"}
        <input type="file" accept="image/*" className="hidden" onChange={(e) => photo(e.target.files?.[0])} />
      </label>}>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <div className="rounded-xl bg-ok/10 p-3"><div className="text-xs text-muted">Disponível para saque</div><div className="text-xl font-extrabold text-ok">{brl(data.available)}</div></div>
        <div className="rounded-xl bg-warn/10 p-3"><div className="text-xs text-muted">A liberar</div><div className="text-xl font-extrabold">{brl(data.toRelease)}</div>{data.nextRelease && <div className="text-[11px] text-muted">próxima em {new Date(data.nextRelease).toLocaleDateString("pt-BR")}</div>}</div>
        <div className="rounded-xl bg-accent/10 p-3"><div className="text-xs text-muted">Já recebido</div><div className="text-xl font-extrabold">{brl(data.paidOut)}</div></div>
        <div className="rounded-xl bg-bad/10 p-3"><div className="text-xs text-muted">Estornadas</div><div className="text-xl font-extrabold">{brl(data.refunded)}</div></div>
      </div>
      <p className="mt-2 text-xs text-muted">A comissão aparece aqui assim que o pagamento do cliente cai no Asaas. Ela libera para saque 30 dias depois e só vale se o cliente não pedir estorno.</p>
      <div className="mt-3 grid gap-2 md:grid-cols-[1fr_170px]">
        <Input placeholder="Sua chave Pix (CPF, CNPJ, e-mail, celular ou aleatória)" value={v.pixKey} onChange={(e) => setF({ ...v, pixKey: e.target.value })} />
        <Select value={v.pixKeyType} onChange={(e) => setF({ ...v, pixKeyType: e.target.value })}>
          <option value="">Tipo automático</option><option value="CPF">CPF</option><option value="CNPJ">CNPJ</option><option value="EMAIL">E-mail</option><option value="PHONE">Celular</option><option value="EVP">Aleatória</option>
        </Select>
      </div>
      <label className="mt-2 flex items-center gap-2 text-sm"><Switch checked={v.autoPix} onChange={(c: boolean) => save({ ...v, autoPix: c })} /> Pix automático: enviar meu saldo liberado para esta chave a cada 30 dias</label>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="ghost" loading={busy === "save"} onClick={() => save()}>Salvar chave Pix</Button>
        <Button loading={busy === "pix"} disabled={!(data.available >= 1) || !data.pixKey} onClick={withdraw}>Sacar {brl(data.available)} por Pix</Button>
      </div>
      {!!data.payouts?.length && (
        <div className="mt-3 space-y-1 text-xs">
          {data.payouts.map((p: any) => <div key={p.id} className="flex justify-between rounded-lg border border-line px-3 py-1.5"><span>{dateTimeBR(p.createdAt)} {p.auto ? "· automático" : ""}</span><span className={p.status === "done" ? "text-ok" : p.status === "error" ? "text-bad" : ""}>{brl(p.amount)} · {p.status === "done" ? "enviado" : p.status === "error" ? `erro: ${p.error}` : "processando"}</span></div>)}
        </div>
      )}
    </Card>
  );
}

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
      <div className="mb-4"><PayoutCard q={q} toast={toast} /></div>
      <WalletCard data={data} toast={toast} reload={reload} />
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="kpi-vivid kpi-green"><div className="flex items-center gap-2 text-sm font-medium opacity-90"><Wallet className="h-4 w-4" /> Total vendido</div><div className="mt-1 text-3xl font-extrabold">{brl(a.total)}</div><div className="text-xs font-semibold opacity-90">{brl(m.total)} este mês</div></div>
        <div className="kpi-vivid kpi-blue"><div className="flex items-center gap-2 text-sm font-medium opacity-90"><Users className="h-4 w-4" /> Vendas ativas</div><div className="mt-1 text-3xl font-extrabold">{data.activeClients}</div><div className="text-xs font-semibold opacity-90">{a.count} pagamentos no total</div></div>
        <div className="kpi-vivid kpi-orange"><div className="flex items-center gap-2 text-sm font-medium opacity-90"><Trophy className="h-4 w-4" /> Comissão acumulada</div><div className="mt-1 text-3xl font-extrabold">{brl(a.commission)}</div><div className="text-xs font-semibold opacity-90">{brl(m.commission)} este mês</div></div>
        <div className="kpi-vivid kpi-pink"><div className="flex items-center gap-2 text-sm font-medium opacity-90"><Clock className="h-4 w-4" /> Comissões no saldo</div><div className="mt-1 text-3xl font-extrabold">{brl(data.pendingCommission)}</div><div className="text-xs font-semibold opacity-90">{data.pendingCount} venda(s)</div></div>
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
