"use client";
import { RevenueGrowth } from "@/components/RevenueGrowth";
import { useState } from "react";
import {
  Wallet, Plus, Sparkles, Copy, ExternalLink, Send, Trash2, Receipt, Repeat, Link2, FileText, ScrollText, ArrowLeftRight, Users, Undo2, Banknote, RefreshCw,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, BarChart, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Stat, Textarea, useApi, useToast } from "@/components/ui";
import { EyeToggle, Money, SalesSoundControls, useHideValues } from "@/components/Money";
import { brl, cn, dateBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Toast = (t: string, tone?: "ok" | "bad") => void;

const STATUS: Record<string, { label: string; tone: "ok" | "warn" | "bad" | "neutral" | "accent" }> = {
  PENDING: { label: "Pendente", tone: "warn" }, OVERDUE: { label: "Vencida", tone: "bad" }, RECEIVED: { label: "Recebida", tone: "ok" },
  CONFIRMED: { label: "Confirmada", tone: "ok" }, RECEIVED_IN_CASH: { label: "Recebida (dinheiro)", tone: "ok" }, REFUNDED: { label: "Estornada", tone: "neutral" },
  REFUND_REQUESTED: { label: "Estorno solicitado", tone: "neutral" }, ACTIVE: { label: "Ativa", tone: "ok" }, INACTIVE: { label: "Inativa", tone: "neutral" },
  EXPIRED: { label: "Expirada", tone: "neutral" }, SCHEDULED: { label: "Agendada", tone: "warn" }, AUTHORIZED: { label: "Emitida", tone: "ok" },
  PROCESSING_CANCELLATION: { label: "Cancelando", tone: "neutral" }, CANCELED: { label: "Cancelada", tone: "neutral" }, CANCELLED: { label: "Cancelada", tone: "neutral" },
  ERROR: { label: "Erro", tone: "bad" }, SYNCHRONIZED: { label: "Enviada", tone: "accent" }, DONE: { label: "Concluída", tone: "ok" }, BANK_PROCESSING: { label: "Processando", tone: "warn" },
};
const st = (s: string) => <Badge tone={STATUS[s]?.tone ?? "neutral"}>{STATUS[s]?.label ?? s}</Badge>;
const in3days = () => new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);
const today = () => new Date().toISOString().slice(0, 10);
const CYCLES = [["WEEKLY", "Semanal"], ["BIWEEKLY", "Quinzenal"], ["MONTHLY", "Mensal"], ["BIMONTHLY", "Bimestral"], ["QUARTERLY", "Trimestral"], ["SEMIANNUALLY", "Semestral"], ["YEARLY", "Anual"]];

function useAction(toast: Toast) {
  const [busy, setBusy] = useState<string | null>(null);
  async function run(key: string, fn: () => Promise<unknown>, ok: string, after?: () => void) {
    setBusy(key);
    try { await fn(); toast(ok); after?.(); } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  return { busy, run };
}

function CustomerFields({ c, set }: { c: any; set: (c: any) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div><Label>Nome do cliente</Label><Input value={c.name} onChange={(e) => set({ ...c, name: e.target.value })} /></div>
      <div><Label>CPF/CNPJ</Label><Input value={c.cpfCnpj} onChange={(e) => set({ ...c, cpfCnpj: e.target.value })} /></div>
      <div><Label>E-mail</Label><Input type="email" value={c.email} onChange={(e) => set({ ...c, email: e.target.value })} /></div>
      <div><Label>Celular</Label><Input value={c.mobilePhone} onChange={(e) => set({ ...c, mobilePhone: e.target.value })} /></div>
    </div>
  );
}
const emptyCustomer = () => ({ name: "", cpfCnpj: "", email: "", mobilePhone: "" });

// ---------------- Visão geral ----------------
function Overview({ summary }: { summary: ReturnType<typeof useApi<any>> }) {
  if (summary.loading) return <Loading />;
  if (summary.error) return <ErrorBox error={summary.error} />;
  const d = summary.data;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Saldo em conta" value={<Money value={d.balance} />} tone="accent" />
        <Stat label="Recebido no mês" value={<Money value={d.receivedMonth} />} sub={`${d.receivedCount} pagamentos`} tone="ok" />
        <Stat label="Receita do ano" value={<Money value={d.receivedYear} />} sub={d.receivedYearCount !== null ? `${d.receivedYearCount} pagamentos` : "indisponível"} tone="ok" />
        <Stat label="Receita total" value={<Money value={d.receivedAll} />} sub={d.receivedAllCount !== null ? `${d.receivedAllCount} desde o início` : "indisponível"} tone="ok" />
        <Stat label="Pendentes" value={<Money value={d.pendingTotal} />} sub={`${d.pendingCount} cobranças`} tone="warn" />
        <Stat label="Vencidas" value={<Money value={d.overdueTotal} />} sub={`${d.overdueCount} cobranças`} tone="bad" />
      </div>
      {d.growth && <RevenueGrowth data={d.growth} />}
      <Card title="Fluxo de caixa (6 meses)" icon={<Wallet className="h-4 w-4" />}>
        <BarChart data={d.cashflow} height={150} format={brl} series={[{ key: "received", name: "Recebido", color: "#22e58f" }, { key: "expected", name: "A receber (pendente/vencido)", color: "#8b5cf6" }]} />
      </Card>
    </div>
  );
}

