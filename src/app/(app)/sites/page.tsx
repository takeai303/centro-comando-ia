"use client";
import { useState } from "react";
import { Plus, RefreshCw, ExternalLink, Pencil, Wallet, Send, Search, Trash2, Copy, Globe, Star } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Textarea, useApi, useToast } from "@/components/ui";
import { GooglePlacesSearch } from "@/components/GooglePlacesSearch";
import { WhatsAppLogo } from "@/components/BrandLogos";
import { brl, cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
const STATUS: Record<string, { label: string; cls: string }> = {
  preview: { label: "Site no Ar - Prévia", cls: "bg-sky-500/15 text-sky-600" },
  pending: { label: "Aguardando Pagamento", cls: "bg-amber-500/15 text-amber-600" },
  active: { label: "Ativo - R$ 39,90/mês", cls: "bg-green-500/15 text-green-600" },
  overdue: { label: "Inadimplente", cls: "bg-red-500/15 text-red-600" },
};

export default function Page() {
  const [v, setV] = useState(0);
  const { data, loading, error } = useApi<any[]>(`/api/sites?v=${v}`);
  const [q, setQ] = useState("");
  const [st, setSt] = useState("");
  const [google, setGoogle] = useState(false);
  const [manual, setManual] = useState<any>(null);
  const [edit, setEdit] = useState<any>(null);
  const [pay, setPay] = useState<any>(null);
  const [busy, setBusy] = useState("");
  const { toast, node } = useToast();
  const reload = () => setV((x) => x + 1);
  const list = (data ?? []).filter((s) => (!st || s.status === st) && (!q || `${s.name} ${s.phone} ${s.email} ${s.city}`.toLowerCase().includes(q.toLowerCase())));
  const count = (k: string) => (data ?? []).filter((s) => s.status === k).length;
  const mrr = (data ?? []).filter((s) => s.status === "active").reduce((t, s) => t + (Number(s.price) || 0), 0);

  async function act(s: any, action: string) {
    setBusy(`${action}:${s.id}`);
    try { await apiFetch(`/api/sites/${s.id}`, { method: "POST", json: { action } }); toast(action === "send_invoice" ? "Link de pagamento enviado no WhatsApp ✅" : "Mensagem com o site enviada no WhatsApp ✅"); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function saveEdit() {
    setBusy("edit");
    try {
      await apiFetch(`/api/sites/${edit.id}`, { method: "PATCH", json: { ...edit, services: String(edit.servicesText ?? "").split("\n"), hours: String(edit.hoursText ?? "").split("\n") } });
      toast("Site atualizado."); setEdit(null); reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function createManual() {
    setBusy("manual");
    try { await apiFetch("/api/sites", { method: "POST", json: manual }); toast("Site criado e no ar ✅"); setManual(null); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function genLink() {
    setBusy("pay");
    try {
      const payload = { siteId: pay.id, cpfCnpj: pay.document, email: pay.email };
      let r: any;
      const f = await fetch("/.netlify/functions/asaas-create-subscription", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), credentials: "include" }).catch(() => null);
      if (f && f.status !== 404) { r = await f.json().catch(() => ({})); if (!f.ok) throw new Error(r.error ?? `Erro ${f.status}`); }
      else r = await apiFetch("/api/sites/subscribe", { method: "POST", json: payload });
      setPay({ ...pay, invoiceUrl: r.invoiceUrl }); toast("Assinatura Asaas criada ✅"); reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function remove(s: any) {
    if (!confirm(`Excluir o site de "${s.name}"? O link deixa de funcionar.`)) return;
    await apiFetch(`/api/sites/${s.id}`, { method: "DELETE" }).catch((e) => toast((e as Error).message, "bad"));
    reload();
  }

  return (
    <>
      {node}
      <PageHeader title="Clientes de Sites" subtitle="Empresas do Google sem site: o site profissional é criado na hora (prévia no ar), você envia no WhatsApp e cobra R$ 39,90/mês pelo Asaas."
        actions={<><Button variant="ghost" onClick={reload}><RefreshCw className="h-4 w-4" /></Button><Button variant="ghost" onClick={() => setManual({ name: "", category: "", phone: "", email: "", address: "", city: "" })}><Plus className="h-4 w-4" /> Cadastrar manual</Button><Button onClick={() => setGoogle(true)}><Search className="h-4 w-4" /> Buscar no Google</Button></>} />

      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="kpi-vivid kpi-green"><div className="text-sm font-medium opacity-90">Receita recorrente</div><div className="mt-1 text-3xl font-extrabold">{brl(mrr)}</div><div className="text-xs font-semibold opacity-90">{count("active")} sites ativos</div></div>
        <div className="kpi-vivid kpi-blue"><div className="text-sm font-medium opacity-90">Prévias no ar</div><div className="mt-1 text-3xl font-extrabold">{count("preview")}</div><div className="text-xs font-semibold opacity-90">prontas para oferecer</div></div>
        <div className="kpi-vivid kpi-orange"><div className="text-sm font-medium opacity-90">Aguardando pagamento</div><div className="mt-1 text-3xl font-extrabold">{count("pending")}</div><div className="text-xs font-semibold opacity-90">link Asaas enviado</div></div>
        <div className="kpi-vivid kpi-purple"><div className="text-sm font-medium opacity-90">Inadimplentes</div><div className="mt-1 text-3xl font-extrabold">{count("overdue")}</div><div className="text-xs font-semibold opacity-90">cobrança vencida</div></div>
      </div>

      <Card>
        <div className="mb-3 flex flex-wrap gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome, telefone, e-mail, cidade…" className="max-w-sm" />
          <Select value={st} onChange={(e) => setSt(e.target.value)} className="w-56"><option value="">Todos os status</option>{Object.entries(STATUS).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</Select>
          <span className="ml-auto self-center text-xs text-muted">{list.length} clientes</span>
        </div>
        {loading && !data ? <Loading /> : error ? <ErrorBox error={error} /> : !list.length ? <Empty>Nenhum cliente ainda. Clique em “Buscar no Google” para importar empresas sem site.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted"><tr><th className="p-2">Nome</th><th className="p-2">Telefone</th><th className="p-2">E-mail</th><th className="p-2">Link</th><th className="p-2">Status</th><th className="p-2 text-right">Ações</th></tr></thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id} className="border-t border-line align-middle">
                    <td className="p-2"><div className="flex items-center gap-2"><span className="h-8 w-8 shrink-0 rounded-lg" style={{ background: s.color }} /><div><b>{s.name}</b><div className="flex items-center gap-1 text-[11px] text-muted">{s.category}{s.rating ? <> · <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />{Number(s.rating).toLocaleString("pt-BR")}</> : null}{s.city ? ` · ${s.city}` : ""}</div></div></div></td>
                    <td className="whitespace-nowrap p-2">{s.phone || "—"}</td>
                    <td className="p-2 text-xs">{s.email || <span className="text-muted">—</span>}</td>
                    <td className="p-2"><a href={s.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-accent hover:underline"><Globe className="h-3 w-3" />/s/{s.slug}</a></td>
                    <td className="p-2"><span className={cn("whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold", STATUS[s.status]?.cls)}>{s.status === "active" ? `Ativo - ${brl(s.price)}/mês` : STATUS[s.status]?.label ?? s.status}</span></td>
                    <td className="p-2">
                      <div className="flex flex-wrap justify-end gap-1">
                        <a href={s.url} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost" title="Abrir Site"><ExternalLink className="h-3.5 w-3.5" /> Abrir</Button></a>
                        <Button size="sm" variant="ghost" title="Editar Informações do Site" onClick={() => setEdit({ ...s, servicesText: (s.services ?? []).join("\n"), hoursText: (s.hours ?? []).join("\n") })}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="sm" variant="ghost" title="Gerar Link Asaas R$ 39,90" onClick={() => setPay({ id: s.id, name: s.name, document: s.document ?? "", email: s.email ?? "", invoiceUrl: s.invoiceUrl, price: s.price })}><Wallet className="h-3.5 w-3.5" /> Asaas</Button>
                        <Button size="sm" title="Enviar no WhatsApp" onClick={() => act(s, "whatsapp")} loading={busy === `whatsapp:${s.id}`} disabled={!s.whatsapp}><WhatsAppLogo className="h-3.5 w-3.5" /> Enviar</Button>
                        <Button size="sm" variant="ghost" onClick={() => remove(s)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={google} onClose={() => setGoogle(false)} title="Google Meu Negócio – empresas sem site" wide>
        <GooglePlacesSearch toast={toast} onImported={() => { reload(); }} />
      </Modal>

      <Modal open={!!manual} onClose={() => setManual(null)} title="Cadastrar cliente de site">
        {manual && (
          <div className="space-y-3">
            {[["name", "Nome da empresa"], ["category", "Categoria (ex.: Pizzaria)"], ["phone", "Telefone / WhatsApp"], ["email", "E-mail"], ["address", "Endereço"], ["city", "Cidade"]].map(([k, l]) => (
              <div key={k}><Label>{l}</Label><Input value={manual[k]} onChange={(e) => setManual({ ...manual, [k]: e.target.value })} /></div>
            ))}
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setManual(null)}>Cancelar</Button><Button onClick={createManual} loading={busy === "manual"} disabled={!manual.name.trim()}>Criar site</Button></div>
          </div>
        )}
      </Modal>

      <Modal open={!!edit} onClose={() => setEdit(null)} title="Editar Informações do Site" wide>
        {edit && (
          <div className="grid gap-3 sm:grid-cols-2">
            {[["name", "Nome"], ["category", "Categoria"], ["phone", "Telefone"], ["whatsapp", "WhatsApp (com DDD)"], ["email", "E-mail"], ["document", "CPF/CNPJ"], ["address", "Endereço"], ["city", "Cidade"], ["paymentLink", "Link de pagamento exibido no site (opcional)"]].map(([k, l]) => (
              <div key={k}><Label>{l}</Label><Input value={edit[k] ?? ""} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></div>
            ))}
            <div><Label>Cor do site</Label><div className="flex gap-2"><input type="color" value={edit.color} onChange={(e) => setEdit({ ...edit, color: e.target.value })} className="h-10 w-14 cursor-pointer rounded-lg border border-line bg-transparent" /><Input value={edit.color} onChange={(e) => setEdit({ ...edit, color: e.target.value })} /></div></div>
            <div className="sm:col-span-2"><Label>Descrição dos serviços</Label><Textarea rows={3} value={edit.description ?? ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></div>
            <div><Label hint="um por linha">Serviços</Label><Textarea rows={5} value={edit.servicesText} onChange={(e) => setEdit({ ...edit, servicesText: e.target.value })} /></div>
            <div><Label hint="um dia por linha">Horário de funcionamento</Label><Textarea rows={5} value={edit.hoursText} onChange={(e) => setEdit({ ...edit, hoursText: e.target.value })} /></div>
            <div><Label>Mensalidade (R$)</Label><Input type="number" step="0.01" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} /></div>
            <div><Label>Status</Label><Select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>{Object.entries(STATUS).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</Select></div>
            <div className="flex justify-end gap-2 sm:col-span-2"><a href={edit.url} target="_blank" rel="noreferrer"><Button variant="ghost"><ExternalLink className="h-4 w-4" /> Ver site</Button></a><Button onClick={saveEdit} loading={busy === "edit"}>Salvar</Button></div>
          </div>
        )}
      </Modal>

      <Modal open={!!pay} onClose={() => setPay(null)} title={`Gerar Link Asaas ${brl(pay?.price ?? 39.9)}/mês – ${pay?.name ?? ""}`}>
        {pay && (
          <div className="space-y-3">
            <p className="text-sm text-muted">Cria a assinatura mensal “Site Profissional + Hospedagem” no Asaas (Pix, cartão ou boleto). Quando o cliente pagar, o status muda sozinho para Ativo e a receita entra no Financeiro.</p>
            <div><Label>CPF ou CNPJ do cliente</Label><Input value={pay.document} onChange={(e) => setPay({ ...pay, document: e.target.value })} /></div>
            <div><Label>E-mail do cliente</Label><Input type="email" value={pay.email} onChange={(e) => setPay({ ...pay, email: e.target.value })} /></div>
            {pay.invoiceUrl && (
              <div className="rounded-xl border border-accent/40 bg-accent/8 p-3 text-sm">
                <div className="mb-1 font-semibold">Link de pagamento:</div>
                <a href={pay.invoiceUrl} target="_blank" rel="noreferrer" className="break-all text-accent">{pay.invoiceUrl}</a>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(pay.invoiceUrl); toast("Link copiado."); }}><Copy className="h-3.5 w-3.5" /> Copiar</Button>
                  <Button size="sm" onClick={() => act({ id: pay.id }, "send_invoice")} loading={busy === `send_invoice:${pay.id}`}><Send className="h-3.5 w-3.5" /> Enviar no WhatsApp</Button>
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setPay(null)}>Fechar</Button><Button onClick={genLink} loading={busy === "pay"} disabled={!pay.document.trim() || !pay.email.trim()}><Wallet className="h-4 w-4" /> {pay.invoiceUrl ? "Gerar novamente" : "Gerar link"}</Button></div>
          </div>
        )}
      </Modal>
    </>
  );
}
