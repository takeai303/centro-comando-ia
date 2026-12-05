"use client";
import { useEffect, useState } from "react";
import { Users, Plus, LogIn, Pencil, Ban, CheckCircle, Trash2, Save } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Stat, useApi, useToast } from "@/components/ui";
import { MODULES, type ModuleId } from "@/lib/modules";
import { dateBR } from "@/lib/format";
import { LogoUpload } from "@/components/LogoUpload";

type Client = { id: string; company: string; name: string; email: string; status: "ACTIVE" | "BLOCKED"; modules: ModuleId[]; waLimit?: number; users: number; hasLogo: boolean; logoVersion: string; createdAt: string };
type Form = { company: string; name: string; email: string; password: string; status: "ACTIVE" | "BLOCKED"; modules: ModuleId[]; logo?: string | null; waLimit: number };

const EMPTY: Form = { company: "", name: "", email: "", password: "", status: "ACTIVE", modules: MODULES.map((m) => m.id).filter((m) => m !== "global_keys"), logo: null, waLimit: 1 };

function ClientForm({ initial, id, onClose, onSaved, toast }: { initial: Form; id?: string; onClose: () => void; onSaved: () => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const [f, setF] = useState<Form>(initial);
  const [busy, setBusy] = useState(false);
  const [logoTouched, setLogoTouched] = useState(false);
  // carrega a logo atual ao editar
  useEffect(() => {
    if (!id || f.logo !== undefined) return;
    fetch(`/api/org/logo/${id}`).then(async (r) => {
      if (!r.ok) return setF((x) => ({ ...x, logo: null }));
      const fr = new FileReader();
      fr.onload = () => setF((x) => ({ ...x, logo: String(fr.result) }));
      fr.readAsDataURL(await r.blob());
    });
  }, [id, f.logo]);
  const toggle = (m: ModuleId) => setF({ ...f, modules: f.modules.includes(m) ? f.modules.filter((x) => x !== m) : [...f.modules, m] });
  async function save() {
    setBusy(true);
    try {
      const { logo, ...rest } = f;
      if (id) await apiFetch(`/api/admin/clients/${id}`, { method: "PATCH", json: { ...rest, password: f.password || undefined, ...(logoTouched ? { logo } : {}) } });
      else await apiFetch("/api/admin/clients", { method: "POST", json: { ...rest, logo } });
      toast(id ? "Cliente atualizado." : "Cliente criado. Envie o e-mail e a senha inicial para ele.");
      onSaved();
      onClose();
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title={id ? "Editar cliente" : "Novo cliente"}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>Nome do responsável</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div><Label>Empresa</Label><Input value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></div>
        <div><Label>E-mail de login</Label><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><Label hint={id ? "(deixe vazio para manter)" : undefined}>{id ? "Nova senha" : "Senha inicial"}</Label><Input type="text" autoComplete="off" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="mín. 6 caracteres" /></div>
        <div><Label>Status</Label>
          <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Form["status"] })}>
            <option value="ACTIVE">Ativo</option><option value="BLOCKED">Bloqueado</option>
          </Select>
        </div>
        <div><Label>Limite de Conexões WhatsApp (QR Codes)</Label>
          <Select value={String(f.waLimit ?? 1)} onChange={(e) => setF({ ...f, waLimit: Number(e.target.value) })}>
            <option value="1">1 conexão (Padrão)</option><option value="2">2 conexões</option><option value="3">3 conexões</option><option value="4">4 conexões</option>
          </Select>
        </div>
      </div>
      <div className="mt-4">
        <Label>Logo do cliente</Label>
        <LogoUpload value={f.logo ?? null} onChange={(v) => { setLogoTouched(true); setF({ ...f, logo: v }); }} />
      </div>
      <div className="mt-4">
        <Label>Funções liberadas (permissões)</Label>
        <div className="grid gap-2 sm:grid-cols-2">
          {MODULES.map((m) => (
            <label key={m.id} className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-bg/40 px-3 py-2 text-sm hover:border-accent/40">
              <input type="checkbox" checked={f.modules.includes(m.id)} onChange={() => toggle(m.id)} className="accent-emerald-400" /> {m.label}
            </label>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-muted">Centro de Comando e Configurações aparecem sempre. “Treinamento & Comando da IA” aparece quando WhatsApp ou Instagram estiver liberado. “Usar Chaves Globais” faz o cliente usar as suas chaves de OpenAI, Gemini e ElevenLabs quando ele não cadastrar as próprias.</p>
      </div>
      <Button className="mt-5" onClick={save} loading={busy}><Save className="h-4 w-4" /> {id ? "Salvar alterações" : "Criar cliente"}</Button>
    </Modal>
  );
}

export default function Page() {
  const { data, error, loading, reload } = useApi<Client[]>("/api/admin/clients");
  const [form, setForm] = useState<{ initial: Form; id?: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const { toast, node } = useToast();

  async function impersonate(c: Client) {
    setBusy(c.id + "imp");
    try {
      await apiFetch("/api/admin/impersonate", { method: "POST", json: { orgId: c.id } });
      window.location.href = "/";
    } catch (e) {
      toast((e as Error).message, "bad");
      setBusy(null);
    }
  }
  async function setStatus(c: Client, status: Client["status"]) {
    setBusy(c.id + "st");
    try { await apiFetch(`/api/admin/clients/${c.id}`, { method: "PATCH", json: { status } }); toast(status === "BLOCKED" ? "Acesso suspenso." : "Acesso reativado."); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function remove(c: Client) {
    if (!confirm(`Excluir ${c.company}? Isso apaga o usuário e TODOS os dados e chaves deste cliente. Não dá para desfazer.`)) return;
    setBusy(c.id + "del");
    try { await apiFetch(`/api/admin/clients/${c.id}`, { method: "DELETE" }); toast("Cliente excluído."); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }

  const list = (data ?? []).filter((c) => `${c.company} ${c.name} ${c.email}`.toLowerCase().includes(q.toLowerCase()));
  const active = (data ?? []).filter((c) => c.status === "ACTIVE").length;

  return (
    <>
      {node}
      <PageHeader title="Gerenciar Clientes" subtitle="Crie acessos, libere módulos, suspenda ou entre no painel de qualquer cliente para dar suporte."
        actions={<Button onClick={() => setForm({ initial: EMPTY })}><Plus className="h-4 w-4" /> Novo cliente</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="Clientes" value={data?.length ?? "-"} tone="accent" />
        <Stat label="Ativos" value={data ? active : "-"} tone="ok" />
        <Stat label="Bloqueados" value={data ? data.length - active : "-"} tone="bad" />
      </div>
      <Card title="Clientes" icon={<Users className="h-4 w-4" />} actions={<Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar..." className="w-48 py-1 text-xs" />}>
        {loading ? <Loading /> : error ? <ErrorBox error={error} /> : !list.length ? <Empty>Nenhum cliente ainda. Clique em “Novo cliente”.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted">
                <tr><th className="py-2">Empresa</th><th>Responsável</th><th>E-mail</th><th>Módulos</th><th>Status</th><th>Criado</th><th className="text-right">Ações</th></tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id} className="border-t border-line align-middle">
                    <td className="py-2.5 font-medium">
                      <div className="flex items-center gap-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {c.hasLogo ? <img src={`/api/org/logo/${c.id}?v=${c.logoVersion}`} alt="" className="h-7 w-12 rounded object-contain" /> : <span className="flex h-7 w-12 items-center justify-center rounded bg-panel-2 text-[10px] text-muted">logo</span>}
                        {c.company}
                      </div>
                    </td>
                    <td>{c.name}</td>
                    <td className="text-muted">{c.email}</td>
                    <td><div className="flex max-w-xs flex-wrap gap-1">{c.modules.length ? c.modules.map((m) => <Badge key={m} tone="violet">{MODULES.find((x) => x.id === m)?.label.replace(/ \(.*\)/, "")}</Badge>) : <span className="text-xs text-muted">nenhum</span>}</div></td>
                    <td><Badge tone={c.status === "ACTIVE" ? "ok" : "bad"}>{c.status === "ACTIVE" ? "Ativo" : "Bloqueado"}</Badge></td>
                    <td className="font-mono text-xs text-muted">{dateBR(c.createdAt)}</td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" onClick={() => impersonate(c)} loading={busy === c.id + "imp"} title="Acessar como cliente"><LogIn className="h-3.5 w-3.5" /> Acessar</Button>
                        <Button size="sm" variant="ghost" title="Editar" onClick={() => setForm({ id: c.id, initial: { company: c.company, name: c.name, email: c.email, password: "", status: c.status, modules: c.modules, logo: c.hasLogo ? undefined : null, waLimit: c.waLimit ?? 1 } })}><Pencil className="h-3.5 w-3.5" /></Button>
                        {c.status === "ACTIVE"
                          ? <Button size="sm" variant="ghost" title="Suspender" loading={busy === c.id + "st"} onClick={() => setStatus(c, "BLOCKED")}><Ban className="h-3.5 w-3.5" /></Button>
                          : <Button size="sm" variant="success" title="Reativar" loading={busy === c.id + "st"} onClick={() => setStatus(c, "ACTIVE")}><CheckCircle className="h-3.5 w-3.5" /></Button>}
                        <Button size="sm" variant="danger" title="Excluir" loading={busy === c.id + "del"} onClick={() => remove(c)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {form && <ClientForm initial={form.initial} id={form.id} onClose={() => setForm(null)} onSaved={reload} toast={toast} />}
    </>
  );
}