// ---------------- Cobranças ----------------
function ChargeDetails({ id, onClose, onChanged, toast }: { id: string; onClose: () => void; onChanged: () => void; toast: Toast }) {
  const { data, error, loading, reload } = useApi<any>(`/api/finance/payments/${id}`);
  const [email, setEmail] = useState("");
  const [nf, setNf] = useState<any>(null);
  const { busy, run } = useAction(toast);
  const copy = (t: string) => { navigator.clipboard.writeText(t); toast("Copiado!"); };
  const p = data?.payment;
  return (
    <Modal open onClose={onClose} title="Detalhes da cobrança" wide>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            <Stat label="Valor" value={<Money value={p.value} />} tone="accent" />
            <Stat label="Vencimento" value={dateBR(p.dueDate)} sub={st(p.status)} />
            <Stat label="Líquido" value={<Money value={p.netValue} />} sub={p.billingType} />
          </div>
          {p.invoiceUrl && (
            <div><Label>Link de pagamento (Pix ou cartão)</Label>
              <div className="flex gap-2"><Input readOnly value={p.invoiceUrl} /><Button variant="ghost" onClick={() => copy(p.invoiceUrl)}><Copy className="h-4 w-4" /></Button><a href={p.invoiceUrl} target="_blank" rel="noreferrer"><Button variant="ghost"><ExternalLink className="h-4 w-4" /></Button></a></div>
            </div>
          )}
          {data.pix && (
            <div className="flex flex-col gap-4 sm:flex-row">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`data:image/png;base64,${data.pix.encodedImage}`} alt="QR Code PIX" className="h-36 w-36 rounded-lg bg-white p-1" />
              <div className="min-w-0 flex-1"><Label>PIX Copia e Cola</Label>
                <Textarea readOnly rows={4} value={data.pix.payload} className="font-mono text-[11px]" />
                <Button size="sm" variant="ghost" className="mt-1" onClick={() => copy(data.pix.payload)}><Copy className="h-3.5 w-3.5" /> Copiar código</Button>
              </div>
            </div>
          )}
          {data.boletoCode && <div><Label>Linha digitável</Label><div className="flex gap-2"><Input readOnly value={data.boletoCode} className="font-mono text-xs" /><Button variant="ghost" onClick={() => copy(data.boletoCode)}><Copy className="h-4 w-4" /></Button></div></div>}
          <div className="border-t border-line pt-3"><Label>Enviar link por e-mail</Label>
            <div className="flex gap-2"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="cliente@email.com" /><Button onClick={() => run("send", () => apiFetch(`/api/finance/payments/${id}`, { method: "POST", json: { email } }), "Link enviado por e-mail.")} loading={busy === "send"} disabled={!email}><Send className="h-4 w-4" /> Enviar</Button></div>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            <Button size="sm" variant="ghost" onClick={() => setNf({ serviceDescription: p.description || "", value: p.value, effectiveDate: today(), municipalServiceName: "", municipalServiceId: "", municipalServiceCode: "", iss: "" })}><FileText className="h-3.5 w-3.5" /> Emitir nota fiscal</Button>
            {["PENDING", "OVERDUE"].includes(p.status) && <>
              <Button size="sm" variant="success" loading={busy === "cash"} onClick={() => confirm("Confirmar recebimento em dinheiro?") && run("cash", () => apiFetch("/api/finance/x/cash", { method: "POST", json: { id, value: p.value, date: today() } }), "Recebimento em dinheiro registrado.", () => { reload(); onChanged(); })}><Banknote className="h-3.5 w-3.5" /> Recebido em dinheiro</Button>
              <Button size="sm" variant="danger" loading={busy === "del"} onClick={() => confirm("Cancelar esta cobrança no Asaas?") && run("del", () => apiFetch(`/api/finance/payments/${id}`, { method: "DELETE" }), "Cobrança cancelada.", () => { onChanged(); onClose(); })}><Trash2 className="h-3.5 w-3.5" /> Cancelar</Button>
            </>}
            {["RECEIVED", "CONFIRMED"].includes(p.status) && <Button size="sm" variant="danger" loading={busy === "refund"} onClick={() => confirm("Estornar este pagamento? O valor volta para o cliente.") && run("refund", () => apiFetch("/api/finance/x/refund", { method: "POST", json: { id } }), "Estorno solicitado.", () => { reload(); onChanged(); })}><Undo2 className="h-3.5 w-3.5" /> Estornar</Button>}
          </div>
          {nf && <InvoiceForm initial={nf} payment={id} onDone={() => setNf(null)} toast={toast} />}
        </div>
      )}
    </Modal>
  );
}

