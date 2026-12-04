"use client";
import { useState } from "react";
import { CreditCard, Plus, Copy, ExternalLink, RefreshCw, Send, X, Trash2, Receipt } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Stat, useApi, useToast } from "@/components/ui";
import { EyeToggle, Money, SoundToggle } from "@/components/Money";
import { cn, dateTimeBR } from "@/lib/format";
import Link from "next/link";

/* eslint-disable @typescript-eslint/no-explicit-any */
const ST: Record<string, { label: string; tone: "ok" | "warn" | "neutral" }> = { PAID: { label: "Pago", tone: "ok" }, PENDING: { label: "Aguardando", tone: "warn" }, CANCELED: { label: "Cancelado", tone: "neutral" } };
const METHOD: Record<string, string> = { pix: "Pix", credit_card: "Cartão de crédito", debit_card: "Débito" };

function NewLink({ onClose, onCreated, toast }: { onClose: () => void; onCreated: (o: any) => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const [desc, setDesc] = useState("");
  const [items, setItems] = useState([{ description: "", quantity: 1, price: "" }]);
  const [customer, setCustomer] = useState({ name: "", email: "", phone_number: "" });
  const [busy, setBusy] = useState(false);
  const total = items.reduce((s, i) => s + (Number(i.price) || 0) * (Number(i.quantity) || 1), 0);
  async function save() {
    setBusy(true);
    try {
      const o = await apiFetch<any>("/api/infinitepay/orders", { method: "POST", json: { description: desc || items[0].description, items: items.map((i) => ({ ...i, description: i.description || desc, price: Number(i.price) })), customer } });
      toast("Link de pagamento criado!");
      onCreated(o);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Novo link de pagamento InfinitePay" wide>
      <div className="space-y-3">
        <div><Label>Descrição da venda</Label><Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ex.: Clareamento dental" /></div>
        <Label>Itens</Label>
        {items.map((it, i) => (
          <div key={i} className="grid grid-cols-[1fr_70px_110px_auto] gap-2">
            <Input value={it.description} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, description: e.target.value } : x))} placeholder="Item" />
            <Input type="number" min={1} value={it.quantity} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, quantity: Number(e.target.value) } : x))} />
            <Input type="number" step="0.01" value={it.price} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} placeholder="R$" />
            <Button variant="ghost" disabled={items.length === 1} onClick={() => setItems(items.filter((_, j) => j !== i))}><X className="h-4 w-4" /></Button>
          </div>
        ))}
        <Button size="sm" variant="ghost" onClick={() => setItems([...items, { description: "", quantity: 1, price: "" }])}><Plus className="h-3.5 w-3.5" /> Item</Button>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><Label hint="(opcional)">Cliente</Label><Input value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} /></div>
          <div><Label hint="(opcional)">E-mail</Label><Input value={customer.email} onChange={(e) => setCustomer({ ...customer, email: e.target.value })} /></div>
          <div><Label hint="(opcional)">WhatsApp</Label><Input value={customer.phone_number} onChange={(e) => setCustomer({ ...customer, phone_number: e.target.value })} placeholder="5511988888888" /></div>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-line bg-bg/40 p-3"><span className="text-sm text-muted">Total</span><b className="font-mono text-lg"><Money value={total} /></b></div>
      </div>
      <Button className="mt-4" onClick={save} loading={busy} disabled={total < 1}><CreditCard className="h-4 w-4" /> Gerar link</Button>
    </Modal>
  );
}

