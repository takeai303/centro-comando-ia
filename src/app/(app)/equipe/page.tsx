"use client";
import { useEffect, useState } from "react";
import { UserPlus, Pencil, Trash2, Save, KeyRound, Copy, Calculator, Users, ShieldCheck, Power } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Switch, useApi, useToast } from "@/components/ui";
import { dateTimeBR } from "@/lib/format";
import Link from "next/link";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Toast = (t: string, tone?: "ok" | "bad") => void;
const EMPTY = { name: "", whatsapp: "", email: "", commissionPct: "10", pixKey: "", active: true };

function SellerModal({ seller, onClose, onSaved, toast }: { seller: any | null; onClose: () => void; onSaved: () => void; toast: Toast }) {
  const [f, setF] = useState<any>(seller ? { ...seller, commissionPct: String(seller.commissionPct) } : EMPTY);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const json = { ...f, commissionPct: Number(String(f.commissionPct).replace(",", ".")) };
      if (seller) await apiFetch(`/api/sellers/${seller.id}`, { method: "PATCH", json });
      else await apiFetch("/api/sellers", { method: "POST", json });
      toast(seller ? "Vendedor atualizado." : "Vendedor cadastrado.");
      onSaved();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={seller ? "Editar vendedor" : "Novo vendedor"}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><Label>Nome Completo</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></div>
        <div><Label>WhatsApp</Label><Input value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} placeholder="5511988888888" /></div>
        <div><Label>E-mail</Label><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><Label>Percentual de Comissão (%)</Label><Input type="number" step="0.1" min={0} max={100} value={f.commissionPct} onChange={(e) => setF({ ...f, commissionPct: e.target.value })} /></div>
        <div><Label>Chave Pix</Label><Input value={f.pixKey} onChange={(e) => setF({ ...f, pixKey: e.target.value })} placeholder="CPF, e-mail, telefone ou aleatória" /></div>
        <div className="flex items-center gap-2 sm:col-span-2"><Switch checked={f.active} onChange={(v) => setF({ ...f, active: v })} /><span className="text-sm">{f.active ? "Ativo" : "Inativo"}</span></div>
      </div>
      <Button className="mt-4" onClick={save} loading={busy} disabled={!f.name.trim()}><Save className="h-4 w-4" /> Salvar</Button>
    </Modal>
  );
}

