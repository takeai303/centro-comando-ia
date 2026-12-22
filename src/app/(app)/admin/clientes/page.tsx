"use client";
import { useEffect, useState } from "react";
import { Users, Plus, LogIn, Pencil, Ban, CheckCircle, Trash2, Save, Link2, Copy, CalendarPlus } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Stat, Switch, useApi, useToast } from "@/components/ui";
import { CHECKOUT_LINKS, MODULES, PLANS_ALL as PLANS, PLAN_BY_ID, DEFAULT_PLAN_PRICES, planModules, type ModuleId, type PlanTier, type PlanPrices } from "@/lib/modules";
import { dateBR, dateTimeBR } from "@/lib/format";
import { LogoUpload } from "@/components/LogoUpload";

type Client = {
  id: string; company: string; name: string; email: string; status: "ACTIVE" | "BLOCKED"; modules: ModuleId[]; waLimit?: number; users: number; hasLogo: boolean; logoVersion: string; createdAt: string;
  plan: string; expiresAt: string | null; autoBlock: boolean; blockedReason: string; source: string; phone: string; document: string; lastSeenAt: string | null; online: boolean;
  agentLimit: number; planTier: string; keysIncluded: boolean; sector: string; referralCode: string; referralSplit: string;
};
type Form = { company: string; name: string; email: string; password: string; status: "ACTIVE" | "BLOCKED"; modules: ModuleId[]; logo?: string | null; waLimit: number; plan: string; expiresAt: string; autoBlock: boolean; phone: string; agentLimit: number; planTier: string; keysIncluded: boolean };

const EMPTY: Form = { company: "", name: "", email: "", password: "", status: "ACTIVE", modules: MODULES.map((m) => m.id).filter((m) => m !== "global_keys"), logo: null, waLimit: 1, plan: "", expiresAt: "", autoBlock: true, phone: "", agentLimit: 0, planTier: "", keysIncluded: false };
const DAY = 86400_000;
const daysLeft = (iso: string | null) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / DAY) : null);
function ago(iso: string | null) {
  if (!iso) return "nunca acessou";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `visto há ${Math.max(1, m)} min`;
  if (m < 1440) return `visto há ${Math.round(m / 60)} h`;
  return `visto em ${dateTimeBR(iso)}`;
}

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
      const { logo, ...r } = f;
      const rest = { ...r, expiresAt: f.expiresAt || null };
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
        <div><Label>Plano Scala AI</Label>
          <Select value={f.planTier} onChange={(e) => {
            const t = e.target.value as PlanTier | "";
            if (!t) return setF({ ...f, planTier: "" });
            const d = PLAN_BY_ID[t];
            setF({ ...f, planTier: t, modules: planModules(t, f.keysIncluded && d.keysOption), waLimit: d.wa, agentLimit: d.agents, keysIncluded: f.keysIncluded && d.keysOption });
          }}>
            <option value="">Personalizado (escolho as funções)</option>
            {PLANS.map((p) => <option key={p.id} value={p.id}>{p.name} – {p.wa} WhatsApp · {p.agents || "∞"} agentes</option>)}
          </Select>
        </div>
        <div><Label>Limite de Agentes de IA</Label>
          <Select value={String(f.agentLimit ?? 0)} onChange={(e) => setF({ ...f, agentLimit: Number(e.target.value) })}>
            <option value="1">1 agente</option><option value="2">2 agentes</option><option value="4">4 agentes</option><option value="10">10 agentes</option><option value="0">Ilimitado</option>
          </Select>
        </div>
        {f.planTier && PLAN_BY_ID[f.planTier as PlanTier]?.keysOption && (
          <label className="flex items-center gap-2 self-end pb-2 text-sm"><Switch checked={f.keysIncluded} onChange={(v) => setF({ ...f, keysIncluded: v, modules: planModules(f.planTier as PlanTier, v) })} /> Chaves de IA da Matriz inclusas</label>
        )}
        <div><Label>WhatsApp do cliente</Label><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="(11) 99999-9999" /></div>
        <div><Label>Plano</Label>
          <Select value={f.plan} onChange={(e) => {
            const plan = e.target.value;
            const days = plan === "anual" ? 365 : plan === "mensal" ? 30 : 0;
            setF({ ...f, plan, expiresAt: !f.expiresAt && days ? new Date(Date.now() + days * DAY).toISOString().slice(0, 10) : f.expiresAt });
          }}>
            <option value="">Sem plano (acesso sem validade)</option><option value="mensal">Mensal (30 dias)</option><option value="anual">Anual (12 meses)</option>
          </Select>
        </div>
        <div><Label hint="(vazio = sem validade)">Válido até</Label><Input type="date" value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} /></div>
        <label className="flex items-center gap-2 self-end pb-2 text-sm"><Switch checked={f.autoBlock} onChange={(v) => setF({ ...f, autoBlock: v })} /> Bloquear automaticamente ao vencer</label>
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