function OrderModal({ o, onClose, onChanged, toast }: { o: any; onClose: () => void; onChanged: () => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const [phone, setPhone] = useState(o.customer?.phone_number?.replace(/\D/g, "") ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  async function act(action: string, ok: string, extra: any = {}) {
    setBusy(action);
    try { const r = await apiFetch<any>(`/api/infinitepay/orders/${o.id}`, { method: "POST", json: { action, ...extra } }); toast(action === "check" ? (r.status === "PAID" ? "Pagamento confirmado! 💰" : "Ainda não pago.") : ok); onChanged(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  return (
    <Modal open onClose={onClose} title={o.description}>
      <div className="space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-2"><Stat label="Valor" value={<Money value={o.amount / 100} />} tone="accent" /><Stat label="Status" value={ST[o.status]?.label ?? o.status} sub={o.paidAt ? `pago em ${dateTimeBR(o.paidAt)}` : dateTimeBR(o.createdAt)} /></div>
        {o.linkUrl && <div><Label>Link de pagamento</Label><div className="flex gap-2"><Input readOnly value={o.linkUrl} /><Button variant="ghost" onClick={() => { navigator.clipboard.writeText(o.linkUrl); toast("Link copiado!"); }}><Copy className="h-4 w-4" /></Button><a href={o.linkUrl} target="_blank" rel="noreferrer"><Button variant="ghost"><ExternalLink className="h-4 w-4" /></Button></a></div></div>}
        {o.status === "PENDING" && o.linkUrl && <div><Label>Enviar pelo WhatsApp da clínica</Label><div className="flex gap-2"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="5511988888888" /><Button loading={busy === "whatsapp"} onClick={() => act("whatsapp", "Link enviado no WhatsApp.", { phone })}><Send className="h-4 w-4" /></Button></div></div>}
        {o.status === "PAID" && <div className="rounded-lg border border-ok/30 bg-ok/10 p-3 text-xs">💰 {METHOD[o.captureMethod] ?? o.captureMethod ?? "—"} · {o.installments ?? 1}x {o.receiptUrl && <a href={o.receiptUrl} target="_blank" rel="noreferrer" className="ml-2 text-accent underline">ver comprovante</a>}</div>}
        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
          <Button variant="ghost" size="sm" loading={busy === "check"} onClick={() => act("check", "")}><RefreshCw className="h-3.5 w-3.5" /> Consultar pagamento</Button>
          {o.status === "PENDING" && <Button variant="danger" size="sm" loading={busy === "cancel"} onClick={() => confirm("Marcar como cancelado no painel?") && act("cancel", "Pedido cancelado.")}><Trash2 className="h-3.5 w-3.5" /> Cancelar</Button>}
        </div>
      </div>
    </Modal>
  );
}

export default function Page() {
  const [status, setStatus] = useState("");
  const [v, setV] = useState(0);
  const summary = useApi<any>(`/api/infinitepay/summary?v=${v}`);
  const orders = useApi<any[]>(`/api/infinitepay/orders?status=${status}&v=${v}`);
  const [modal, setModal] = useState<"new" | any>(null);
  const { toast, node } = useToast();
  const refresh = () => setV(v + 1);
  const s = summary.data;
  return (
    <>
      {node}
      <PageHeader title="Financeiro · InfinitePay" subtitle="Links de pagamento (Pix e cartão em até 12x), confirmação automática de vendas e relatórios."
        actions={<><EyeToggle /><SoundToggle /><Button onClick={() => setModal("new")}><Plus className="h-4 w-4" /> Novo link</Button></>} />
      {summary.error?.includes("Configura") || summary.error?.includes("InfinitePay") ? <div className="mb-4"><ErrorBox error={summary.error} /></div> : null}
      <p className="mb-4 text-xs text-muted">Configure sua InfiniteTag em <Link href="/configuracoes#infinitepay" className="text-accent hover:underline">Configurações → InfinitePay</Link>. A API pública da InfinitePay cobre links de checkout, consulta de pagamento e aviso de venda aprovada; saldo e extrato da conta continuam no app InfinitePay.</p>
      {summary.loading ? <Loading /> : s && (
        <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
          <Stat label="Vendas hoje" value={<Money value={s.today.value} />} sub={`${s.today.count} vendas`} tone="ok" />
          <Stat label="Vendas no mês" value={<Money value={s.month.value} />} sub={`${s.month.count} vendas`} tone="ok" />
          <Stat label="Receita do ano" value={<Money value={s.year.value} />} sub={`${s.year.count} vendas`} tone="ok" />
          <Stat label="Receita total" value={<Money value={s.all.value} />} sub={`${s.all.count} vendas`} tone="accent" />
          <Stat label="Aguardando" value={<Money value={s.pending.value} />} sub={`${s.pending.count} links`} tone="warn" />
          <Stat label="Por forma" value={s.methods.length ? s.methods.map((m: any) => METHOD[m.method] ?? m.method).join(" · ") : "—"} sub={s.methods.map((m: any) => `${m.count}`).join(" · ")} />
        </div>
      )}
      <Card title="Vendas e links" icon={<Receipt className="h-4 w-4" />} actions={
        <div className="flex gap-1">{[["", "Todos"], ["PENDING", "Aguardando"], ["PAID", "Pagos"], ["CANCELED", "Cancelados"]].map(([k, l]) => (
          <button key={k} onClick={() => setStatus(k)} className={cn("rounded-md border px-2 py-1 text-xs", status === k ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted")}>{l}</button>
        ))}</div>
      }>
        {orders.loading ? <Loading /> : orders.error ? <ErrorBox error={orders.error} /> : !orders.data?.length ? <Empty>Nenhum link criado ainda.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Data</th><th>Descrição</th><th>Cliente</th><th>Valor</th><th>Status</th></tr></thead>
              <tbody>{orders.data.map((o) => (
                <tr key={o.id} onClick={() => setModal(o)} className="cursor-pointer border-t border-line hover:bg-panel-2/50">
                  <td className="py-2 font-mono text-xs">{dateTimeBR(o.createdAt)}</td>
                  <td className="max-w-xs truncate">{o.description}</td>
                  <td className="text-muted">{o.customer?.name ?? "—"}</td>
                  <td className="font-mono"><Money value={(o.paidAmount ?? o.amount) / 100} /></td>
                  <td><Badge tone={ST[o.status]?.tone ?? "neutral"}>{ST[o.status]?.label ?? o.status}</Badge></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
      {modal === "new" && <NewLink onClose={() => setModal(null)} onCreated={(o) => { refresh(); setModal(o); }} toast={toast} />}
      {modal && modal !== "new" && <OrderModal o={modal} onClose={() => setModal(null)} onChanged={() => { refresh(); setModal(null); }} toast={toast} />}
    </>
  );
}