function NewCharge({ onCreated, toast }: { onCreated: (id: string) => void; toast: Toast }) {
  const [c, setC] = useState(emptyCustomer());
  const [f, setF] = useState({ billingType: "PIX", value: "", dueDate: in3days(), description: "", sendEmail: true, installmentCount: "1", discountValue: "", interestPercent: "", finePercent: "" });
  const [adv, setAdv] = useState(false);
  const [aiText, setAiText] = useState("");
  const { busy, run } = useAction(toast);
  return (
    <div className="space-y-4">
      <Card title="Nova cobrança" icon={<Plus className="h-4 w-4" />}>
        <CustomerFields c={c} set={setC} />
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><Label>Forma</Label><Select value={f.billingType} onChange={(e) => setF({ ...f, billingType: e.target.value })}><option value="PIX">Pix</option><option value="CREDIT_CARD">Cartão de crédito</option></Select></div>
          <div><Label>Valor total (R$)</Label><Input type="number" step="0.01" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></div>
          <div><Label>Vencimento</Label><Input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></div>
          <div><Label>Descrição</Label><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        </div>
        <button type="button" onClick={() => setAdv(!adv)} className="mt-3 text-xs text-accent hover:underline">{adv ? "− menos opções" : "+ parcelamento, desconto, juros e multa"}</button>
        {adv && (
          <div className="mt-2 grid gap-3 sm:grid-cols-4">
            <div><Label>Parcelas</Label><Select value={f.installmentCount} onChange={(e) => setF({ ...f, installmentCount: e.target.value })}>{Array.from({ length: 21 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 1 ? "À vista" : `${n}x`}</option>)}</Select></div>
            <div><Label>Desconto (R$)</Label><Input type="number" step="0.01" value={f.discountValue} onChange={(e) => setF({ ...f, discountValue: e.target.value })} /></div>
            <div><Label>Juros ao mês (%)</Label><Input type="number" step="0.1" value={f.interestPercent} onChange={(e) => setF({ ...f, interestPercent: e.target.value })} /></div>
            <div><Label>Multa (%)</Label><Input type="number" step="0.1" value={f.finePercent} onChange={(e) => setF({ ...f, finePercent: e.target.value })} /></div>
          </div>
        )}
        <label className="mt-3 flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={f.sendEmail} onChange={(e) => setF({ ...f, sendEmail: e.target.checked })} /> Enviar link de pagamento por e-mail automaticamente</label>
        <Button className="mt-3" loading={busy === "c"} onClick={() => run("c", async () => {
          const r = await apiFetch<any>("/api/finance/charges", { method: "POST", json: { customer: c, ...f, value: Number(f.value) } });
          onCreated(r.payment.id);
        }, "Cobrança criada.")}><Receipt className="h-4 w-4" /> Gerar cobrança</Button>
      </Card>
      <Card title="Cobrança via IA" icon={<Sparkles className="h-4 w-4" />}>
        <Textarea rows={3} value={aiText} onChange={(e) => setAiText(e.target.value)} placeholder='Ex.: "Cobrar R$ 450 da Maria Souza, CPF 123.456.789-00, maria@email.com, PIX, vence sexta, referente à consultoria"' />
        <Button className="mt-2" loading={busy === "ai"} disabled={!aiText} onClick={() => run("ai", () => apiFetch("/api/finance/ai", { method: "POST", json: { text: aiText } }), "A IA criou a cobrança.", () => setAiText(""))}><Sparkles className="h-4 w-4" /> Criar cobrança com IA</Button>
      </Card>
    </div>
  );
}