function SignupCard({ toast }: { toast: (t: string, tone?: "ok" | "bad") => void }) {
  const { data, reload } = useApi<{ enabled: boolean; globalKeys: boolean; autoBlock: boolean; links: { mensal: string; anual: string }; salesWebhook: boolean; requirePayment: boolean; asaasReady: boolean; priceMonthly: string; priceYearly: string; plans: PlanPrices; vslUrl: string; vslSeconds: string; tourUrl: string }>("/api/admin/signup");
  const [vsl, setVsl] = useState<{ url: string; s: string; tour?: string } | null>(null);
  useEffect(() => { if (data && !vsl) setVsl({ url: data.vslUrl, s: data.vslSeconds, tour: data.tourUrl }); }, [data, vsl]);
  async function saveVsl() {
    try { await apiFetch("/api/admin/signup", { method: "POST", json: { vslUrl: vsl?.url ?? "", vslSeconds: vsl?.s ?? "0", tourUrl: vsl?.tour ?? "" } }); toast("Vídeo da página de vendas salvo."); reload(); } catch (e) { toast((e as Error).message, "bad"); }
  }
  const [prices, setPrices] = useState<PlanPrices | null>(null);
  useEffect(() => { if (data && !prices) setPrices(data.plans ?? DEFAULT_PLAN_PRICES); }, [data, prices]);
  async function savePrices() {
    try { await apiFetch("/api/admin/signup", { method: "POST", json: { plans: prices } }); toast("Preços dos planos salvos."); reload(); } catch (e) { toast((e as Error).message, "bad"); }
  }
  const setP = (t: PlanTier, k: keyof PlanPrices[PlanTier], v: string) => setPrices((p) => ({ ...(p ?? DEFAULT_PLAN_PRICES), [t]: { ...(p ?? DEFAULT_PLAN_PRICES)[t], [k]: Number(v.replace(",", ".")) || 0 } }));
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  async function set(k: "enabled" | "globalKeys" | "autoBlock" | "requirePayment", v: boolean) {
    try { await apiFetch("/api/admin/signup", { method: "POST", json: { [k]: v } }); reload(); } catch (e) { toast((e as Error).message, "bad"); }
  }
  const copy = (u: string) => { navigator.clipboard.writeText(origin + u).then(() => toast("Link copiado!")); };
  if (!data) return null;
  return (
    <Card className="mb-4" title="Link universal de cadastro" icon={<Link2 className="h-4 w-4" />}>
      <div className="grid gap-3 lg:grid-cols-2">
        {([["/oferta", "Página de vendas com VSL (a oferta aparece no fim do vídeo)"], ["/planos", "Página com os 3 planos (comparativo + assinatura)"], ["/assinar/negocio?setor=clinica", "Exemplo de link por plano e setor (clinica, imobiliaria, comercio, servicos, infoprodutor)"]] as const).map(([u, label]) => (
          <div key={u} className="rounded-xl border border-line p-3">
            <div className="mb-1 text-xs font-semibold text-muted">{label}</div>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg bg-panel-2 px-2 py-1.5 text-xs">{origin}{u}</code>
              <Button size="sm" onClick={() => copy(u)}><Copy className="h-3.5 w-3.5" /> Copiar</Button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <label className="flex items-center gap-2"><Switch checked={data.enabled} onChange={(v) => set("enabled", v)} /> Cadastros abertos</label>
        <label className="flex items-center gap-2"><Switch checked={data.requirePayment} onChange={(v) => set("requirePayment", v)} /> Só libera o painel após pagamento no Asaas</label>
        <label className="flex items-center gap-2"><Switch checked={data.autoBlock} onChange={(v) => set("autoBlock", v)} /> Bloqueio automático ao vencer (novos cadastros)</label>
        <label className="flex items-center gap-2"><Switch checked={data.globalKeys} onChange={(v) => set("globalKeys", v)} /> Novos clientes usam minhas chaves de IA</label>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3 rounded-xl border border-line p-3">
        <div className="min-w-[280px] flex-1"><Label>Vídeo da VSL (link do YouTube, Vimeo ou MP4)</Label><Input value={vsl?.url ?? ""} onChange={(e) => setVsl({ ...vsl, url: e.target.value, s: vsl?.s ?? "0" })} placeholder="Vazio = VSL narrada publicada com o site" /></div>
        <div className="min-w-[280px] flex-1"><Label>Vídeo do tour do painel (abaixo dos planos)</Label><Input value={vsl?.tour ?? ""} onChange={(e) => setVsl({ url: vsl?.url ?? "", s: vsl?.s ?? "0", tour: e.target.value })} placeholder="Vazio = tour narrado publicado com o site" /></div>
        <div><Label hint="(0 = só no fim)">Mostrar oferta após (s)</Label><Input className="w-28" value={vsl?.s ?? "0"} onChange={(e) => setVsl({ ...vsl, url: vsl?.url ?? "", s: e.target.value })} /></div>
        <Button size="sm" onClick={saveVsl}><Save className="h-3.5 w-3.5" /> Salvar vídeo</Button>
      </div>
      {data.requirePayment && (
        <div className="mt-3 flex flex-wrap items-end gap-3 rounded-xl border border-line p-3">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-left uppercase text-muted"><tr><th className="py-1.5">Plano</th><th>Mensal</th><th>Anual</th><th>Mensal c/ chaves</th><th>Anual c/ chaves</th><th>Links</th></tr></thead>
              <tbody>
                {PLANS.map((p) => (
                  <tr key={p.id} className="border-t border-line">
                    <td className="py-1.5 pr-2 font-semibold">{p.name}<div className="font-normal text-muted">{p.wa} WhatsApp · {p.agents || "∞"} agentes</div></td>
                    {(["monthly", "yearly", "monthlyKeys", "yearlyKeys"] as const).map((k) => (
                      <td key={k} className="pr-2">{k.endsWith("Keys") && !p.keysOption ? <span className="text-muted">—</span> : <Input className="w-24 py-1 text-xs" value={String(prices?.[p.id]?.[k] ?? "")} onChange={(e) => setP(p.id, k, e.target.value)} />}</td>
                    ))}
                    <td><Button size="sm" variant="ghost" onClick={() => copy(CHECKOUT_LINKS[p.id] || `/assinar/${p.id}`)}><Copy className="h-3 w-3" /> {CHECKOUT_LINKS[p.id] ? "Checkout Kiwify" : `/assinar/${p.id}`}</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button size="sm" onClick={savePrices}><Save className="h-3.5 w-3.5" /> Salvar preços</Button>
          <Button size="sm" variant="ghost" onClick={() => copy("/planos")}><Copy className="h-3.5 w-3.5" /> Copiar página de planos</Button>
          <p className="min-w-[260px] flex-1 text-[11px] text-muted">
            {data.asaasReady ? "A cobrança é criada no Asaas da Matriz (assinatura mensal ou anual). O painel é liberado sozinho quando o pagamento é identificado; 3 dias antes do vencimento o cliente recebe o link de renovação no WhatsApp e e-mail; se não pagar, o painel é bloqueado e a cobrança continua sendo enviada todo dia até pagar. Garantia de 7 dias com estorno pelo próprio painel do cliente." : "⚠️ Cadastre a chave do Asaas da Matriz em Configurações para receber os pagamentos."}
          </p>
        </div>
      )}
      <p className="mt-2 text-[11px] text-muted">
        Quem se cadastra já entra no painel completo (tema claro, sem funções de Super Admin) com 1 conexão de WhatsApp — conexões extras são pagas à parte.
        Renovação automática: cadastre o webhook de vendas da Matriz na Hotmart/PerfectPay (Equipe → Vendas externas){data.salesWebhook ? "" : " — ainda não configurado"}; cada compra aprovada com o mesmo e-mail do cliente soma +30 dias (ou +1 ano se o produto tiver “anual” no nome) e desbloqueia o acesso.
      </p>
    </Card>
  );
}

export default function Page() {
  const { data, error, loading, reload } = useApi<Client[]>("/api/admin/clients");
  useEffect(() => { const t = setInterval(reload, 30000); return () => clearInterval(t); }, [reload]); // status online ao vivo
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
  async function renew(c: Client, plan: "mensal" | "anual") {
    setBusy(c.id + plan);
    try { const r = await apiFetch<{ expiresAt: string }>(`/api/admin/clients/${c.id}/renew`, { method: "POST", json: { plan } }); toast(`Renovado até ${dateBR(r.expiresAt)}.`); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function setAuto(c: Client, autoBlock: boolean) {
    try { await apiFetch(`/api/admin/clients/${c.id}`, { method: "PATCH", json: { autoBlock } }); toast(autoBlock ? "Bloqueio automático ligado." : "Bloqueio automático desligado."); reload(); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  async function remove(c: Client) {
    if (!confirm(`Excluir ${c.company}? Isso apaga o usuário e TODOS os dados e chaves deste cliente. Não dá para desfazer.`)) return;
    setBusy(c.id + "del");
    try { await apiFetch(`/api/admin/clients/${c.id}`, { method: "DELETE" }); toast("Cliente excluído."); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }

  const list = (data ?? []).filter((c) => `${c.company} ${c.name} ${c.email}`.toLowerCase().includes(q.toLowerCase()));
  const active = (data ?? []).filter((c) => c.status === "ACTIVE").length;
  const online = (data ?? []).filter((c) => c.online).length;
  const expiring = (data ?? []).filter((c) => { const d = daysLeft(c.expiresAt); return c.status === "ACTIVE" && d !== null && d <= 7; }).length;

  return (
    <>
      {node}
      <PageHeader title="Gerenciar Clientes" subtitle="Crie acessos, libere módulos, suspenda ou entre no painel de qualquer cliente para dar suporte."
        actions={<Button onClick={() => setForm({ initial: EMPTY })}><Plus className="h-4 w-4" /> Novo cliente</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="Clientes" value={data?.length ?? "-"} tone="accent" />
        <Stat label="Ativos" value={data ? active : "-"} tone="ok" />
        <Stat label="Bloqueados" value={data ? data.length - active : "-"} tone="bad" />
        <Stat label="Online agora" value={data ? online : "-"} tone="ok" />
      </div>
      {expiring > 0 && <p className="-mt-2 mb-3 text-xs text-warn">⏳ {expiring} cliente(s) vencem nos próximos 7 dias.</p>}
      <SignupCard toast={toast} />
      <Card title="Clientes" icon={<Users className="h-4 w-4" />} actions={<Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar..." className="w-48 py-1 text-xs" />}>
        {loading ? <Loading /> : error ? <ErrorBox error={error} /> : !list.length ? <Empty>Nenhum cliente ainda. Clique em “Novo cliente”.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm [&_td]:pr-2 [&_th]:pr-2 [&_th]:whitespace-nowrap">
              <thead className="text-left text-xs uppercase text-muted">
                <tr><th className="py-2">Empresa</th><th>Cliente</th><th>Cadastro</th><th>Validade</th><th>Online</th><th>Status</th><th title="Bloqueio automático ao vencer">Bloq. auto</th><th className="text-right">Ações</th></tr>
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
                    <td className="text-xs">
                      <div className="font-medium text-ink">{c.name}</div>
                      <div className="text-muted">{c.email}</div>
                      {c.phone && <a href={`https://wa.me/${c.phone.length <= 11 ? "55" + c.phone : c.phone}`} target="_blank" rel="noreferrer" className="text-accent hover:underline">{c.phone}</a>}
                    </td>
                    <td className="font-mono text-[11px] text-muted">{dateTimeBR(c.createdAt)}<div>{c.source === "link" ? <Badge tone="violet">link</Badge> : <Badge tone="neutral">admin</Badge>}</div>{c.referralCode && <div className="mt-0.5 text-[10px]" title={c.referralSplit === "active" ? "Split automático ativo" : "Comissão pendente de Wallet ID"}>🤝 {c.referralCode.toLowerCase()} {c.referralSplit === "active" ? "· split" : "· pendente"}</div>}</td>
                    <td className="text-xs">
                      {(() => {
                        const d = daysLeft(c.expiresAt);
                        if (d === null) return <span className="text-muted">{c.planTier ? `${PLAN_BY_ID[c.planTier as PlanTier]?.name} · ` : ""}sem validade</span>;
                        return (<>
                          <div className="font-medium">{c.planTier ? `${PLAN_BY_ID[c.planTier as PlanTier]?.name} ` : ""}{c.plan === "anual" ? "Anual" : c.plan === "mensal" ? "Mensal" : "Plano"} · {dateBR(c.expiresAt!)}</div>
                          <div className={d < 0 ? "text-bad" : d <= 7 ? "text-warn" : "text-ok"}>{d < 0 ? `vencido há ${-d} dia(s)` : d === 0 ? "vence hoje" : `faltam ${d} dia(s)`}</div>
                        </>);
                      })()}
                    </td>
                    <td className="text-xs">{c.online ? <span className="flex items-center gap-1.5 font-semibold text-ok"><span className="h-2 w-2 rounded-full bg-ok shadow-[0_0_8px_currentColor]" />Online</span> : <span className="text-muted">{ago(c.lastSeenAt)}</span>}</td>
                    <td><Badge tone={c.status === "ACTIVE" ? "ok" : "bad"}>{c.status === "ACTIVE" ? "Ativo" : c.blockedReason === "expired" ? "Bloqueado (vencido)" : c.blockedReason === "awaiting_payment" ? "Aguardando pagamento" : c.blockedReason === "refunded" ? "Cancelado (estorno)" : "Bloqueado"}</Badge></td>
                    <td><Switch checked={c.autoBlock} onChange={(v) => setAuto(c, v)} /></td>
                    <td>
                      <div className="flex justify-end gap-1.5 whitespace-nowrap">
                        <Button size="sm" onClick={() => impersonate(c)} loading={busy === c.id + "imp"} title="Acessar como cliente"><LogIn className="h-3.5 w-3.5" /> Acessar</Button>
                        <Button size="sm" variant="ghost" title="Renovar +30 dias" loading={busy === c.id + "mensal"} onClick={() => renew(c, "mensal")}><CalendarPlus className="h-3.5 w-3.5" /> 30d</Button>
                        <Button size="sm" variant="ghost" title="Renovar +1 ano" loading={busy === c.id + "anual"} onClick={() => renew(c, "anual")}><CalendarPlus className="h-3.5 w-3.5" /> 1 ano</Button>
                        <Button size="sm" variant="ghost" title="Editar" onClick={() => setForm({ id: c.id, initial: { company: c.company, name: c.name, email: c.email, password: "", status: c.status, modules: c.modules, logo: c.hasLogo ? undefined : null, waLimit: c.waLimit ?? 1, agentLimit: c.agentLimit ?? 0, planTier: c.planTier ?? "", keysIncluded: c.keysIncluded ?? false, plan: c.plan, expiresAt: c.expiresAt ? new Date(new Date(c.expiresAt).getTime() - 3 * 3600_000).toISOString().slice(0, 10) : "", autoBlock: c.autoBlock, phone: c.phone } })}><Pencil className="h-3.5 w-3.5" /></Button>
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
