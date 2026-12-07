"use client";
import { useEffect, useState } from "react";
import { UserPlus, Pencil, Trash2, Save, KeyRound, Copy, Calculator, Users, ShieldCheck, Power, Trophy, Receipt, Eye, Send, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { SectionTabs } from "@/components/SectionTabs";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Switch, useApi, useToast } from "@/components/ui";
import { dateTimeBR, brl } from "@/lib/format";
import Link from "next/link";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Toast = (t: string, tone?: "ok" | "bad") => void;
const EMPTY = { name: "", whatsapp: "", email: "", commissionPct: "30", pixKey: "", active: true, walletId: "" };

function SellerModal({ seller, onClose, onSaved, toast }: { seller: any | null; onClose: () => void; onSaved: (created?: any) => void; toast: Toast }) {
  const [f, setF] = useState<any>(seller ? { ...seller, commissionPct: String(seller.commissionPct) } : EMPTY);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const json = { ...f, commissionPct: Number(String(f.commissionPct).replace(",", ".")), ...(f.code ? {} : { code: undefined }) };
      if (seller) { await apiFetch(`/api/sellers/${seller.id}`, { method: "PATCH", json }); toast("Vendedor atualizado."); onSaved(); }
      else { const c = await apiFetch<any>("/api/sellers", { method: "POST", json }); toast("Vendedor cadastrado com código e acesso ao painel."); onSaved(c); }
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={seller ? "Editar vendedor" : "Novo vendedor"}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><Label>Nome Completo</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></div>
        <div><Label>WhatsApp</Label><Input value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} placeholder="5511988888888" /></div>
        <div><Label>E-mail</Label><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><Label>Percentual de Comissão (%)</Label><Input type="number" step="0.1" min={0} max={100} value={f.commissionPct} onChange={(e) => setF({ ...f, commissionPct: e.target.value })} /></div>
        <div><Label hint="usado nos links ?src=">Código do vendedor</Label><Input value={f.code ?? ""} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="gerado automaticamente" /></div>
        <div><Label>Chave Pix</Label><Input value={f.pixKey} onChange={(e) => setF({ ...f, pixKey: e.target.value })} placeholder="CPF, e-mail, telefone ou aleatória" /></div>
        <div><Label hint="(o vendedor pode preencher pelo painel dele)">Asaas Wallet ID</Label><Input className="font-mono text-xs" value={f.walletId ?? ""} onChange={(e) => setF({ ...f, walletId: e.target.value })} placeholder="split automático das comissões" /></div>
        <div className="flex items-center gap-2 sm:col-span-2"><Switch checked={f.active} onChange={(v) => setF({ ...f, active: v })} /><span className="text-sm">{f.active ? "Ativo" : "Inativo"}</span></div>
      </div>
      <Button className="mt-4" onClick={save} loading={busy} disabled={!f.name.trim()}><Save className="h-4 w-4" /> Salvar</Button>
    </Modal>
  );
}

