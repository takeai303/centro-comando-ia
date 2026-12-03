"use client";
import { useState } from "react";
import { Wallet, Plus, Sparkles, Copy, ExternalLink, Send, Trash2, Receipt } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, BarChart, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Stat, Textarea, useApi, useToast } from "@/components/ui";
import { brl, dateBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */

const STATUS: Record<string, { label: string; tone: "ok" | "warn" | "bad" | "neutral" | "accent" }> = {
  PENDING: { label: "Pendente", tone: "warn" },
  OVERDUE: { label: "Vencida", tone: "bad" },
  RECEIVED: { label: "Recebida", tone: "ok" },
  CONFIRMED: { label: "Confirmada", tone: "ok" },
  RECEIVED_IN_CASH: { label: "Recebida (dinheiro)", tone: "ok" },
  REFUNDED: { label: "Estornada", tone: "neutral" },
};

const in3days = () => new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);

function ChargeDetails({ id, onClose, onChanged, toast }: { id: string; onClose: () => void; onChanged: () => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const { data, error, loading } = useApi<any>(`/api/finance/payments/${id}`);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const copy = (t: string) => { navigator.clipboard.writeText(t); toast("Copiado!"); };
  async function send() {
    setBusy("send");
    try { await apiFetch(`/api/finance/payments/${id}`, { method: "POST", json: { email } }); toast("Link enviado por e-mail."); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function cancel() {
    if (!confirm("Cancelar esta cobrança no Asaas?")) return;
    setBusy("cancel");
    try { await apiFetch(`/api/finance/payments/${id}`, { method: "DELETE" }); toast("Cobrança cancelada."); onChanged(); onClose(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  return (
    <Modal open onClose={onClose} title="Detalhes da cobrança">
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Valor" value={brl(data.payment.value)} tone="accent" />
            <Stat label="Vencimento" value={dateBR(data.payment.dueDate)} sub={<Badge tone={STATUS[data.payment.status]?.tone ?? "neutral"}>{STATUS[data.payment.status]?.label ?? data.payment.status}</Badge>} />
          </div>
          {data.payment.invoiceUrl && (
            <div><Label>Link de pagamento (PIX, boleto ou cartão)</Label>
              <div className="flex gap-2"><Input readOnly value={data.payment.invoiceUrl} /><Button variant="ghost" onClick={() => copy(data.payment.invoiceUrl)}><Copy className="h-4 w-4" /></Button><a href={data.payment.invoiceUrl} target="_blank" rel="noreferrer"><Button variant="ghost"><ExternalLink className="h-4 w-4" /></Button></a></div>
            </div>
          )}
          {data.pix && (
            <div className="flex gap-4">
              <img src={`data:image/png;base64,${data.pix.encodedImage}`} alt="QR Code PIX" className="h-36 w-36 rounded-lg bg-white p-1" />
              <div className="min-w-0 flex-1"><Label>PIX Copia e Cola</Label>
                <Textarea readOnly rows={4} value={data.pix.payload} className="font-mono text-[11px]" />
                <Button size="sm" variant="ghost" className="mt-1" onClick={() => copy(data.pix.payload)}><Copy className="h-3.5 w-3.5" /> Copiar código</Button>
              </div>
            </div>
          )}
          {data.boletoCode && (
            <div><Label>Linha digitável</Label><div className="flex gap-2"><Input readOnly value={data.boletoCode} className="font-mono text-xs" /><Button variant="ghost" onClick={() => copy(data.boletoCode)}><Copy className="h-4 w-4" /></Button></div></div>
          )}
          <div className="border-t border-line pt-3"><Label>Enviar link por e-mail</Label>
            <div className="flex gap-2"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="cliente@email.com" /><Button onClick={send} loading={busy === "send"} disabled={!email}><Send className="h-4 w-4" /> Enviar</Button></div>
          </div>
          {["PENDING", "OVERDUE"].includes(data.payment.status) && <Button variant="danger" size="sm" onClick={cancel} loading={busy === "cancel"}><Trash2 className="h-3.5 w-3.5" /> Cancelar cobrança</Button>}
        </div>
      )}
    </Modal>
  );
}

function NewCharge({ onCreated, toast }: { onCreated: (id: string) => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const [f, setF] = useState({ name: "", cpfCnpj: "", email: "", mobilePhone: "", billingType: "PIX", value: "", dueDate: in3days(), description: "", sendEmail: true });
  const [busy, setBusy] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  async function create() {
    setBusy(true);
    try {
      const r = await apiFetch<any>("/api/finance/charges", { method: "POST", json: { customer: { name: f.name, cpfCnpj: f.cpfCnpj, email: f.email, mobilePhone: f.mobilePhone }, billingType: f.billingType, value: Number(f.value), dueDate: f.dueDate, description: f.description, sendEmail: f.sendEmail } });
      toast(`Cobrança criada${r.emailed ? " e enviada por e-mail" : ""}.`);
      onCreated(r.payment.id);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  async function ai() {
    setAiBusy(true);
    try { await apiFetch("/api/finance/ai", { method: "POST", json: { text: aiText } }); toast("A IA preparou a cobrança. Aprove em 'Para Aprovar'."); setAiText(""); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setAiBusy(false); }
  }
  return (
    <div className="space-y-4">
      <Card title="Nova cobrança" icon={<Plus className="h-4 w-4" />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label>Nome do cliente</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div><Label>CPF/CNPJ</Label><Input value={f.cpfCnpj} onChange={(e) => setF({ ...f, cpfCnpj: e.target.value })} /></div>
          <div><Label>E-mail</Label><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
          <div><Label>Celular</Label><Input value={f.mobilePhone} onChange={(e) => setF({ ...f, mobilePhone: e.target.value })} /></div>
          <div><Label>Forma</Label><Select value={f.billingType} onChange={(e) => setF({ ...f, billingType: e.target.value })}><option value="PIX">PIX</option><option value="BOLETO">Boleto</option><option value="CREDIT_CARD">Link de Cartão</option><option value="UNDEFINED">Cliente escolhe</option></Select></div>
          <div><Label>Valor (R$)</Label><Input type="number" step="0.01" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></div>
          <div><Label>Vencimento</Label><Input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></div>
          <div><Label>Descrição</Label><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={f.sendEmail} onChange={(e) => setF({ ...f, sendEmail: e.target.checked })} /> Enviar link de pagamento por e-mail automaticamente</label>
        <Button className="mt-3" onClick={create} loading={busy}><Receipt className="h-4 w-4" /> Gerar cobrança</Button>
      </Card>
      <Card title="Cobrança via IA" icon={<Sparkles className="h-4 w-4" />}>
        <Textarea rows={3} value={aiText} onChange={(e) => setAiText(e.target.value)} placeholder='Ex.: "Cobrar R$ 450 da Maria Souza, CPF 123.456.789-00, maria@email.com, PIX, vence sexta, referente à consultoria de março"' />
        <Button className="mt-2" onClick={ai} loading={aiBusy} disabled={!aiText}><Sparkles className="h-4 w-4" /> Preparar com IA (vai para aprovação)</Button>
      </Card>
    </div>
  );
}

export default function Page() {
  const summary = useApi<any>("/api/finance/summary");
  const [status, setStatus] = useState("PENDING");
  const [v, setV] = useState(0);
  const list = useApi<any>(`/api/finance/payments?status=${status === "ALL" ? "" : status}&v=${v}`);
  const [detail, setDetail] = useState<string | null>(null);
  const { toast, node } = useToast();
  const refresh = () => { setV(v + 1); summary.reload(); };
  return (
    <>
      {node}
      <PageHeader title="Financeiro" subtitle="Asaas: saldo, faturamento, cobranças e fluxo de caixa. O webhook atualiza os pagamentos automaticamente." actions={<Button variant="ghost" onClick={refresh}>Atualizar</Button>} />
      {summary.loading ? <Loading /> : summary.error ? <div className="mb-4"><ErrorBox error={summary.error} /></div> : (
        <div className="mb-4 grid gap-4 lg:grid-cols-[1fr_1.3fr]">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Saldo em conta" value={brl(summary.data.balance)} tone="accent" />
            <Stat label="Recebido no mês" value={brl(summary.data.receivedMonth)} sub={`${summary.data.receivedCount} pagamentos`} tone="ok" />
            <Stat label="Pendentes" value={brl(summary.data.pendingTotal)} sub={`${summary.data.pendingCount} cobranças`} tone="warn" />
            <Stat label="Vencidas" value={brl(summary.data.overdueTotal)} sub={`${summary.data.overdueCount} cobranças`} tone="bad" />
          </div>
          <Card title="Fluxo de caixa (6 meses)" icon={<Wallet className="h-4 w-4" />}>
            <BarChart data={summary.data.cashflow} height={130} format={brl} series={[{ key: "received", name: "Recebido", color: "#34d399" }, { key: "expected", name: "A receber (pendente/vencido)", color: "#fbbf24" }]} />
          </Card>
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card title="Cobranças" icon={<Receipt className="h-4 w-4" />} actions={
          <div className="flex gap-1">{["PENDING", "OVERDUE", "RECEIVED", "CONFIRMED", "ALL"].map((s) => (
            <button key={s} onClick={() => setStatus(s)} className={`rounded-md border px-2 py-1 text-xs ${status === s ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted"}`}>{s === "ALL" ? "Todas" : STATUS[s].label}</button>
          ))}</div>
        }>
          {list.loading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : !list.data?.data?.length ? <Empty>Nenhuma cobrança.</Empty> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Vencimento</th><th>Descrição</th><th>Forma</th><th>Valor</th><th>Status</th></tr></thead>
                <tbody>
                  {list.data.data.map((p: any) => (
                    <tr key={p.id} onClick={() => setDetail(p.id)} className="cursor-pointer border-t border-line hover:bg-panel-2/50">
                      <td className="py-2 font-mono text-xs">{dateBR(p.dueDate)}</td>
                      <td className="max-w-xs truncate">{p.description || p.id}</td>
                      <td><Badge>{p.billingType}</Badge></td>
                      <td className="font-mono">{brl(p.value)}</td>
                      <td><Badge tone={STATUS[p.status]?.tone ?? "neutral"}>{STATUS[p.status]?.label ?? p.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <NewCharge toast={toast} onCreated={(id) => { refresh(); setDetail(id); }} />
      </div>
      {detail && <ChargeDetails id={detail} onClose={() => setDetail(null)} onChanged={refresh} toast={toast} />}
    </>
  );
}
