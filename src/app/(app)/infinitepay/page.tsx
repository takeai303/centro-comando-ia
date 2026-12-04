"use client";
import { useMemo, useRef, useState } from "react";
import { CreditCard, Plus, Copy, ExternalLink, RefreshCw, Send, X, Trash2, Receipt, Upload, FileSpreadsheet, Users, CheckCircle2, Smartphone, Link2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Stat, useApi, useToast } from "@/components/ui";
import { EyeToggle, Money, SalesSoundControls } from "@/components/Money";
import { useSession } from "@/components/SessionProvider";
import { brl, cn, dateTimeBR } from "@/lib/format";
import { readSheetFile, guessColumn, exportSheet, type Sheet } from "@/lib/sheet";
import Link from "next/link";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Toast = (t: string, tone?: "ok" | "bad") => void;
const ST: Record<string, { label: string; tone: "ok" | "warn" | "neutral" }> = { PAID: { label: "Pago", tone: "ok" }, PENDING: { label: "Aguardando", tone: "warn" }, CANCELED: { label: "Cancelado", tone: "neutral" } };
const methodLabel = (m?: string | null) => {
  const s = (m ?? "").toLowerCase();
  if (!s) return "—";
  if (s.includes("pix")) return "Pix";
  if (s.includes("deb") || s.includes("déb")) return "Débito";
  if (s.includes("cred") || s.includes("créd") || s.includes("card") || s.includes("cart")) return "Crédito";
  return m!;
};
const SOURCE: Record<string, { label: string; icon: React.ElementType }> = {
  link: { label: "Link", icon: Link2 }, app: { label: "App/Maquininha", icon: Smartphone }, import: { label: "Importado", icon: FileSpreadsheet }, manual: { label: "Manual", icon: Receipt },
};
const saleMsg = (o: any) => `Venda aprovada: ${brl((o.paidAmount ?? o.amount) / 100)}${o.description ? ` – ${o.description}` : ""}`;

function SellerSelect({ sellers, value, onChange, className, allowEmpty = true }: { sellers: any[]; value: string; onChange: (v: string) => void; className?: string; allowEmpty?: boolean }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} className={className} onClick={(e) => e.stopPropagation()}>
      {allowEmpty && <option value="">— sem vendedor —</option>}
      {sellers.filter((s) => s.active || s.id === value).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.commissionPct}%)</option>)}
    </Select>
  );
}