function Charges({ toast, refresh }: { toast: Toast; refresh: () => void }) {
  const [status, setStatus] = useState("PENDING");
  const [v, setV] = useState(0);
  const list = useApi<any>(`/api/finance/payments?status=${status === "ALL" ? "" : status}&v=${v}`);
  const [detail, setDetail] = useState<string | null>(null);
  const changed = () => { setV(v + 1); refresh(); };
  return (
    <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
      <Card title="Cobranças" icon={<Receipt className="h-4 w-4" />} actions={
        <div className="flex flex-wrap gap-1">{["PENDING", "OVERDUE", "RECEIVED", "CONFIRMED", "ALL"].map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={cn("rounded-md border px-2 py-1 text-xs", status === s ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted")}>{s === "ALL" ? "Todas" : STATUS[s].label}</button>
        ))}</div>
      }>
        {list.loading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : !list.data?.data?.length ? <Empty>Nenhuma cobrança.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Vencimento</th><th>Descrição</th><th>Forma</th><th>Valor</th><th>Status</th></tr></thead>
              <tbody>{list.data.data.map((p: any) => (
                <tr key={p.id} onClick={() => setDetail(p.id)} className="cursor-pointer border-t border-line hover:bg-panel-2/50">
                  <td className="py-2 font-mono text-xs">{dateBR(p.dueDate)}</td>
                  <td className="max-w-xs truncate">{p.description || p.id}{p.installmentNumber ? ` (${p.installmentNumber}ª parc.)` : ""}</td>
                  <td><Badge>{p.billingType}</Badge></td>
                  <td className="font-mono"><Money value={p.value} /></td>
                  <td>{st(p.status)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
      <NewCharge toast={toast} onCreated={(id) => { changed(); setDetail(id); }} />
      {detail && <ChargeDetails id={detail} onClose={() => setDetail(null)} onChanged={changed} toast={toast} />}
    </div>
  );
}

// ---------------- Assinaturas ----------------
function Subscriptions({ toast }: { toast: Toast }) {
  const list = useApi<any[]>("/api/finance/x/subscriptions");
  const [c, setC] = useState(emptyCustomer());
  const [f, setF] = useState({ billingType: "PIX", value: "", nextDueDate: in3days(), cycle: "MONTHLY", description: "" });
  const { busy, run } = useAction(toast);
  return (
    <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
      <Card title="Assinaturas (cobrança recorrente)" icon={<Repeat className="h-4 w-4" />}>
        {list.loading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : !list.data?.length ? <Empty>Nenhuma assinatura.</Empty> : (
          <ul className="space-y-2">{list.data.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-bg/40 p-2.5 text-sm">
              <div className="min-w-0 flex-1"><div className="truncate font-medium">{s.description || s.id}</div><div className="text-xs text-muted">{CYCLES.find((x) => x[0] === s.cycle)?.[1]} · próximo vencimento {dateBR(s.nextDueDate)} · {s.billingType}</div></div>
              <b className="font-mono"><Money value={s.value} /></b>{st(s.status)}
              {s.status === "ACTIVE" && <Button size="sm" variant="danger" loading={busy === s.id} onClick={() => confirm("Cancelar esta assinatura?") && run(s.id, () => apiFetch("/api/finance/x/cancelSubscription", { method: "POST", json: { id: s.id } }), "Assinatura cancelada.", list.reload)}><Trash2 className="h-3.5 w-3.5" /></Button>}
            </li>
          ))}</ul>
        )}
      </Card>
      <Card title="Nova assinatura" icon={<Plus className="h-4 w-4" />}>
        <CustomerFields c={c} set={setC} />
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><Label>Forma</Label><Select value={f.billingType} onChange={(e) => setF({ ...f, billingType: e.target.value })}><option value="PIX">Pix Automático</option><option value="CREDIT_CARD">Cartão de crédito</option></Select></div>
          <div><Label>Valor (R$)</Label><Input type="number" step="0.01" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></div>
          <div><Label>Ciclo</Label><Select value={f.cycle} onChange={(e) => setF({ ...f, cycle: e.target.value })}>{CYCLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></div>
          <div><Label>1º vencimento</Label><Input type="date" value={f.nextDueDate} onChange={(e) => setF({ ...f, nextDueDate: e.target.value })} /></div>
          <div className="sm:col-span-2"><Label>Descrição</Label><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Plano mensal de manutenção" /></div>
        </div>
        <Button className="mt-3" loading={busy === "new"} onClick={() => run("new", () => apiFetch("/api/finance/x/subscription", { method: "POST", json: { customer: c, ...f } }), "Assinatura criada.", list.reload)}><Repeat className="h-4 w-4" /> Criar assinatura</Button>
      </Card>
    </div>
  );
}

// ---------------- Links de pagamento ----------------
function PaymentLinks({ toast }: { toast: Toast }) {
  const list = useApi<any[]>("/api/finance/x/links");
  const [f, setF] = useState({ name: "", description: "", value: "", billingType: "PIX", chargeType: "DETACHED", maxInstallmentCount: "12", subscriptionCycle: "MONTHLY", dueDateLimitDays: "3" });
  const { busy, run } = useAction(toast);
  return (
    <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
      <Card title="Links de pagamento" icon={<Link2 className="h-4 w-4" />}>
        {list.loading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : !list.data?.length ? <Empty>Nenhum link criado.</Empty> : (
          <ul className="space-y-2">{list.data.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-bg/40 p-2.5 text-sm">
              <div className="min-w-0 flex-1"><div className="truncate font-medium">{l.name}</div><div className="truncate text-xs text-muted">{l.url}</div></div>
              {l.value ? <b className="font-mono"><Money value={l.value} /></b> : <Badge>valor livre</Badge>}
              {st(l.active === false ? "INACTIVE" : "ACTIVE")}
              <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(l.url); toast("Link copiado!"); }}><Copy className="h-3.5 w-3.5" /></Button>
              <Button size="sm" variant="danger" loading={busy === l.id} onClick={() => confirm("Remover este link?") && run(l.id, () => apiFetch("/api/finance/x/deleteLink", { method: "POST", json: { id: l.id } }), "Link removido.", list.reload)}><Trash2 className="h-3.5 w-3.5" /></Button>
            </li>
          ))}</ul>
        )}
      </Card>
      <Card title="Novo link" icon={<Plus className="h-4 w-4" />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Label>Nome</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Avaliação odontológica" /></div>
          <div><Label hint="(vazio = cliente digita)">Valor (R$)</Label><Input type="number" step="0.01" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></div>
          <div><Label>Forma</Label><Select value={f.billingType} onChange={(e) => setF({ ...f, billingType: e.target.value })}><option value="PIX">Pix</option><option value="CREDIT_CARD">Cartão de crédito</option></Select></div>
          <div><Label>Tipo</Label><Select value={f.chargeType} onChange={(e) => setF({ ...f, chargeType: e.target.value })}><option value="DETACHED">Avulso</option><option value="INSTALLMENT">Parcelado</option><option value="RECURRENT">Recorrente</option></Select></div>
          {f.chargeType === "INSTALLMENT" && <div><Label>Máx. parcelas</Label><Input type="number" value={f.maxInstallmentCount} onChange={(e) => setF({ ...f, maxInstallmentCount: e.target.value })} /></div>}
          {f.chargeType === "RECURRENT" && <div><Label>Ciclo</Label><Select value={f.subscriptionCycle} onChange={(e) => setF({ ...f, subscriptionCycle: e.target.value })}>{CYCLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></div>}
          <div><Label>Dias para pagar</Label><Input type="number" value={f.dueDateLimitDays} onChange={(e) => setF({ ...f, dueDateLimitDays: e.target.value })} /></div>
          <div className="sm:col-span-2"><Label>Descrição</Label><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        </div>
        <Button className="mt-3" loading={busy === "new"} disabled={!f.name} onClick={() => run("new", () => apiFetch("/api/finance/x/link", { method: "POST", json: { ...f, maxInstallmentCount: Number(f.maxInstallmentCount), dueDateLimitDays: Number(f.dueDateLimitDays) } }), "Link criado.", list.reload)}><Link2 className="h-4 w-4" /> Criar link</Button>
      </Card>
    </div>
  );
}

// ---------------- Notas fiscais ----------------
function InvoiceForm({ initial, payment, onDone, toast }: { initial: any; payment?: string; onDone: () => void; toast: Toast }) {
  const [f, setF] = useState<any>(initial);
  const [c, setC] = useState(emptyCustomer());
  const [q, setQ] = useState("");
  const [services, setServices] = useState<any[] | null>(null);
  const { busy, run } = useAction(toast);
  async function search() {
    try { setServices(await apiFetch<any[]>(`/api/finance/x/municipal?q=${encodeURIComponent(q)}`)); } catch (e) { toast((e as Error).message, "bad"); }
  }
  return (
    <div className="space-y-3 rounded-lg border border-accent/30 bg-accent/5 p-3">
      <b className="text-sm">Emitir nota fiscal de serviço (NFS-e)</b>
      {!payment && <CustomerFields c={c} set={setC} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><Label>Descrição do serviço</Label><Textarea rows={2} value={f.serviceDescription} onChange={(e) => setF({ ...f, serviceDescription: e.target.value })} /></div>
        <div><Label>Valor (R$)</Label><Input type="number" step="0.01" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></div>
        <div><Label>Data de emissão</Label><Input type="date" value={f.effectiveDate} onChange={(e) => setF({ ...f, effectiveDate: e.target.value })} /></div>
        <div className="sm:col-span-2">
          <Label>Serviço municipal</Label>
          <div className="flex gap-2"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar (ex.: odontologia, consultoria)" /><Button variant="ghost" onClick={search}>Buscar</Button></div>
          {services && (services.length ? (
            <Select className="mt-2" value={f.municipalServiceId} onChange={(e) => { const s = services.find((x) => x.id === e.target.value); setF({ ...f, municipalServiceId: e.target.value, municipalServiceName: s?.description ?? "", iss: s?.issTax ?? f.iss }); }}>
              <option value="">Escolha…</option>{services.map((s) => <option key={s.id} value={s.id}>{s.description}</option>)}
            </Select>
          ) : <p className="mt-1 text-xs text-muted">Sua prefeitura não lista serviços pela API: preencha código e nome abaixo.</p>)}
        </div>
        {!f.municipalServiceId && <>
          <div><Label>Código do serviço</Label><Input value={f.municipalServiceCode} onChange={(e) => setF({ ...f, municipalServiceCode: e.target.value })} placeholder="ex.: 4.12" /></div>
          <div><Label>Nome do serviço</Label><Input value={f.municipalServiceName} onChange={(e) => setF({ ...f, municipalServiceName: e.target.value })} /></div>
        </>}
        <div><Label>ISS (%)</Label><Input type="number" step="0.01" value={f.iss} onChange={(e) => setF({ ...f, iss: e.target.value })} /></div>
        <div><Label>Observações</Label><Input value={f.observations ?? ""} onChange={(e) => setF({ ...f, observations: e.target.value })} /></div>
      </div>
      <div className="flex gap-2">
        <Button loading={busy === "nf"} onClick={() => run("nf", () => apiFetch("/api/finance/x/invoice", { method: "POST", json: { ...f, ...(payment ? { payment } : { customer: c }) } }), "Nota fiscal agendada. Ela é emitida na data escolhida.", onDone)}><FileText className="h-4 w-4" /> Agendar emissão</Button>
        <Button variant="ghost" onClick={onDone}>Cancelar</Button>
      </div>
    </div>
  );
}

// Nota fiscal automática: a cada pagamento confirmado, a NFS-e é emitida sozinha
function AutoInvoice({ toast }: { toast: Toast }) {
  const cur = useApi<any>("/api/finance/nf-auto");
  const [f, setF] = useState<any>(null);
  const [q, setQ] = useState("");
  const [services, setServices] = useState<any[] | null>(null);
  const { busy, run } = useAction(toast);
  const v = f ?? cur.data ?? { on: false, serviceId: "", serviceCode: "", serviceName: "", iss: "" };
  const set = (x: any) => setF({ ...v, ...x });
  async function search() {
    try { setServices(await apiFetch<any[]>(`/api/finance/x/municipal?q=${encodeURIComponent(q)}`)); } catch (e) { toast((e as Error).message, "bad"); }
  }
  return (
    <Card title="🧾 Nota fiscal automática" icon={<FileText className="h-4 w-4" />}>
      <p className="mb-3 text-sm text-muted">Ligada, toda cobrança paga no Asaas (planos, sites, produtos da vitrine) gera a nota fiscal de serviço sozinha, no mesmo dia, e a IA envia o PDF para o cliente no WhatsApp e no e-mail. Se você não escolher o serviço, usamos “licenciamento de software” (código 1.05).</p>
      <label className="mb-3 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={Boolean(v.on)} onChange={(e) => set({ on: e.target.checked })} /> Emitir nota fiscal automaticamente</label>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label>Serviço municipal da nota</Label>
          <div className="flex gap-2"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar (ex.: software, licenciamento, consultoria)" /><Button variant="ghost" onClick={search}>Buscar</Button></div>
          {services && (services.length ? (
            <Select className="mt-2" value={v.serviceId} onChange={(e) => { const s = services.find((x) => x.id === e.target.value); set({ serviceId: e.target.value, serviceName: s?.description ?? "", iss: s?.issTax ?? v.iss }); }}>
              <option value="">Escolha…</option>{services.map((s) => <option key={s.id} value={s.id}>{s.description}</option>)}
            </Select>
          ) : <p className="mt-1 text-xs text-muted">Sua prefeitura não lista serviços pela API: preencha código e nome abaixo.</p>)}
          {v.serviceName && <p className="mt-1 text-xs text-ok">Serviço escolhido: <b>{v.serviceName}</b></p>}
        </div>
        {!v.serviceId && <>
          <div><Label>Código do serviço</Label><Input value={v.serviceCode} onChange={(e) => set({ serviceCode: e.target.value })} placeholder="ex.: 1.05" /></div>
          <div><Label>Nome do serviço</Label><Input value={v.serviceName} onChange={(e) => set({ serviceName: e.target.value })} /></div>
        </>}
        <div><Label>ISS (%)</Label><Input type="number" step="0.01" value={v.iss} onChange={(e) => set({ iss: e.target.value })} /></div>
      </div>
      <Button className="mt-3" loading={busy === "nfauto"} onClick={() => run("nfauto", () => apiFetch("/api/finance/nf-auto", { method: "POST", json: v }), v.on ? "Pronto! As próximas cobranças pagas geram nota fiscal sozinhas." : "Emissão automática desligada.", () => { setF(null); cur.reload(); })}>Salvar</Button>
    </Card>
  );
}

function Invoices({ toast }: { toast: Toast }) {
  const [status, setStatus] = useState("");
  const list = useApi<any[]>(`/api/finance/x/invoices?status=${status}`);
  const fiscal = useApi<any>("/api/finance/x/fiscal");
  const [form, setForm] = useState(false);
  const { busy, run } = useAction(toast);
  return (
    <div className="space-y-4">
      {fiscal.data && !fiscal.data.info && <ErrorBox error="Sua conta Asaas ainda não tem configuração fiscal. Configure em Asaas > Notas Fiscais antes de emitir NFS-e." />}
      <AutoInvoice toast={toast} />
      <Card title="Notas fiscais de serviço" icon={<FileText className="h-4 w-4" />} actions={<>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto py-1 text-xs"><option value="">Todas</option><option value="SCHEDULED">Agendadas</option><option value="AUTHORIZED">Emitidas</option><option value="CANCELED">Canceladas</option><option value="ERROR">Com erro</option></Select>
        <Button size="sm" onClick={() => setForm(!form)}><Plus className="h-3.5 w-3.5" /> Nota avulsa</Button>
      </>}>
        {form && <div className="mb-4"><InvoiceForm initial={{ serviceDescription: "", value: "", effectiveDate: today(), municipalServiceName: "", municipalServiceId: "", municipalServiceCode: "", iss: "" }} onDone={() => { setForm(false); list.reload(); }} toast={toast} /></div>}
        <p className="mb-3 text-xs text-muted">Dica: para emitir a nota de uma cobrança, abra a cobrança e clique em “Emitir nota fiscal”.</p>
        {list.loading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : !list.data?.length ? <Empty>Nenhuma nota fiscal.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Data</th><th>Nº</th><th>Serviço</th><th>Valor</th><th>Status</th><th /></tr></thead>
              <tbody>{list.data.map((n) => (
                <tr key={n.id} className="border-t border-line">
                  <td className="py-2 font-mono text-xs">{dateBR(n.effectiveDate)}</td>
                  <td className="font-mono text-xs">{n.number ?? "—"}</td>
                  <td className="max-w-xs truncate">{n.serviceDescription}</td>
                  <td className="font-mono"><Money value={n.value} /></td>
                  <td>{st(n.status)}{n.statusDescription && <div className="text-[10px] text-bad">{n.statusDescription}</div>}</td>
                  <td><div className="flex justify-end gap-1">
                    {n.pdfUrl && <a href={n.pdfUrl} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost">PDF</Button></a>}
                    {n.xmlUrl && <a href={n.xmlUrl} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost">XML</Button></a>}
                    {n.status === "SCHEDULED" && <Button size="sm" loading={busy === n.id + "a"} onClick={() => run(n.id + "a", () => apiFetch("/api/finance/x/authorizeInvoice", { method: "POST", json: { id: n.id } }), "Emissão antecipada solicitada.", list.reload)}>Emitir agora</Button>}
                    {["SCHEDULED", "AUTHORIZED", "ERROR"].includes(n.status) && <Button size="sm" variant="danger" loading={busy === n.id + "c"} onClick={() => confirm("Cancelar esta nota fiscal?") && run(n.id + "c", () => apiFetch("/api/finance/x/cancelInvoice", { method: "POST", json: { id: n.id } }), "Cancelamento solicitado.", list.reload)}><Trash2 className="h-3.5 w-3.5" /></Button>}
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

// ---------------- Extrato ----------------
function Statement() {
  const [start, setStart] = useState(new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10));
  const [end, setEnd] = useState(today());
  const list = useApi<any[]>(`/api/finance/x/statement?start=${start}&end=${end}`);
  return (
    <Card title="Extrato" icon={<ScrollText className="h-4 w-4" />} actions={<div className="flex gap-1"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="w-auto py-1 text-xs" /><Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="w-auto py-1 text-xs" /></div>}>
      {list.loading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : !list.data?.length ? <Empty>Sem movimentações no período.</Empty> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Data</th><th>Descrição</th><th className="text-right">Valor</th><th className="text-right">Saldo</th></tr></thead>
            <tbody>{list.data.map((t) => (
              <tr key={t.id} className="border-t border-line">
                <td className="py-2 font-mono text-xs">{dateBR(t.date)}</td>
                <td className="max-w-md truncate">{t.description}</td>
                <td className={cn("text-right font-mono", t.value < 0 ? "text-bad" : "text-ok")}><Money value={t.value} /></td>
                <td className="text-right font-mono text-muted"><Money value={t.balance} /></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

// ---------------- Transferências PIX ----------------
function Transfers({ toast }: { toast: Toast }) {
  const list = useApi<any[]>("/api/finance/x/transfers");
  const [f, setF] = useState({ value: "", pixAddressKey: "", pixAddressKeyType: "CPF", description: "" });
  const { busy, run } = useAction(toast);
  return (
    <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
      <Card title="Transferências" icon={<ArrowLeftRight className="h-4 w-4" />}>
        {list.loading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : !list.data?.length ? <Empty>Nenhuma transferência.</Empty> : (
          <ul className="space-y-2">{list.data.map((t) => (
            <li key={t.id} className="flex items-center gap-2 rounded-lg border border-line bg-bg/40 p-2.5 text-sm">
              <div className="min-w-0 flex-1"><div className="truncate">{t.description || t.bankAccount?.ownerName || t.pixAddressKey || "Transferência"}</div><div className="text-xs text-muted">{dateBR(t.dateCreated)} · {t.operationType}</div></div>
              <b className="font-mono"><Money value={t.value} /></b>{st(t.status)}
            </li>
          ))}</ul>
        )}
      </Card>
      <Card title="Nova transferência PIX" icon={<Send className="h-4 w-4" />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label>Valor (R$)</Label><Input type="number" step="0.01" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></div>
          <div><Label>Tipo de chave</Label><Select value={f.pixAddressKeyType} onChange={(e) => setF({ ...f, pixAddressKeyType: e.target.value })}><option value="CPF">CPF</option><option value="CNPJ">CNPJ</option><option value="EMAIL">E-mail</option><option value="PHONE">Telefone</option><option value="EVP">Aleatória</option></Select></div>
          <div className="sm:col-span-2"><Label>Chave PIX</Label><Input value={f.pixAddressKey} onChange={(e) => setF({ ...f, pixAddressKey: e.target.value })} /></div>
          <div className="sm:col-span-2"><Label>Descrição</Label><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        </div>
        <p className="mt-2 text-[11px] text-muted">O Asaas pode exigir autorização da transferência (token/SMS ou IP autorizado) nas configurações de segurança da sua conta.</p>
        <Button className="mt-3" variant="danger" loading={busy === "t"} disabled={!f.value || !f.pixAddressKey}
          onClick={() => confirm(`Transferir ${brl(Number(f.value))} para a chave ${f.pixAddressKey}? Essa ação movimenta dinheiro de verdade.`) && run("t", () => apiFetch("/api/finance/x/transfer", { method: "POST", json: { ...f, confirm: true } }), "Transferência solicitada.", () => { setF({ ...f, value: "", pixAddressKey: "" }); list.reload(); })}>
          <Send className="h-4 w-4" /> Transferir
        </Button>
      </Card>
    </div>
  );
}

// ---------------- Clientes ----------------
function Customers({ toast }: { toast: Toast }) {
  const [q, setQ] = useState("");
  const list = useApi<any[]>(`/api/finance/x/customers?q=${encodeURIComponent(q)}`);
  const { busy, run } = useAction(toast);
  return (
    <Card title="Clientes no Asaas" icon={<Users className="h-4 w-4" />} actions={<Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nome…" className="w-48 py-1 text-xs" />}>
      {list.loading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : !list.data?.length ? <Empty>Nenhum cliente.</Empty> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Nome</th><th>CPF/CNPJ</th><th>E-mail</th><th>Celular</th><th /></tr></thead>
            <tbody>{list.data.map((c) => (
              <tr key={c.id} className="border-t border-line">
                <td className="py-2">{c.name}</td><td className="font-mono text-xs">{c.cpfCnpj}</td><td className="text-muted">{c.email}</td><td className="font-mono text-xs">{c.mobilePhone}</td>
                <td className="text-right"><Button size="sm" variant="danger" loading={busy === c.id} onClick={() => confirm(`Remover ${c.name}?`) && run(c.id, () => apiFetch("/api/finance/x/deleteCustomer", { method: "POST", json: { id: c.id } }), "Cliente removido.", list.reload)}><Trash2 className="h-3.5 w-3.5" /></Button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

const TABS = [
  { id: "overview", label: "Visão geral", icon: Wallet }, { id: "charges", label: "Cobranças", icon: Receipt }, { id: "subs", label: "Assinaturas", icon: Repeat },
  { id: "links", label: "Links", icon: Link2 }, { id: "nf", label: "Notas fiscais", icon: FileText }, { id: "statement", label: "Extrato", icon: ScrollText },
  { id: "transfers", label: "Transferências", icon: ArrowLeftRight }, { id: "customers", label: "Clientes", icon: Users },
] as const;

export default function Page() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("overview");
  const summary = useApi<any>("/api/finance/summary");
  const { toast, node } = useToast();
  useHideValues();
  return (
    <>
      {node}
      <PageHeader title="Financeiro · Asaas" subtitle="Saldo, receitas, cobranças, assinaturas, links, notas fiscais, extrato e transferências."
        actions={<><EyeToggle /><SalesSoundControls /><Button variant="ghost" onClick={summary.reload}><RefreshCw className="h-4 w-4" /></Button></>} />
      <div className="mb-4 grid grid-cols-4 gap-1.5 md:-mx-1 md:flex md:gap-1 md:overflow-x-auto md:px-1 md:pb-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)} className={cn("flex min-w-0 shrink-0 flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[10.5px] leading-tight md:flex-row md:gap-1.5 md:px-3 md:py-1.5 md:text-sm", tab === id ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted hover:text-ink")}>
            <Icon className="h-4 w-4 shrink-0" /> <span className="max-w-full truncate">{label}</span>
          </button>
        ))}
      </div>
      {tab === "overview" && <Overview summary={summary} />}
      {tab === "charges" && <Charges toast={toast} refresh={summary.reload} />}
      {tab === "subs" && <Subscriptions toast={toast} />}
      {tab === "links" && <PaymentLinks toast={toast} />}
      {tab === "nf" && <Invoices toast={toast} />}
      {tab === "statement" && <Statement />}
      {tab === "transfers" && <Transfers toast={toast} />}
      {tab === "customers" && <Customers toast={toast} />}
    </>
  );
}