function Sellers({ toast }: { toast: Toast }) {
  const { data, loading, error, reload } = useApi<any[]>("/api/sellers");
  const [edit, setEdit] = useState<any | "new" | null>(null);
  async function toggle(s: any) {
    try { await apiFetch(`/api/sellers/${s.id}`, { method: "PATCH", json: { active: !s.active } }); reload(); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  async function remove(s: any) {
    if (!confirm(`Excluir ${s.name}? As vendas dele continuam no histórico, sem vendedor.`)) return;
    try { await apiFetch(`/api/sellers/${s.id}`, { method: "DELETE" }); toast("Vendedor excluído."); reload(); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  return (
    <Card title="Vendedores" icon={<Users className="h-4 w-4" />} actions={<Button size="sm" onClick={() => setEdit("new")}><UserPlus className="h-3.5 w-3.5" /> Novo vendedor</Button>}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : !data?.length ? <Empty>Nenhum vendedor ainda. Cadastre para atribuir vendas e calcular comissões automaticamente.</Empty> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Nome</th><th>WhatsApp</th><th>E-mail</th><th>Comissão</th><th>Chave Pix</th><th>Status</th><th /></tr></thead>
            <tbody>{data.map((s) => (
              <tr key={s.id} className="border-t border-line">
                <td className="py-2 font-medium">{s.name}</td>
                <td className="font-mono text-xs">{s.whatsapp || "—"}</td>
                <td className="text-xs">{s.email || "—"}</td>
                <td><Badge tone="accent">{s.commissionPct}%</Badge></td>
                <td className="max-w-[160px] truncate font-mono text-xs text-muted">{s.pixKey || "—"}</td>
                <td><button onClick={() => toggle(s)} title="Ativar/Desativar"><Badge tone={s.active ? "ok" : "neutral"}><Power className="mr-1 h-3 w-3" />{s.active ? "Ativo" : "Inativo"}</Badge></button></td>
                <td className="text-right"><Button size="sm" variant="ghost" onClick={() => setEdit(s)}><Pencil className="h-3.5 w-3.5" /></Button><Button size="sm" variant="ghost" className="text-bad" onClick={() => remove(s)}><Trash2 className="h-3.5 w-3.5" /></Button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-muted">Atribua o vendedor ao criar um link ou direto na tabela de vendas da <Link href="/infinitepay" className="text-accent">InfinitePay</Link>. A comissão é calculada sobre o valor pago, com o percentual do vendedor no momento da atribuição.</p>
      {edit && <SellerModal seller={edit === "new" ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} toast={toast} />}
    </Card>
  );
}

function Accountant({ toast }: { toast: Toast }) {
  const { data, loading, error, reload } = useApi<any>("/api/accountant");
  const [f, setF] = useState({ name: "", office: "", email: "", whatsapp: "" });
  const [busy, setBusy] = useState<string | null>(null);
  const [cred, setCred] = useState<{ email: string; password: string } | null>(null);
  useEffect(() => { if (data) setF({ name: data.name ?? "", office: data.office ?? "", email: data.email ?? "", whatsapp: data.whatsapp ?? "" }); }, [data]);
  async function save() {
    setBusy("save");
    try { await apiFetch("/api/accountant", { method: "POST", json: f }); toast("Dados do contador salvos."); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function genLogin() {
    if (data?.login && !confirm("Gerar uma nova senha? A senha anterior deixa de funcionar.")) return;
    setBusy("login");
    try {
      await apiFetch("/api/accountant", { method: "POST", json: f });
      setCred(await apiFetch<any>("/api/accountant/login", { method: "POST" }));
      reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function revoke() {
    if (!confirm("Remover o acesso do contador?")) return;
    setBusy("revoke");
    try { await apiFetch("/api/accountant/login", { method: "DELETE" }); toast("Acesso removido."); setCred(null); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  return (
    <Card title="Contador" icon={<Calculator className="h-4 w-4" />}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label>Nome</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
            <div><Label>Escritório</Label><Input value={f.office} onChange={(e) => setF({ ...f, office: e.target.value })} /></div>
            <div><Label>E-mail (login)</Label><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
            <div><Label>WhatsApp</Label><Input value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} placeholder="5511988888888" /></div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={save} loading={busy === "save"}><Save className="h-4 w-4" /> Salvar</Button>
            <Button variant="ghost" onClick={genLogin} loading={busy === "login"} disabled={!f.email}><KeyRound className="h-4 w-4" /> {data?.login ? "Gerar nova senha" : "Gerar login do contador"}</Button>
            {data?.login && <Button variant="danger" onClick={revoke} loading={busy === "revoke"}>Remover acesso</Button>}
          </div>
          {data?.login && <p className="mt-3 text-xs text-muted">Login ativo: <b className="text-ink">{data.login.email}</b> (criado em {dateTimeBR(data.login.createdAt)})</p>}
          {cred && (
            <div className="mt-3 space-y-2 rounded-xl border border-accent/30 bg-accent/5 p-3 text-sm">
              <div className="font-semibold text-accent">Acesso criado — copie e envie ao contador (a senha não aparece de novo)</div>
              <div className="font-mono text-xs">Endereço: {typeof window !== "undefined" ? window.location.origin : ""}/login<br />E-mail: {cred.email}<br />Senha: {cred.password}</div>
              <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(`Acesso ao painel\n${window.location.origin}/login\nE-mail: ${cred.email}\nSenha: ${cred.password}`); toast("Copiado!"); }}><Copy className="h-3.5 w-3.5" /> Copiar acesso</Button>
            </div>
          )}
          <div className="mt-4 flex gap-2 rounded-xl border border-line bg-bg/40 p-3 text-xs text-muted">
            <ShieldCheck className="h-4 w-4 shrink-0 text-accent" />
            <span>Perfil <b>Contador</b> é somente leitura: vê o Relatório Contábil e as vendas, exporta planilhas, mas não cria links, não exclui vendas e não acessa chaves de API nem configurações.</span>
          </div>
        </>
      )}
    </Card>
  );
}

export default function Page() {
  const { toast, node } = useToast();
  return (
    <>
      {node}
      <PageHeader title="Equipe & Comissões" subtitle="Vendedores com comissão automática e acesso restrito do contador." actions={<Link href="/contabil"><Button variant="ghost"><Calculator className="h-4 w-4" /> Relatório Contábil</Button></Link>} />
      <div className="grid gap-4">
        <Sellers toast={toast} />
        <Accountant toast={toast} />
      </div>
    </>
  );
}
