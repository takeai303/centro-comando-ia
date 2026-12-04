"use client";
import { useState } from "react";
import { FileSpreadsheet, MessageCircle, Calculator, Download } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Button, Card, Empty, ErrorBox, Loading, Select, Stat, useApi, useToast } from "@/components/ui";
import { EyeToggle, Money } from "@/components/Money";
import { useSession } from "@/components/SessionProvider";
import { dateTimeBR } from "@/lib/format";
import { exportSheet } from "@/lib/sheet";

/* eslint-disable @typescript-eslint/no-explicit-any */
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

function Bar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs"><span>{label}</span><span className="font-mono text-muted"><Money value={value} /> · {pct}%</span></div>
      <div className="h-2.5 overflow-hidden rounded-full bg-panel-2"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} /></div>
    </div>
  );
}

export default function Page() {
  const session = useSession();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const { data: r, loading, error } = useApi<any>(`/api/contabil?month=${month}&year=${year}`);
  const [busy, setBusy] = useState<string | null>(null);
  const { toast, node } = useToast();
  const name = `relatorio-contabil-${year}-${String(month).padStart(2, "0")}`;

  async function exportFile(format: "xlsx" | "csv") {
    if (!r) return;
    setBusy(format);
    try {
      const rows: Record<string, unknown>[] = r.sales.map((s: any) => ({ Data: dateTimeBR(s.date), Origem: s.origem, "Descrição/Cliente": s.descricao, "Forma de pagamento": s.forma, "Valor bruto": s.bruto, Taxa: s.taxa, "Valor líquido": s.liquido, Vendedor: s.vendedor }));
      rows.push({}, { Data: "TOTAL", "Valor bruto": r.bruto, Taxa: r.taxas, "Valor líquido": r.liquido },
        { Data: "Pix", "Valor bruto": r.pix.value, Origem: `${r.pix.count} vendas` },
        { Data: "Cartão crédito/débito", "Valor bruto": r.cartao.value, Origem: `${r.cartao.count} vendas` },
        { Data: "Outros/boleto", "Valor bruto": r.outros.value, Origem: `${r.outros.count} vendas` },
        { Data: "Vendas aprovadas", Origem: String(r.vendas) });
      await exportSheet(rows, name, format);
    } finally { setBusy(null); }
  }
  async function whatsapp() {
    setBusy("wa");
    try { const x = await apiFetch<any>("/api/contabil/whatsapp", { method: "POST", json: { month, year } }); toast(`Resumo enviado para ${x.to} no WhatsApp.`); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }

  return (
    <>
      {node}
      <PageHeader title="Relatório Contábil" subtitle="Faturamento bruto, taxas, líquido e formas de pagamento do mês (InfinitePay + Asaas)."
        actions={<>
          <Select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="w-36">{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Select>
          <Select value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-24">{Array.from({ length: 6 }, (_, i) => now.getFullYear() - i).map((y) => <option key={y}>{y}</option>)}</Select>
          <EyeToggle />
        </>} />
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : r && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Stat label="Faturamento Bruto" value={<Money value={r.bruto} />} tone="ok" />
            <Stat label="Taxas" value={<Money value={r.taxas} />} tone="warn" />
            <Stat label="Faturamento Líquido" value={<Money value={r.liquido} />} tone="accent" />
            <Stat label="Vendas aprovadas" value={r.vendas} sub={`${MESES[month - 1]}/${year}`} />
          </div>
          <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
            <Card title="Pix x Cartão" icon={<Calculator className="h-4 w-4" />}>
              <div className="space-y-3">
                <Bar label={`Pix (${r.pix.count})`} value={r.pix.value} total={r.bruto} color="#22e58f" />
                <Bar label={`Cartão de Crédito (${r.credito.count})`} value={r.credito.value} total={r.bruto} color="#8b5cf6" />
                <Bar label={`Cartão de Débito (${r.debito.count})`} value={r.debito.value} total={r.bruto} color="#b794ff" />
                {r.outros.count > 0 && <Bar label={`Outros/Boleto (${r.outros.count})`} value={r.outros.value} total={r.bruto} color="#fbbf24" />}
                <div className="border-t border-line pt-3 text-sm">Cartão (crédito + débito): <b className="font-mono"><Money value={r.cartao.value} /></b> em {r.cartao.count} vendas</div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => exportFile("xlsx")} loading={busy === "xlsx"}><FileSpreadsheet className="h-4 w-4" /> Exportar Relatório Contábil (Excel)</Button>
                <Button variant="ghost" onClick={() => exportFile("csv")} loading={busy === "csv"}><Download className="h-4 w-4" /> CSV</Button>
                {session.role !== "contador" && <Button variant="success" onClick={whatsapp} loading={busy === "wa"}><MessageCircle className="h-4 w-4" /> Enviar Resumo por WhatsApp</Button>}
              </div>
              <p className="mt-2 text-[11px] text-muted">Taxas: valor informado pela venda/planilha; quando não houver, usa as taxas cadastradas em Configurações → InfinitePay.</p>
            </Card>
            <Card title={`Vendas de ${MESES[month - 1]}/${year}`}>
              {!r.sales.length ? <Empty>Nenhuma venda aprovada neste mês.</Empty> : (
                <div className="max-h-[480px] overflow-auto">
                  <table className="w-full min-w-[640px] text-sm [&_td]:pr-3 [&_th]:pr-3">
                    <thead className="sticky top-0 bg-panel text-left text-xs uppercase text-muted"><tr><th className="py-2">Data</th><th>Descrição</th><th>Forma</th><th>Bruto</th><th>Taxa</th><th>Líquido</th></tr></thead>
                    <tbody>{r.sales.map((s: any, i: number) => (
                      <tr key={i} className="border-t border-line">
                        <td className="py-1.5 font-mono text-xs">{dateTimeBR(s.date)}</td>
                        <td className="max-w-[200px]"><div className="truncate">{s.descricao || "—"}</div><div className="text-[11px] text-muted">{s.origem}{s.vendedor ? ` · ${s.vendedor}` : ""}</div></td>
                        <td className="text-xs">{s.forma}</td>
                        <td className="font-mono text-xs"><Money value={s.bruto} /></td>
                        <td className="font-mono text-xs text-warn">{s.taxa ? <Money value={s.taxa} /> : "—"}</td>
                        <td className="font-mono text-xs"><Money value={s.liquido} /></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