function Sellers({ toast }: { toast: Toast }) {
  const { data, loading, error, reload } = useApi<any[]>("/api/sellers");
  const [edit, setEdit] = useState<any | "new" | null>(null);
  const [cred, setCred] = useState<any>(null);
  async function genLogin(s: any) {
    const email = s.email || prompt(`E-mail de login para ${s.name}:`) || "";
    if (!email) return;
    try { setCred({ ...(await apiFetch<any>(`/api/sellers/${s.id}/login`, { method: "POST", json: { email } })), name: s.name }); reload(); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  async function sendAccess(s: any) {
    if (!s.whatsapp) { toast("Cadastre o WhatsApp do vendedor.", "bad"); return; }
    if (!confirm(`Enviar acesso e links para o WhatsApp de ${s.name}? Uma nova senha será gerada.`)) return;
    try { const r = await apiFetch<any>(`/api/sellers/${s.id}/send-access`, { method: "POST" }); setCred({ ...r, name: s.name }); toast("Acesso e links enviados no WhatsApp ✅"); reload(); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  async function settle(s: any) {
    if (!confirm(`Marcar ${brl(s.pendingCommission)} de comissão de ${s.name} como acertada (pago por Pix/transferência)?`)) return;
    try { await apiFetch(`/api/sellers/${s.id}/settle`, { method: "POST" }); toast("Comissões marcadas como acertadas."); reload(); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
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
            <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Nome</th><th>Código</th><th>WhatsApp</th><th>E-mail / login</th><th>Comissão</th><th>Wallet ID Asaas</th><th>Pendente</th><th>Status</th><th /></tr></thead>
            <tbody>{data.map((s) => (
              <tr key={s.id} className="border-t border-line">
                <td className="py-2 font-medium">{s.name}</td>
                <td><span className="rounded bg-accent/12 px-1.5 py-0.5 font-mono text-[11px] font-bold text-accent">{s.code}</span></td>
                <td className="font-mono text-xs">{s.whatsapp || "—"}</td>
                <td className="text-xs">{s.email || "—"}{s.login ? <div className="text-[10px] text-ok">● acesso criado</div> : null}</td>
                <td><Badge tone="accent">{s.commissionPct}%</Badge></td>
                <td className="max-w-[170px] text-xs">{s.walletId ? <span className="flex items-center gap-1 text-ok"><CheckCircle2 className="h-3.5 w-3.5 shrink-0" /><span className="truncate font-mono">{s.walletId}</span></span> : <span className="text-warn">aguardando o vendedor</span>}</td>
                <td className="text-xs">{s.pendingCommission > 0 ? <button onClick={() => settle(s)} title="Comissão Pendente de Wallet ID – clique para marcar como acertada" className="font-semibold text-warn hover:underline">{brl(s.pendingCommission)} ({s.pendingCount})</button> : <span className="text-muted">—</span>}</td>
                <td><button onClick={() => toggle(s)} title="Ativar/Desativar"><Badge tone={s.active ? "ok" : "neutral"}><Power className="mr-1 h-3 w-3" />{s.active ? "Ativo" : "Inativo"}</Badge></button></td>
                <td className="whitespace-nowrap text-right"><Button size="sm" variant="ghost" title="Enviar Acesso & Links no WhatsApp do Vendedor" onClick={() => sendAccess(s)}><Send className="h-3.5 w-3.5 text-[#25D366]" /></Button><Button size="sm" variant="ghost" title="Gerar login do vendedor" onClick={() => genLogin(s)}><KeyRound className="h-3.5 w-3.5" /></Button><Link href={`/vendedor?seller=${s.id}`}><Button size="sm" variant="ghost" title="Ver painel do vendedor"><Eye className="h-3.5 w-3.5" /></Button></Link><Button size="sm" variant="ghost" onClick={() => setEdit(s)}><Pencil className="h-3.5 w-3.5" /></Button><Button size="sm" variant="ghost" className="text-bad" onClick={() => remove(s)}><Trash2 className="h-3.5 w-3.5" /></Button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-muted">Atribua o vendedor ao criar um link ou direto no <Link href="/financeiro" className="text-accent">Financeiro Asaas</Link>. A comissão é calculada sobre o valor pago, com o percentual do vendedor no momento da atribuição.</p>
      {cred && (
        <div className="mt-3 space-y-2 rounded-xl border border-accent/30 bg-accent/5 p-3 text-sm">
          <div className="font-semibold text-accent">Acesso de {cred.name} {cred.sent ? "enviado" : "criado"} — {cred.sent ? "a senha abaixo é a nova" : "envie no WhatsApp ou copie (a senha não aparece de novo)"}</div>
          <div className="font-mono text-xs">Endereço: {window.location.origin}/login<br />E-mail: {cred.email}<br />Senha: {cred.password}</div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(`Acesso ao painel de vendas\n${window.location.origin}/login\nE-mail: ${cred.email}\nSenha: ${cred.password}`); toast("Copiado!"); }}><Copy className="h-3.5 w-3.5" /> Copiar acesso</Button>
            {cred.id && !cred.sent && <Button size="sm" onClick={() => { const s = (data ?? []).find((x: any) => x.id === cred.id); if (s) sendAccess(s); }}><Send className="h-3.5 w-3.5" /> Enviar Acesso & Links no WhatsApp do Vendedor</Button>}
            {cred.sent && <span className="text-xs font-semibold text-ok">✓ Enviado no WhatsApp</span>}
          </div>
        </div>
      )}
      {edit && <SellerModal seller={edit === "new" ? null : edit} onClose={() => setEdit(null)} onSaved={(c) => { setEdit(null); reload(); if (c?.credentials) setCred({ ...c.credentials, name: c.name, id: c.id, whatsapp: c.whatsapp }); }} toast={toast} />}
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

function SalesBoard({ toast }: { toast: Toast }) {
  const [period, setPeriod] = useState("month");
  const { data, loading, error, reload } = useApi<any>(`/api/sellers/stats?period=${period}`);
  useEffect(() => { const t = setInterval(reload, 30000); return () => clearInterval(t); }, [reload]);
  async function attribute(r: any, sellerId: string) {
    try { await apiFetch("/api/sellers/attribute", { method: "POST", json: { kind: r.kind, id: r.id, sellerId: sellerId || null } }); toast("Venda atribuída."); reload(); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  const tot = (data?.stats ?? []).reduce((a: any, s: any) => ({ total: a.total + s.total, count: a.count + s.count, commission: a.commission + s.commission }), { total: 0, count: 0, commission: 0 });
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="kpi-vivid kpi-green"><div className="text-sm font-medium opacity-90">Total faturado pelos vendedores</div><div className="mt-1 text-3xl font-extrabold">{brl(tot.total)}</div><div className="text-xs font-semibold opacity-90">{period === "month" ? "neste mês" : "desde o início"}</div></div>
        <div className="kpi-vivid kpi-blue"><div className="text-sm font-medium opacity-90">Quantidade de vendas</div><div className="mt-1 text-3xl font-extrabold">{tot.count}</div><div className="text-xs font-semibold opacity-90">Asaas · InfinitePay · Hotmart · PerfectPay</div></div>
        <div className="kpi-vivid kpi-orange"><div className="text-sm font-medium opacity-90">Comissões a pagar</div><div className="mt-1 text-3xl font-extrabold">{brl(tot.commission)}</div><div className="text-xs font-semibold opacity-90">atualiza a cada 30 s</div></div>
      </div>
      <Card title="Faturamento por vendedor" icon={<Trophy className="h-4 w-4" />} actions={<Select value={period} onChange={(e) => setPeriod(e.target.value)} className="w-40"><option value="month">Este mês</option><option value="all">Desde o início</option></Select>}>
        {loading && !data ? <Loading /> : error ? <ErrorBox error={error} /> : !data.stats.length ? <Empty>Cadastre vendedores abaixo.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">#</th><th>Vendedor</th><th>Total faturado</th><th>Vendas</th><th>Comissão a receber</th><th>Por origem</th></tr></thead>
              <tbody>{[...data.stats].sort((a: any, b: any) => b.total - a.total).map((s: any, i: number) => (
                <tr key={s.seller.id} className="border-t border-line">
                  <td className="py-2 text-lg">{["🥇", "🥈", "🥉"][i] ?? i + 1}</td>
                  <td><b>{s.seller.name}</b> <span className="font-mono text-[10px] text-muted">{s.seller.code}</span></td>
                  <td className="font-bold">{brl(s.total)}</td><td>{s.count}</td><td className="font-bold text-ok">{brl(s.commission)}</td>
                  <td className="text-[11px] text-muted">{Object.entries(s.bySource).map(([k, v]: any) => `${k}: ${brl(v)}`).join(" · ") || "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
      <Card title="Vendas recentes – atribuir ao vendedor" icon={<Receipt className="h-4 w-4" />}>
        {!data?.recent?.length ? <Empty>As vendas do Asaas, Hotmart e PerfectPay aparecem aqui.</Empty> : (
          <div className="max-h-96 overflow-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="sticky top-0 bg-panel text-left text-xs uppercase text-muted"><tr><th className="py-2">Origem</th><th>Produto / cliente</th><th>Valor</th><th>Data</th><th>Vendedor</th></tr></thead>
              <tbody>{data.recent.map((r: any) => (
                <tr key={r.kind + r.id} className="border-t border-line">
                  <td className="py-1.5"><Badge tone="accent">{r.platform}</Badge>{r.status === "refunded" && <Badge tone="bad">estornada</Badge>}</td>
                  <td className="max-w-[260px] truncate text-xs">{r.product || "—"}<span className="block text-muted">{r.buyer}</span></td>
                  <td className="font-semibold">{brl(r.value)}</td><td className="text-xs text-muted">{dateTimeBR(r.at)}</td>
                  <td><Select value={r.sellerId ?? ""} onChange={(e) => attribute(r, e.target.value)} className="w-44 py-1 text-xs"><option value="">— sem vendedor —</option>{data.sellers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

export default function Page() {
  const { toast, node } = useToast();
  return (
    <>
      {node}
      <SectionTabs area="escritorio" />
      <PageHeader title="Equipe & Comissões" subtitle="Vendedores com comissão automática e acesso restrito do contador." actions={<Link href="/contabil"><Button variant="ghost"><Calculator className="h-4 w-4" /> Relatório Contábil</Button></Link>} />
      <div className="grid gap-4">
        <SalesBoard toast={toast} />
        <Sellers toast={toast} />
        <Accountant toast={toast} />
      </div>
    </>
  );
}