function NewLink({ sellers, onClose, onCreated, toast }: { sellers: any[]; onClose: () => void; onCreated: (o: any) => void; toast: Toast }) {
  const [desc, setDesc] = useState("");
  const [items, setItems] = useState([{ description: "", quantity: 1, price: "" }]);
  const [customer, setCustomer] = useState({ name: "", email: "", phone_number: "" });
  const [sellerId, setSellerId] = useState("");
  const [busy, setBusy] = useState(false);
  const total = items.reduce((s, i) => s + (Number(i.price) || 0) * (Number(i.quantity) || 1), 0);
  async function save() {
    setBusy(true);
    try {
      const o = await apiFetch<any>("/api/infinitepay/orders", { method: "POST", json: { description: desc || items[0].description, items: items.map((i) => ({ ...i, description: i.description || desc, price: Number(i.price) })), customer, sellerId: sellerId || null } });
      toast("Link de pagamento criado!");
      onCreated(o);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Novo link de pagamento InfinitePay" wide>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-[1fr_260px]">
          <div><Label>Descrição da venda</Label><Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ex.: Clareamento dental" /></div>
          <div><Label hint="(opcional)">Vendedor Responsável</Label><SellerSelect sellers={sellers} value={sellerId} onChange={setSellerId} /></div>
        </div>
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
        <p className="text-[11px] text-muted">Cada link recebe um order_nsu único e o webhook de confirmação automática (/.netlify/functions/infinitepay-webhook).</p>
      </div>
      <Button className="mt-4" onClick={save} loading={busy} disabled={total < 1}><CreditCard className="h-4 w-4" /> Gerar link</Button>
    </Modal>
  );
}

function OrderModal({ o, sellers, readOnly, onClose, onChanged, toast }: { o: any; sellers: any[]; readOnly: boolean; onClose: () => void; onChanged: () => void; toast: Toast }) {
  const [phone, setPhone] = useState(o.customer?.phone_number?.replace(/\D/g, "") ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [method, setMethod] = useState("pix");
  async function act(action: string, ok: string, extra: any = {}) {
    setBusy(action);
    try {
      const r = await apiFetch<any>(`/api/infinitepay/orders/${o.id}`, { method: "POST", json: { action, ...extra } });
      if ((action === "check" || action === "paid") && r.status === "PAID" && o.status !== "PAID") window.dispatchEvent(new CustomEvent("drb:sale", { detail: { message: saleMsg(r) } }));
      toast(action === "check" ? (r.status === "PAID" ? "Pagamento confirmado! 💰" : "Ainda não pago.") : ok);
      onChanged();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function remove() {
    if (!confirm("Excluir esta venda do painel? (não afeta a InfinitePay)")) return;
    setBusy("del");
    try { await apiFetch(`/api/infinitepay/orders/${o.id}`, { method: "DELETE" }); toast("Venda excluída."); onChanged(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  const gross = (o.paidAmount ?? o.amount) / 100;
  return (
    <Modal open onClose={onClose} title={o.description || "Venda"}>
      <div className="space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Valor" value={<Money value={gross} />} tone="accent" sub={o.feeAmount != null ? <>taxa <Money value={o.feeAmount / 100} /> · líquido <Money value={(o.netAmount ?? 0) / 100} /></> : undefined} />
          <Stat label="Status" value={ST[o.status]?.label ?? o.status} sub={o.paidAt ? `pago em ${dateTimeBR(o.paidAt)}` : dateTimeBR(o.createdAt)} />
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-muted"><Badge>{SOURCE[o.source]?.label ?? o.source}</Badge>{o.captureMethod && <Badge tone="violet">{methodLabel(o.captureMethod)}</Badge>}{o.customerName && <span>Cliente: {o.customerName}</span>}</div>
        <div>
          <Label>Vendedor Responsável</Label>
          {readOnly ? <div>{o.seller?.name ?? "—"}</div> : <SellerSelect sellers={sellers} value={o.sellerId ?? ""} onChange={(v) => act("seller", "Vendedor atualizado.", { sellerId: v || null })} />}
          {o.sellerId && o.commissionPct != null && o.status === "PAID" && <p className="mt-1 text-xs text-muted">Comissão ({o.commissionPct}%): <b className="text-accent"><Money value={(gross * o.commissionPct) / 100} /></b></p>}
        </div>
        {o.linkUrl && <div><Label>Link de pagamento</Label><div className="flex gap-2"><Input readOnly value={o.linkUrl} /><Button variant="ghost" onClick={() => { navigator.clipboard.writeText(o.linkUrl); toast("Link copiado!"); }}><Copy className="h-4 w-4" /></Button><a href={o.linkUrl} target="_blank" rel="noreferrer"><Button variant="ghost"><ExternalLink className="h-4 w-4" /></Button></a></div></div>}
        {!readOnly && o.status === "PENDING" && o.linkUrl && <div><Label>Enviar pelo WhatsApp da clínica</Label><div className="flex gap-2"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="5511988888888" /><Button loading={busy === "whatsapp"} onClick={() => act("whatsapp", "Link enviado no WhatsApp.", { phone })}><Send className="h-4 w-4" /></Button></div></div>}
        {o.status === "PAID" && <div className="rounded-lg border border-ok/30 bg-ok/10 p-3 text-xs">💰 {methodLabel(o.captureMethod)} · {o.installments ?? 1}x {o.receiptUrl && <a href={o.receiptUrl} target="_blank" rel="noreferrer" className="ml-2 text-accent underline">ver comprovante</a>}</div>}
        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            {o.source === "link" && <Button variant="ghost" size="sm" loading={busy === "check"} onClick={() => act("check", "")}><RefreshCw className="h-3.5 w-3.5" /> Consultar pagamento</Button>}
            {o.status === "PENDING" && (
              <div className="flex items-center gap-1">
                <Select value={method} onChange={(e) => setMethod(e.target.value)} className="py-1 text-xs"><option value="pix">Pix</option><option value="credit_card">Crédito</option><option value="debit_card">Débito</option></Select>
                <Button variant="success" size="sm" loading={busy === "paid"} onClick={() => confirm("Marcar esta venda como paga?") && act("paid", "Venda marcada como paga.", { method })}><CheckCircle2 className="h-3.5 w-3.5" /> Marcar pago</Button>
              </div>
            )}
            {o.status === "PENDING" && <Button variant="danger" size="sm" loading={busy === "cancel"} onClick={() => confirm("Marcar como cancelado no painel?") && act("cancel", "Pedido cancelado.")}><X className="h-3.5 w-3.5" /> Cancelar</Button>}
            <Button variant="ghost" size="sm" className="ml-auto text-bad" loading={busy === "del"} onClick={remove}><Trash2 className="h-3.5 w-3.5" /></Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ---------- Lançar venda manual ----------
function ManualSale({ sellers, onClose, onDone, toast }: { sellers: any[]; onClose: () => void; onDone: () => void; toast: Toast }) {
  const [f, setF] = useState({ valor: "", forma: "pix", descricao: "", data: new Date().toISOString().slice(0, 10), sellerId: "" });
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const o = await apiFetch<any>("/api/infinitepay/manual", { method: "POST", json: { ...f, valor: Number(f.valor.replace(",", ".")), sellerId: f.sellerId || null } });
      window.dispatchEvent(new CustomEvent("drb:sale", { detail: { message: saleMsg(o) } }));
      onDone();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Lançar venda">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>Valor (R$)</Label><Input autoFocus value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} placeholder="150,00" /></div>
        <div><Label>Forma</Label><Select value={f.forma} onChange={(e) => setF({ ...f, forma: e.target.value })}><option value="pix">Pix</option><option value="credit_card">Crédito</option><option value="debit_card">Débito</option><option value="dinheiro">Dinheiro</option><option value="boleto">Boleto</option></Select></div>
        <div className="sm:col-span-2"><Label>Descrição / Cliente</Label><Input value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} /></div>
        <div><Label>Data</Label><Input type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} /></div>
        <div><Label hint="(opcional)">Vendedor</Label><SellerSelect sellers={sellers} value={f.sellerId} onChange={(v) => setF({ ...f, sellerId: v })} /></div>
      </div>
      <Button className="mt-4" onClick={save} loading={busy} disabled={!f.valor}><CheckCircle2 className="h-4 w-4" /> Registrar venda paga</Button>
    </Modal>
  );
}

// Passo a passo: registrar automaticamente TUDO que cai na conta (maquininha, Pix, Tap, link)
function AutoSyncGuide() {
  return (
    <details className="mb-4 rounded-2xl border border-accent/30 bg-accent/5 p-4 text-sm">
      <summary className="cursor-pointer font-semibold text-accent">⚡ Registrar automaticamente tudo que cair na conta InfinitePay (maquininha, Pix, Tap to Pay, link)</summary>
      <div className="mt-3 space-y-2 text-xs text-muted">
        <p>Links criados aqui já são confirmados sozinhos pelo webhook. Para as vendas feitas <b>fora do painel</b> (maquininha, Pix na chave, InfiniteTap), a InfinitePay não oferece API de extrato — por isso o painel lê, em tempo real, a notificação de venda que o app InfinitePay mostra no celular:</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>No Android, instale o <b>MacroDroid</b> (grátis). No iPhone, use o app <b>Atalhos</b> → Automação.</li>
          <li>Gatilho: <b>Notificação recebida</b> → aplicativo <b>InfinitePay</b>.</li>
          <li>Ação: <b>Requisição HTTP</b> (POST) para a URL de sincronização de <Link href="/configuracoes#infinitepay" className="text-accent">Configurações → InfinitePay</Link>.</li>
          <li>Cabeçalho <code>Authorization: Bearer SEU_TOKEN</code> e corpo JSON <code>{`{"texto_notificacao":"[notification]","valor":0}`}</code> ([notification] é a variável com o texto da notificação).</li>
          <li>Pronto: cada venda aprovada entra como <b>Paga</b> aqui na hora, com o “ka-ching”. Notificações de saída (Pix enviado, pagamentos) são ignoradas e as repetidas não duplicam.</li>
        </ol>
        <p>Sem celular configurado? Use <b>Lançar venda</b> ou <b>Importar Histórico</b> com o extrato exportado do app.</p>
      </div>
    </details>
  );
}

// ---------- Importar histórico (CSV / Excel) ----------
const FIELDS = [
  { key: "date", label: "Data", req: true, pat: [/^data|date|^dia|criad|hora/] },
  { key: "description", label: "Descrição / Cliente", pat: [/cliente|pagador|comprador|nome/, /descri|produto|item/] },
  { key: "gross", label: "Valor bruto", req: true, pat: [/bruto|gross/, /valor total|^total/, /^valor|amount|venda/] },
  { key: "net", label: "Valor líquido", pat: [/liquid|net|recebid/] },
  { key: "method", label: "Forma de pagamento", pat: [/forma|meio|metodo|tipo de pag|pagamento|bandeira|modalidade|tipo/] },
  { key: "status", label: "Status", pat: [/status|situa/] },
  { key: "id", label: "ID / NSU (evita duplicar)", pat: [/nsu|transa|^id|codigo|identificador/] },
  { key: "installments", label: "Parcelas", pat: [/parcela/] },
  { key: "seller", label: "Vendedor", pat: [/vendedor|seller|atendente/] },
] as const;

function ImportModal({ onClose, onDone, toast }: { onClose: () => void; onDone: () => void; toast: Toast }) {
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [fileName, setFileName] = useState("");
  const [map, setMap] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  async function pick(f?: File) {
    if (!f) return;
    try {
      const s = await readSheetFile(f);
      if (!s.rows.length) throw new Error("A planilha está vazia.");
      setSheet(s); setFileName(f.name); setResult(null);
      const used: number[] = [];
      const m: Record<string, number> = {};
      for (const fl of FIELDS) { const i = guessColumn(s.headers, [...fl.pat], used); m[fl.key] = i; if (i >= 0) used.push(i); }
      setMap(m);
    } catch (e) { toast((e as Error).message, "bad"); }
  }
  const rows = useMemo(() => !sheet ? [] : sheet.rows.map((r) => Object.fromEntries(FIELDS.map((f) => [f.key, map[f.key] >= 0 ? r[map[f.key]] : undefined]))), [sheet, map]);
  async function run() {
    setBusy(true);
    try {
      let acc = { created: 0, duplicated: 0, skipped: 0, total: 0 };
      for (let i = 0; i < rows.length; i += 500) {
        const r = await apiFetch<any>("/api/infinitepay/import", { method: "POST", json: { rows: rows.slice(i, i + 500) } });
        acc = { created: acc.created + r.created, duplicated: acc.duplicated + r.duplicated, skipped: acc.skipped + r.skipped, total: acc.total + r.total };
      }
      setResult(acc);
      toast(`${acc.created} venda(s) importada(s).`);
      onDone();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Importar Histórico (CSV / Excel)" wide>
      <div className="space-y-4 text-sm">
        <div onClick={() => inputRef.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
          className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-accent/40 bg-accent/5 p-6 text-center hover:bg-accent/10">
          <Upload className="h-7 w-7 text-accent" />
          <b>{fileName || "Clique ou arraste o arquivo exportado do app InfinitePay"}</b>
          <span className="text-xs text-muted">.csv ou .xlsx · data, descrição/cliente, valor bruto/líquido, forma de pagamento e status</span>
          <input ref={inputRef} type="file" accept=".csv,.xlsx,.xls,text/csv" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        </div>
        {sheet && (
          <>
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Confira as colunas ({sheet.rows.length} linhas)</div>
              <div className="grid gap-2 sm:grid-cols-3">
                {FIELDS.map((f) => (
                  <div key={f.key}>
                    <Label>{f.label}{"req" in f && f.req ? " *" : ""}</Label>
                    <Select value={map[f.key] ?? -1} onChange={(e) => setMap({ ...map, [f.key]: Number(e.target.value) })}>
                      <option value={-1}>— não usar —</option>
                      {sheet.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                    </Select>
                  </div>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[640px] text-xs">
                <thead className="bg-panel-2/60 text-left text-muted"><tr>{FIELDS.filter((f) => map[f.key] >= 0).map((f) => <th key={f.key} className="px-2 py-1.5">{f.label}</th>)}</tr></thead>
                <tbody>{rows.slice(0, 5).map((r, i) => <tr key={i} className="border-t border-line">{FIELDS.filter((f) => map[f.key] >= 0).map((f) => <td key={f.key} className="max-w-[160px] truncate px-2 py-1.5">{String((r as any)[f.key] ?? "")}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <p className="text-xs text-muted">Somente vendas aprovadas/pagas entram. Linhas repetidas (mesmo ID, ou mesma data + valor + descrição) são ignoradas, então pode importar o mesmo arquivo de novo sem duplicar.</p>
            {result && <div className="rounded-xl border border-ok/30 bg-ok/10 p-3 text-xs text-ok">✅ {result.created} importadas ({brl(result.total)}) · {result.duplicated} duplicadas ignoradas · {result.skipped} sem valor/data ou não aprovadas</div>}
            <Button onClick={run} loading={busy} disabled={map.date < 0 || (map.gross < 0 && map.net < 0)}><FileSpreadsheet className="h-4 w-4" /> Importar {rows.length} linhas</Button>
          </>
        )}
      </div>
    </Modal>
  );
}

// ---------- Comissões por vendedor ----------
function Commissions() {
  const now = new Date();
  const [from, setFrom] = useState(new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10));
  const [to, setTo] = useState(now.toISOString().slice(0, 10));
  const { data, loading, error } = useApi<any>(`/api/infinitepay/commissions?from=${from}&to=${to}`);
  return (
    <Card title="Comissões por vendedor" icon={<Users className="h-4 w-4" />} actions={
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-36 py-1" /> até <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-36 py-1" />
        {data && <Button size="sm" variant="ghost" onClick={() => exportSheet(data.rows.map((r: any) => ({ Vendedor: r.name, "Comissão %": r.pct, Vendas: r.count, "Total Vendido": r.sold, "Comissão a Pagar": r.commission, "Chave Pix": r.pixKey })), `comissoes-${from}-a-${to}`)}><FileSpreadsheet className="h-3.5 w-3.5" /> Excel</Button>}
      </div>
    }>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : !data.rows.length ? <Empty>Cadastre vendedores em <Link href="/equipe" className="text-accent">Equipe & Comissões</Link>.</Empty> : (
        <>
          <div className="mb-3 grid grid-cols-2 gap-2"><Stat label="Total vendido (com vendedor)" value={<Money value={data.totalSold} />} tone="ok" /><Stat label="Comissão a pagar" value={<Money value={data.totalCommission} />} tone="accent" /></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Vendedor</th><th>%</th><th>Vendas</th><th>Total Vendido</th><th>Comissão a Pagar</th><th>Chave Pix</th></tr></thead>
              <tbody>{data.rows.map((r: any) => (
                <tr key={r.id} className="border-t border-line">
                  <td className="py-2">{r.name} {!r.active && <Badge>inativo</Badge>}</td><td>{r.pct}%</td><td>{r.count}</td>
                  <td className="font-mono"><Money value={r.sold} /></td><td className="font-mono font-semibold text-accent"><Money value={r.commission} /></td>
                  <td className="max-w-[160px] truncate font-mono text-xs text-muted">{r.pixKey || "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

export default function Page() {
  const session = useSession();
  const readOnly = session.role === "contador";
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const [tab, setTab] = useState<"vendas" | "comissoes">("vendas");
  const [v, setV] = useState(0);
  const summary = useApi<any>(`/api/infinitepay/summary?v=${v}`);
  const orders = useApi<any[]>(`/api/infinitepay/orders?status=${status}&source=${source}&v=${v}`);
  const sellersApi = useApi<any[]>(`/api/sellers?v=${v}`);
  const sellers = sellersApi.data ?? [];
  const [modal, setModal] = useState<"new" | "import" | any>(null);
  const { toast, node } = useToast();
  const refresh = () => setV((x) => x + 1);
  const s = summary.data;

  async function setSeller(o: any, sellerId: string) {
    try { await apiFetch(`/api/infinitepay/orders/${o.id}`, { method: "POST", json: { action: "seller", sellerId: sellerId || null } }); toast("Vendedor atualizado."); refresh(); }
    catch (e) { toast((e as Error).message, "bad"); }
  }

  return (
    <>
      {node}
      <PageHeader title="Financeiro · InfinitePay" subtitle="Links de pagamento, vendas do app/maquininha, histórico importado, vendedores e comissões."
        actions={<><SalesSoundControls /><EyeToggle />{!readOnly && <><Button variant="ghost" onClick={() => setModal("manual")}><Plus className="h-4 w-4" /> Lançar venda</Button><Button variant="ghost" onClick={() => setModal("import")}><Upload className="h-4 w-4" /> Importar Histórico (CSV / Excel)</Button><Button onClick={() => setModal("new")}><Plus className="h-4 w-4" /> Novo link</Button></>}</>} />
      {summary.error?.includes("Configura") || summary.error?.includes("InfinitePay") ? <div className="mb-4"><ErrorBox error={summary.error} /></div> : null}
      {!readOnly && <AutoSyncGuide />}
      {summary.loading ? <Loading /> : s && (
        <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
          <Stat label="Vendas hoje" value={<Money value={s.today.value} />} sub={`${s.today.count} vendas`} tone="ok" />
          <Stat label="Vendas no mês" value={<Money value={s.month.value} />} sub={`${s.month.count} vendas`} tone="ok" />
          <Stat label="Receita do ano" value={<Money value={s.year.value} />} sub={`${s.year.count} vendas`} tone="ok" />
          <Stat label="Receita total" value={<Money value={s.all.value} />} sub={`${s.all.count} vendas`} tone="accent" />
          <Stat label="Aguardando" value={<Money value={s.pending.value} />} sub={`${s.pending.count} links`} tone="warn" />
          <Stat label="Por forma" value={s.methods.length ? s.methods.map((m: any) => methodLabel(m.method)).join(" · ") : "—"} sub={s.methods.map((m: any) => `${m.count}`).join(" · ")} />
        </div>
      )}
      <div className="mb-3 flex gap-1">
        {([["vendas", "Vendas"], ["comissoes", "Comissões"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("rounded-xl border px-3.5 py-1.5 text-sm", tab === k ? "border-accent/40 bg-accent/15 font-medium text-accent" : "border-line bg-panel/60 text-muted")}>{l}</button>
        ))}
      </div>
      {tab === "comissoes" ? <Commissions /> : (
        <Card title="Vendas e links" icon={<Receipt className="h-4 w-4" />} actions={
          <div className="flex flex-wrap gap-1">
            {[["", "Todos"], ["PENDING", "Aguardando"], ["PAID", "Pagos"], ["CANCELED", "Cancelados"]].map(([k, l]) => (
              <button key={k} onClick={() => setStatus(k)} className={cn("rounded-md border px-2 py-1 text-xs", status === k ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted")}>{l}</button>
            ))}
            <Select value={source} onChange={(e) => setSource(e.target.value)} className="w-40 py-1 text-xs"><option value="">Todas as origens</option><option value="link">Links</option><option value="app">App/Maquininha</option><option value="import">Importadas</option></Select>
          </div>
        }>
          {orders.loading ? <Loading /> : orders.error ? <ErrorBox error={orders.error} /> : !orders.data?.length ? <Empty>Nenhuma venda ainda. Crie um link ou importe o histórico.</Empty> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Data</th><th>Descrição / Cliente</th><th>Origem</th><th>Forma</th><th>Vendedor</th><th>Valor</th><th>Comissão</th><th>Status</th></tr></thead>
                <tbody>{orders.data.map((o) => {
                  const Src = SOURCE[o.source]?.icon ?? Receipt;
                  const gross = (o.paidAmount ?? o.amount) / 100;
                  return (
                    <tr key={o.id} onClick={() => setModal(o)} className="cursor-pointer border-t border-line hover:bg-panel-2/50">
                      <td className="py-2 font-mono text-xs">{dateTimeBR(o.paidAt ?? o.createdAt)}</td>
                      <td className="max-w-[220px]"><div className="truncate">{o.description}</div>{(o.customerName || o.customer?.name) && o.customerName !== o.description && <div className="truncate text-xs text-muted">{o.customerName || o.customer?.name}</div>}</td>
                      <td className="text-xs text-muted"><span className="inline-flex items-center gap-1"><Src className="h-3.5 w-3.5" />{SOURCE[o.source]?.label ?? o.source}</span></td>
                      <td className="text-xs">{methodLabel(o.captureMethod)}</td>
                      <td onClick={(e) => e.stopPropagation()}>{readOnly ? <span className="text-xs">{o.seller?.name ?? "—"}</span> : <SellerSelect sellers={sellers} value={o.sellerId ?? ""} onChange={(val) => setSeller(o, val)} className="w-40 py-1 text-xs" />}</td>
                      <td className="font-mono"><Money value={gross} /></td>
                      <td className="font-mono text-xs text-accent">{o.sellerId && o.commissionPct != null && o.status === "PAID" ? <Money value={(gross * o.commissionPct) / 100} /> : "—"}</td>
                      <td><Badge tone={ST[o.status]?.tone ?? "neutral"}>{ST[o.status]?.label ?? o.status}</Badge></td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          )}
        </Card>
      )}
      {modal === "new" && <NewLink sellers={sellers} onClose={() => setModal(null)} onCreated={(o) => { refresh(); setModal(o); }} toast={toast} />}
      {modal === "manual" && <ManualSale sellers={sellers} onClose={() => setModal(null)} onDone={() => { setModal(null); refresh(); }} toast={toast} />}
      {modal === "import" && <ImportModal onClose={() => setModal(null)} onDone={refresh} toast={toast} />}
      {modal && modal !== "new" && modal !== "import" && modal !== "manual" && <OrderModal o={modal} sellers={sellers} readOnly={readOnly} onClose={() => setModal(null)} onChanged={() => { refresh(); setModal(null); }} toast={toast} />}
    </>
  );
}
