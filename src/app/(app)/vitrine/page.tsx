"use client";
import { useState } from "react";
import { Plus, Pencil, Trash2, Copy, Send, RefreshCw, ShoppingBag, Bot, Link2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Switch, Textarea, useApi, useToast } from "@/components/ui";
import { IconTile } from "@/components/IconTile";
import { brl, cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type P = { id: string; name: string; description: string | null; price: number; imageUrl: string | null; paymentLink: string | null; billing: string; active: boolean };
const EMPTY = { name: "", description: "", price: "", imageUrl: "", paymentLink: "", billing: "single", active: true };

export default function Page() {
  const [v, setV] = useState(0);
  const { data, loading, error } = useApi<P[]>(`/api/products?v=${v}`);
  const [form, setForm] = useState<any>(null);
  const [sendTo, setSendTo] = useState<P | null>(null);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState("");
  const { toast, node } = useToast();
  const reload = () => setV((x) => x + 1);

  async function save() {
    setBusy("save");
    try {
      const payload = { ...form, price: Number(String(form.price).replace(",", ".")) || 0 };
      if (form.id) await apiFetch(`/api/products/${form.id}`, { method: "PATCH", json: payload });
      else await apiFetch("/api/products", { method: "POST", json: payload });
      toast(form.id ? "Produto atualizado." : "Produto criado na vitrine! ✅");
      setForm(null); reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function remove(p: P) {
    if (!confirm(`Excluir "${p.name}" da vitrine?`)) return;
    await apiFetch(`/api/products/${p.id}`, { method: "DELETE" }).catch((e) => toast((e as Error).message, "bad"));
    reload();
  }
  async function regen(p: P) {
    setBusy(p.id);
    try { await apiFetch(`/api/products/${p.id}`, { method: "PATCH", json: { regenerateLink: true } }); toast("Link de pagamento Asaas gerado."); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function send() {
    if (!sendTo) return;
    setBusy("send");
    try { await apiFetch(`/api/products/${sendTo.id}`, { method: "POST", json: { phone } }); toast("Produto enviado no WhatsApp! ✅"); setSendTo(null); setPhone(""); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }

  const list = data ?? [];
  return (
    <>
      {node}
      <PageHeader title="Vitrine de Produtos" subtitle="Cadastre seus produtos com link de pagamento. Quando o cliente pedir, a IA do WhatsApp/Instagram/Facebook puxa da vitrine e envia foto, preço e link."
        actions={<><Button variant="ghost" onClick={reload}><RefreshCw className="h-4 w-4" /> Atualizar</Button><Button onClick={() => setForm({ ...EMPTY })}><Plus className="h-4 w-4" /> Novo produto</Button></>} />

      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="kpi-vivid kpi-green"><div className="text-sm font-medium opacity-90">Produtos na vitrine</div><div className="mt-1 text-3xl font-extrabold">{list.length}</div><div className="text-xs font-semibold opacity-90">{list.filter((p) => p.active).length} ativos para a IA</div></div>
        <div className="kpi-vivid kpi-blue"><div className="text-sm font-medium opacity-90">Com link de pagamento</div><div className="mt-1 text-3xl font-extrabold">{list.filter((p) => p.paymentLink).length}</div><div className="text-xs font-semibold opacity-90">Asaas (Pix, cartão, boleto)</div></div>
        <div className="kpi-vivid kpi-purple"><div className="text-sm font-medium opacity-90">Assinaturas mensais</div><div className="mt-1 text-3xl font-extrabold">{list.filter((p) => p.billing === "monthly").length}</div><div className="text-xs font-semibold opacity-90">cobrança recorrente</div></div>
        <div className="kpi-vivid kpi-orange"><div className="text-sm font-medium opacity-90">Ticket médio</div><div className="mt-1 text-3xl font-extrabold">{brl(list.length ? list.reduce((t, p) => t + p.price, 0) / list.length : 0)}</div><div className="text-xs font-semibold opacity-90">dos produtos cadastrados</div></div>
      </div>

      <Card className="mb-4">
        <div className="flex items-center gap-3 text-sm"><IconTile icon={Bot} color="green" /><div><b>Como a IA usa a vitrine</b><p className="text-muted">Ex.: o cliente escreve “quero o kit X” ou “quanto custa?” → a IA encontra o produto e envia a foto com descrição, preço e o link de pagamento. Produtos inativos não são oferecidos.</p></div></div>
      </Card>

      {loading && !data ? <Loading /> : error ? <ErrorBox error={error} /> : !list.length ? (
        <Card><Empty>Nenhum produto ainda. Clique em “Novo produto”.</Empty></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {list.map((p) => (
            <div key={p.id} className={cn("group overflow-hidden rounded-2xl border border-line bg-panel shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl", !p.active && "opacity-60")}>
              <div className="relative aspect-[4/3] bg-gradient-to-br from-emerald-400 via-green-500 to-lime-400">
                {p.imageUrl ? <img src={p.imageUrl} alt={p.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><ShoppingBag className="h-16 w-16 text-white drop-shadow-lg" /></div>}
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-sm font-extrabold text-green-700 shadow">{brl(p.price)}{p.billing === "monthly" ? "/mês" : ""}</span>
                {!p.active && <span className="absolute right-3 top-3"><Badge tone="warn">inativo</Badge></span>}
              </div>
              <div className="p-4">
                <b className="block truncate text-base">{p.name}</b>
                <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm text-muted">{p.description || "Sem descrição"}</p>
                <div className="mt-2 flex items-center gap-2 text-xs">
                  {p.paymentLink ? <><Link2 className="h-3.5 w-3.5 text-accent" /><span className="truncate text-accent">{p.paymentLink}</span></> : <span className="text-muted">Sem link de pagamento</span>}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Button size="sm" onClick={() => setSendTo(p)}><Send className="h-3.5 w-3.5" /> Enviar</Button>
                  {p.paymentLink && <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(p.paymentLink!); toast("Link copiado."); }}><Copy className="h-3.5 w-3.5" /></Button>}
                  <Button size="sm" variant="ghost" onClick={() => regen(p)} loading={busy === p.id} title="Gerar link Asaas"><RefreshCw className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant="ghost" onClick={() => setForm({ ...p, price: String(p.price), description: p.description ?? "", imageUrl: p.imageUrl ?? "", paymentLink: p.paymentLink ?? "" })}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(p)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "Editar produto" : "Novo produto"}>
        {form && (
          <div className="space-y-3">
            <div><Label>Nome</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Site profissional + hospedagem" /></div>
            <div><Label>Descrição (a IA usa para explicar)</Label><Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Preço (R$)</Label><Input type="number" step="0.01" min={0} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
              <div><Label>Cobrança</Label><Select value={form.billing} onChange={(e) => setForm({ ...form, billing: e.target.value })}><option value="single">Pagamento único</option><option value="monthly">Assinatura mensal</option></Select></div>
            </div>
            <div><Label hint="link público de uma imagem (jpg/png)">URL da foto</Label><Input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://…" /></div>
            <div><Label hint="deixe vazio para gerar automaticamente no Asaas">Link de pagamento</Label><Input value={form.paymentLink} onChange={(e) => setForm({ ...form, paymentLink: e.target.value })} placeholder="https://…" /></div>
            <div className="flex items-center gap-2 text-sm"><Switch checked={form.active} onChange={(x) => setForm({ ...form, active: x })} /> Ativo (a IA pode oferecer)</div>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setForm(null)}>Cancelar</Button><Button onClick={save} loading={busy === "save"} disabled={!form.name.trim()}>Salvar</Button></div>
          </div>
        )}
      </Modal>

      <Modal open={!!sendTo} onClose={() => setSendTo(null)} title={`Enviar “${sendTo?.name ?? ""}” no WhatsApp`}>
        <div className="space-y-3">
          <div><Label>Número do cliente (com DDD)</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="11 99999-9999" /></div>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setSendTo(null)}>Cancelar</Button><Button onClick={send} loading={busy === "send"} disabled={phone.replace(/\D/g, "").length < 10}><Send className="h-4 w-4" /> Enviar</Button></div>
        </div>
      </Modal>
    </>
  );
}
