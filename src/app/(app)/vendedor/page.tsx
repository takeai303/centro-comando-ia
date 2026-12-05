"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Trophy, Wallet, Receipt, Link2, Copy, Building } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { Button, Card, Empty, ErrorBox, Loading, useApi, useToast } from "@/components/ui";
import { brl, dateTimeBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
function Panel() {
  const sp = useSearchParams();
  const q = sp.get("seller");
  const { data, loading, error } = useApi<any>(`/api/seller/me${q ? `?seller=${q}` : ""}`);
  const { toast, node } = useToast();
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  const m = data.month ?? { total: 0, count: 0, commission: 0, bySource: {} };
  const a = data.all ?? { total: 0, count: 0, commission: 0 };
  return (
    <>
      {node}
      <PageHeader title={`Olá, ${data.seller.name.split(" ")[0]}! 🏆`} subtitle={`Seu código de vendedor: ${data.seller.code} · Comissão de ${data.seller.commissionPct}% · Atualizado em tempo real (Asaas, InfinitePay, Hotmart e PerfectPay).`}
        actions={<Link href="/escritorio"><Button variant="ghost"><Building className="h-4 w-4" /> Escritório Virtual</Button></Link>} />
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="kpi-vivid kpi-green"><div className="flex items-center gap-2 text-sm font-medium opacity-90"><Wallet className="h-4 w-4" /> Total faturado no mês</div><div className="mt-1 text-3xl font-extrabold">{brl(m.total)}</div><div className="text-xs font-semibold opacity-90">{brl(a.total)} no total</div></div>
        <div className="kpi-vivid kpi-blue"><div className="flex items-center gap-2 text-sm font-medium opacity-90"><Receipt className="h-4 w-4" /> Quantidade de vendas</div><div className="mt-1 text-3xl font-extrabold">{m.count}</div><div className="text-xs font-semibold opacity-90">{a.count} no total</div></div>
        <div className="kpi-vivid kpi-orange"><div className="flex items-center gap-2 text-sm font-medium opacity-90"><Trophy className="h-4 w-4" /> Comissão a receber (mês)</div><div className="mt-1 text-3xl font-extrabold">{brl(m.commission)}</div><div className="text-xs font-semibold opacity-90">{data.seller.pixKey ? `Pix: ${data.seller.pixKey}` : "Cadastre sua chave Pix com o gestor"}</div></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Seus links personalizados" icon={<Link2 className="h-4 w-4" />}>
          {!data.links.length ? <Empty>O gestor ainda não cadastrou links de checkout (Configurações → Pagamentos → Plataformas Externas) nem produtos na Vitrine.</Empty> : (
            <div className="space-y-2">
              {data.links.map((l: any) => (
                <div key={l.url} className="flex items-center gap-2 rounded-xl border border-line p-2.5">
                  <div className="min-w-0 flex-1"><b className="block truncate text-sm">{l.name}</b><span className="block truncate font-mono text-[11px] text-muted">{l.url}</span></div>
                  <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(l.url); toast("Link copiado!"); }}><Copy className="h-3.5 w-3.5" /></Button>
                </div>
              ))}
            </div>
          )}
          <p className="mt-2 text-[11px] text-muted">Toda venda feita por esses links (parâmetro <b>src={data.seller.code}</b>) entra automaticamente no seu faturamento.</p>
        </Card>
        <Card title="Suas últimas vendas" icon={<Receipt className="h-4 w-4" />}>
          {!data.recent.length ? <Empty>Nenhuma venda ainda. Bora vender! 🚀</Empty> : (
            <div className="max-h-96 divide-y divide-line overflow-y-auto">
              {data.recent.map((r: any, i: number) => (
                <div key={i} className="flex items-center gap-3 py-2 text-sm">
                  <span className="rounded-md bg-accent/12 px-2 py-0.5 text-[10px] font-bold text-accent">{r.platform}</span>
                  <div className="min-w-0 flex-1"><b className="block truncate">{r.product || "Venda"}</b><span className="text-[11px] text-muted">{r.buyer} · {dateTimeBR(r.at)}</span></div>
                  <div className="text-right"><b>{brl(r.value)}</b><div className="text-[11px] text-ok">+{brl((r.value * (r.pct ?? 0)) / 100)}</div></div>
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
