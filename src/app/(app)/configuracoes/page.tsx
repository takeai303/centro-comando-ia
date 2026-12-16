"use client";
import { useEffect, useState } from "react";
import { Save, PlugZap, Copy, KeyRound, CheckCircle2, Link2, ShieldCheck, Eye, EyeOff, CalendarDays, Unplug, RefreshCw, AudioLines, AlertTriangle, Mail, ImageIcon, MessageCircle, CreditCard, Send, Bot, Building2, Wallet, Instagram, PhoneCall, MessageSquareText } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { WaConnections } from "@/components/WaConnections";
import { apiFetch, Badge, Button, Card, ErrorBox, Input, Label, Loading, Select, Switch, Textarea, useApi, useToast } from "@/components/ui";
import { useSession } from "@/components/SessionProvider";
import { cn } from "@/lib/format";
import { LogoUpload } from "@/components/LogoUpload";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Toast = (t: string, tone?: "ok" | "bad") => void;

const TESTS: Record<string, { id: string; label: string }[]> = {
  ai: [{ id: "openai", label: "Testar OpenAI" }, { id: "gemini", label: "Testar Gemini" }],
  asaas: [{ id: "asaas", label: "Testar Asaas" }],
  instagram: [{ id: "instagram", label: "Testar Instagram" }],
  facebook: [{ id: "facebook", label: "Testar Facebook" }],
  evolution: [{ id: "evolution", label: "Testar Evolution API" }],
  email: [{ id: "gmail", label: "Testar Gmail" }, { id: "outlook", label: "Testar Outlook" }],
  calendar: [{ id: "calendar", label: "Testar Google Calendar" }],
  brevo: [{ id: "brevo", label: "Testar E-mail" }],
  manychat: [{ id: "manychat", label: "Testar ManyChat" }],
  comtele: [{ id: "comtele", label: "Testar SMS" }],
};
const PRIMARY: Record<string, string[]> = {
  ai: ["OPENAI_API_KEY", "GEMINI_API_KEY"], asaas: ["ASAAS_API_KEY"], instagram: ["META_ACCESS_TOKEN"], evolution: ["EVOLUTION_API_KEY"],
  manychat: ["MANYCHAT_API_KEY"], instagram_app: ["INSTAGRAM_APP_ID"], comtele: ["COMTELE_AUTH_KEY"],
  email: ["GMAIL_APP_PASSWORD", "MS_REFRESH_TOKEN"], calendar: ["GOOGLE_REFRESH_TOKEN"], voice: ["ELEVENLABS_API_KEY"], places: ["GOOGLE_PLACES_API_KEY"], facebook: ["FB_PAGE_TOKEN"], brevo: ["BREVO_API_KEY"],
};

function CopyField({ label, value, toast }: { label: string; value: string; toast: Toast }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex gap-2">
        <Input readOnly value={value} className="font-mono text-xs" />
        <Button variant="ghost" onClick={() => { navigator.clipboard.writeText(value); toast("Copiado!"); }}><Copy className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}

// Campo de senha com "olhinho". Valores já salvos chegam mascarados do servidor (o segredo nunca vai ao navegador).
function SecretInput({ value, onChange, placeholder, isSet, savedMask }: { value: string; onChange: (v: string) => void; placeholder?: string; isSet?: boolean; savedMask?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input type={show ? "text" : "password"} autoComplete="off" value={value} placeholder={placeholder} className="pr-10"
        onFocus={() => value.includes("••") && onChange("")}
        onBlur={() => !value && isSet && savedMask && onChange(savedMask)}
        onChange={(e) => onChange(e.target.value)} />
      <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-accent" title={show ? "Ocultar" : "Mostrar"}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function BrandCard({ toast }: { toast: Toast }) {
  const session = useSession();
  const [logo, setLogo] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!session.hasLogo) { setLogo(null); return; }
    fetch(`/api/org/logo/${session.orgId}?v=${session.logoVersion}`).then(async (r) => {
      if (!r.ok) return setLogo(null);
      const b = await r.blob();
      const fr = new FileReader();
      fr.onload = () => setLogo(String(fr.result));
      fr.readAsDataURL(b);
    });
  }, [session]);
  async function save(v: string | null) {
    setLogo(v);
    setBusy(true);
    try {
      const res = await fetch(`/api/org/logo/${session.orgId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ logo: v }) });
      if (!res.ok) throw new Error((await res.json()).error);
      toast(v ? "Logo atualizada. Recarregando…" : "Logo removida.");
      setTimeout(() => window.location.reload(), 800);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <Card title="Minha marca" icon={<ImageIcon className="h-4 w-4" />} actions={busy ? <Loading label="Salvando" /> : null}>
      {!session.isMasterOrg && (
        <div className="mb-5">
          <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Logo da sua empresa</div>
          <p className="mb-3 text-xs text-muted">Envie a foto/arquivo da sua logo (PNG com fundo transparente fica melhor). Ela aparece no topo do menu do painel.</p>
          {logo === undefined ? <Loading /> : <LogoUpload value={logo} onChange={save} />}
        </div>
      )}
      {session.isMasterOrg && <p className="text-sm text-muted">O painel usa a identidade visual Scala AI (azul e verde) nos modos claro e escuro. Use o botão “Tema claro / escuro” no menu para alternar.</p>}
    </Card>
  );
}


// Selo de status no canto do card: verde quando conectado, cinza neutro quando falta (nunca vermelho)
const OPTIONAL = new Set(["comtele", "brevo", "manychat", "instagram", "instagram_app", "asaas", "email", "places", "facebook"]);
function StatusBadge({ ok, id }: { ok: boolean | null; id?: string }) {
  if (ok === null) return null;
  if (ok) return <Badge tone="ok"><CheckCircle2 className="mr-1 inline h-3 w-3" />Conectado</Badge>;
  return <Badge>{id && OPTIONAL.has(id) ? "Opcional · Aguardando chave" : "Não configurado"}</Badge>;
}

// Abas da área de APIs e Integrações
const TABS: { id: string; label: string; icon: React.ElementType; groups: string[] }[] = [
  { id: "principais", label: "Principais (WhatsApp & IA)", icon: MessageCircle, groups: ["evolution", "ai", "voice", "business"] },
  { id: "pagamentos", label: "Pagamentos", icon: CreditCard, groups: ["asaas"] },
  { id: "agenda", label: "Agenda", icon: CalendarDays, groups: ["calendar"] },
  { id: "extras", label: "Canais Extras", icon: Send, groups: ["places", "facebook", "comtele", "brevo", "manychat", "email"] },
];
const tabOf = (groupId: string) => TABS.find((t) => t.groups.includes(groupId))?.id ?? "extras";
const GROUP_ICON: Record<string, React.ElementType> = {
  evolution: MessageCircle, ai: Bot, voice: AudioLines, business: Building2, asaas: Wallet, places: Building2, facebook: MessageCircle,
  calendar: CalendarDays, comtele: MessageSquareText, brevo: Send, manychat: Instagram, instagram: Instagram, instagram_app: Instagram, email: Mail,
};
const groupIcon = (id: string) => { const I = GROUP_ICON[id] ?? KeyRound; return <I className="h-4 w-4" />; };

function useGroupForm(defs: any[], values: any) {
  return useState<Record<string, string>>(() => Object.fromEntries(defs.map((d: any) => [d.key, values[d.key]?.value ?? ""])));
}

function Field({ d, form, setForm, values }: any) {
  const v = form[d.key] ?? "";
  const set = (x: string) => setForm({ ...form, [d.key]: x });
  return (
    <div className={d.type === "textarea" ? "md:col-span-2" : ""}>
      <Label>{d.label} {values[d.key]?.global ? <span className="ml-1 rounded border border-accent/40 px-1 text-[9px] normal-case text-accent">usando chave global</span> : values[d.key]?.set && d.type === "password" && <CheckCircle2 className="ml-1 inline h-3 w-3 text-ok" />}</Label>
      {d.type === "select" ? (
        <Select value={v} onChange={(e) => set(e.target.value)}>{d.options.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
      ) : d.type === "textarea" ? (
        <Textarea rows={3} value={v} placeholder={d.placeholder} onChange={(e) => set(e.target.value)} />
      ) : d.type === "switch" ? (
        <Switch checked={v === "on"} onChange={(on) => set(on ? "on" : "off")} />
      ) : d.type === "number" ? (
        <Input type="number" min={0} value={v} placeholder={d.placeholder || d.default} onChange={(e) => set(e.target.value)} />
      ) : d.type === "password" ? (
        <SecretInput value={v} onChange={set} placeholder={d.placeholder} isSet={values[d.key]?.set} savedMask={values[d.key]?.value} />
      ) : (
        <Input value={v} placeholder={d.placeholder || d.default} onChange={(e) => set(e.target.value)} />
      )}
      {d.help && <p className="mt-1 text-[11px] text-muted">{d.help}</p>}
    </div>
  );
}

function useSaveAndTest(defs: any[], form: Record<string, string>, setForm: (f: any) => void, onSaved: (v: any) => void, toast: Toast) {
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  async function save() {
    setBusy("save");
    try {
      const payload = Object.fromEntries(defs.filter((d: any) => !d.hidden).map((d: any) => [d.key, form[d.key] ?? ""]));
      const r = await apiFetch<any>("/api/settings", { method: "POST", json: { values: payload } });
      setForm({ ...form, ...Object.fromEntries(defs.map((d: any) => [d.key, r.values[d.key]?.value ?? ""])) });
      toast("Configurações salvas com segurança.");
      onSaved(r.values);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function test(target: string, extra: Record<string, unknown> = {}) {
    setBusy(target); setResult(null);
    try { const r = await apiFetch<any>("/api/settings/test", { method: "POST", json: { target, ...extra } }); setResult({ ok: true, text: r.message }); }
    catch (e) { setResult({ ok: false, text: (e as Error).message }); } finally { setBusy(null); }
  }
  return { busy, setBusy, result, save, test };
}

function ResultLine({ result }: { result: { ok: boolean; text: string } | null }) {
  if (!result) return null;
  return (
    <div className={`mt-3 flex items-start gap-2 rounded-lg border p-2.5 text-sm ${result.ok ? "border-ok/40 bg-ok/10 text-ok" : "border-bad/40 bg-bad/10 text-bad"}`}>
      {result.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />} <span className="break-words">{result.text}</span>
    </div>
  );
}

function OAuthStatus({ connected, email, provider, onDisconnected, toast, label }: { connected: boolean; email?: string; provider: "google" | "microsoft"; onDisconnected: () => void; toast: Toast; label: string }) {
  const [busy, setBusy] = useState(false);
  async function disconnect() {
    if (!confirm(`Desconectar ${label}?`)) return;
    setBusy(true);
    try { await apiFetch(`/api/oauth/${provider}/disconnect`, { method: "POST" }); toast(`${label} desconectado.`); onDisconnected(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-bg/40 p-3">
      <div className="flex items-center gap-2 text-sm">
        <span className={`h-2.5 w-2.5 rounded-full ${connected ? "bg-ok" : "bg-muted/50"}`} />
        <b className={connected ? "text-ok" : "text-muted"}>{connected ? "Conectado" : "Desconectado"}</b>
        {connected && email && <span className="text-muted">({email})</span>}
      </div>
      <div className="ml-auto flex gap-2">
        <a href={`/api/oauth/${provider}/start`}><Button type="button" variant={connected ? "ghost" : "primary"}><Link2 className="h-4 w-4" /> {connected ? "Reconectar" : `Conectar ${label}`}</Button></a>
        {connected && <Button variant="danger" onClick={disconnect} loading={busy}><Unplug className="h-4 w-4" /> Desconectar</Button>}
      </div>
    </div>
  );
}

// Plataformas Externas (Hotmart & PerfectPay): webhook universal + links de checkout para os vendedores
function ExternalSales({ url, toast }: { url: string; toast: Toast }) {
  const [links, setLinks] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { apiFetch<any>("/api/sales/config").then((r) => setLinks(r.links)).catch(() => {}); }, []);
  async function save() {
    setBusy(true);
    try { await apiFetch("/api/sales/config", { method: "POST", json: { links } }); toast("Links salvos."); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <Card title={<span className="flex items-center gap-2"><Wallet className="h-4 w-4" /> Plataformas Externas (Hotmart & PerfectPay)</span>}>
      <CopyField label="URL de Webhook universal (Hotmart e PerfectPay)" value={url} toast={toast} />
      <div className="mt-3 grid gap-2 text-xs text-muted sm:grid-cols-2">
        <p><b className="text-ink">Hotmart:</b> Ferramentas → Webhook (API e Notificações) → Cadastrar webhook → cole a URL, versão 2.0, evento <b>Compra aprovada</b> (e Reembolso/Chargeback, se quiser).</p>
        <p><b className="text-ink">PerfectPay:</b> Ferramentas → Webhooks/Postback → nova URL de postback → cole a URL e marque o status <b>Aprovado</b>.</p>
      </div>
      <p className="mt-2 text-xs text-muted">O vendedor é identificado pelo código no link (<b>src</b>, <b>sck</b> ou <b>utm_source</b>) ou cruzando o telefone/e-mail do comprador com o CRM (etiqueta com o código do vendedor). Cada venda toca o som de caixa e avisa a equipe no chat interno.</p>
      <div className="mt-3"><Label hint="um por linha: Nome | URL do checkout">Links de checkout para os vendedores divulgarem</Label>
        <Textarea rows={4} value={links} onChange={(e) => setLinks(e.target.value)} placeholder={"Curso Completo | https://pay.hotmart.com/A123456\nMentoria | https://go.perfectpay.com.br/PPU38C..."} />
      </div>
      <Button className="mt-2" size="sm" onClick={save} loading={busy}><Save className="h-4 w-4" /> Salvar links</Button>
    </Card>
  );
}

function GenericGroup({ group, defs, values, urls, toast, onSaved, globalAllowed, isSuperAdmin }: any) {
  const visible = defs.filter((d: any) => !d.hidden);
  const [form, setForm] = useGroupForm(defs, values);
  const { busy, result, save, test } = useSaveAndTest(defs, form, setForm, onSaved, toast);
  const configured = PRIMARY[group.id] ? PRIMARY[group.id].some((k) => values[k]?.set) : null;
  return (
    <Card title={<span id={group.id}>{group.title}</span>} icon={groupIcon(group.id)} actions={<StatusBadge ok={configured} id={group.id} />}>
      <p className="mb-4 text-xs text-muted">{group.description}</p>
      <div className="grid gap-3 md:grid-cols-2">{visible.map((d: any) => <Field key={d.key} d={d} form={form} setForm={setForm} values={values} />)}</div>
      {group.id === "asaas" && <div className="mt-4 space-y-2"><CopyField label="URL do webhook (Asaas > Integrações > Webhooks) – cobranças e assinaturas de sites R$ 79,90/mês" value={urls.asaasFunction ?? urls.asaasWebhook} toast={toast} /><p className="text-xs text-muted">Marque os eventos PAYMENT_CONFIRMED, PAYMENT_RECEIVED e PAYMENT_OVERDUE. Quando o cliente pagar, o site fica “Ativo – R$ 79,90/mês”, a receita entra no Financeiro e toca o som de caixa.</p></div>}
      {group.id === "brevo" && <BrevoReplies toast={toast} domain={values?.EMAIL_REPLY_DOMAIN?.value ?? ""} />}
      {group.id === "asaas" && isSuperAdmin && urls.asaasValidation && <div className="mt-4 space-y-2 border-t border-line pt-3"><CopyField label="(Super Admin) Aprovação automática de estornos e saques – Asaas > Integrações > Mecanismos de segurança" value={urls.asaasValidation} toast={toast} /><p className="text-xs text-muted">Cole esta URL e marque só “Ativar autorização de saque para estornos Pix”. O painel aprova sozinho apenas o estorno da garantia pedido pelo cliente e o saque de comissão dos vendedores; o resto continua pelo app do Asaas.</p></div>}
      {group.id === "places" && <p className="mt-3 text-xs text-muted">Google Cloud Console → APIs e serviços → ative <b>Places API (New)</b> → Credenciais → Criar chave de API. Usada na Prospecção (aba Google Meu Negócio) e em Clientes de Sites.</p>}
      {group.id === "facebook" && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-accent/30 bg-accent/5 p-3 text-sm">
          <span className="flex-1">Facebook e Instagram são conectados direto, em 1 clique, com o login do Facebook: você escolhe a Página e o Instagram ligado a ela já entra junto.</span>
          <a href="/instagram"><Button size="sm">Conectar Facebook e Instagram</Button></a>
        </div>
      )}
      {group.id === "manychat" && <ManyChatInfo toast={toast} />}
      {group.id === "instagram" && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-accent/30 bg-accent/5 p-3 text-sm">
          <span className="flex-1">Forma mais fácil: conecte com o login do Instagram em 1 clique (sem copiar tokens).</span>
          <a href="/instagram"><Button size="sm">Conectar Instagram</Button></a>
        </div>
      )}
      {group.id === "instagram" && <div className="mt-4"><CopyField label="Callback URL do webhook (App Meta > Webhooks > Instagram > messages e comments)" value={urls.instagramWebhook} toast={toast} /></div>}
      {group.id === "ai" && globalAllowed && <p className="mt-3 rounded-lg border border-accent/30 bg-accent/5 p-2.5 text-xs text-accent">Chaves globais liberadas: campos vazios usam automaticamente as chaves do administrador da plataforma.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button onClick={save} loading={busy === "save"}><Save className="h-4 w-4" /> Salvar</Button>
        {(TESTS[group.id] ?? []).map((t) => <Button key={t.id} variant="ghost" onClick={() => test(t.id)} loading={busy === t.id}><PlugZap className="h-4 w-4" /> {t.label}</Button>)}
      </div>
      <ResultLine result={result} />
    </Card>
  );
}


// ManyChat: URL do webhook pronta + passo a passo do bloco "External Request"
function ManyChatInfo({ toast }: { toast: Toast }) {
  const [url, setUrl] = useState("");
  useEffect(() => { apiFetch<{ url: string }>("/api/manychat").then((r) => setUrl(r.url)).catch(() => {}); }, []);
  if (!url) return null;
  const bodyJson = `{"subscriber_id":"{{user_id}}","name":"{{full_name}}","username":"{{ig_username}}","message":"{{last_input_text}}","email":"{{email}}"}`;
  return (
    <div className="mt-5 space-y-3 rounded-xl border border-accent/25 bg-accent/5 p-3 text-xs">
      <CopyField label="URL do Webhook ManyChat (External Request → POST)" value={url} toast={toast} />
      <CopyField label="Body (JSON) do External Request" value={bodyJson} toast={toast} />
      <ol className="list-decimal space-y-1 pl-4 text-muted">
        <li>No ManyChat, crie um fluxo com gatilho “Mensagem padrão / Default Reply” do Instagram.</li>
        <li>Adicione uma ação <b>External Request</b> → método POST → cole a URL acima.</li>
        <li>Em Body, escolha JSON e cole o body acima (os campos {"{{...}}"} são inseridos pelo botão “+ Add a Variable”).</li>
        <li>Em <b>Response mapping</b> marque “Dynamic Content” (a IA devolve no formato v2) e publique o fluxo.</li>
      </ol>
      <p className="text-muted">O ManyChat aguarda a resposta por até 10 s; respostas com agendamento podem levar alguns segundos.</p>
    </div>
  );
}

function CalendarGroup({ group, values, oauth, urls, isSuperAdmin, toast, reload, oauthError }: any) {
  const connected = Boolean(values.GOOGLE_REFRESH_TOKEN?.set);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function test() {
    setBusy(true); setResult(null);
    try { const r = await apiFetch<any>("/api/settings/test", { method: "POST", json: { target: "calendar" } }); setResult({ ok: true, text: r.message }); }
    catch (e) { setResult({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }
  return (
    <Card title={<span id={group.id}>{group.title}</span>} icon={groupIcon(group.id)} actions={<StatusBadge ok={connected} id={group.id} />}>
      <p className="mb-4 text-xs text-muted">{group.description}</p>
      {!oauth.googleReady ? (
        <div className="rounded-lg border border-line bg-bg/40 p-3 text-xs text-muted">{isSuperAdmin
          ? "Aguardando GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET nas variáveis de ambiente da Netlify (depois, novo deploy). Em seguida cada cliente só clica em Conectar."
          : "Aguardando o administrador do sistema habilitar a conexão com o Google."}</div>
      ) : (
        <OAuthStatus connected={connected} email={values.GOOGLE_ACCOUNT_EMAIL?.value} provider="google" label="Google Calendar" onDisconnected={reload} toast={toast} />
      )}
      {oauthError && <div className="mt-3"><ResultLine result={{ ok: false, text: oauthError }} /></div>}
      {connected && <Button variant="ghost" className="mt-3" onClick={test} loading={busy}><PlugZap className="h-4 w-4" /> Testar Google Calendar</Button>}
      <ResultLine result={result} />
      {isSuperAdmin && <div className="mt-4 border-t border-line pt-3"><CopyField label="(Super Admin) URI de redirecionamento para cadastrar no Google Cloud" value={urls.googleRedirect} toast={toast} /></div>}
    </Card>
  );
}

function EmailGroup({ group, defs, values, oauth, urls, isSuperAdmin, toast, onSaved, reload, oauthError }: any) {
  const gmailDefs = defs.filter((d: any) => ["EMAIL_DEFAULT_ACCOUNT", "GMAIL_USER", "GMAIL_APP_PASSWORD"].includes(d.key));
  const msDefs = defs.filter((d: any) => d.key.startsWith("MS_") && !d.hidden);
  const [form, setForm] = useGroupForm(defs, values);
  const { busy, result, save, test } = useSaveAndTest(defs, form, setForm, onSaved, toast);
  const configured = PRIMARY.email.some((k) => values[k]?.set);
  return (
    <Card title={<span id={group.id}>{group.title}</span>} icon={groupIcon(group.id)} actions={<StatusBadge ok={configured} id={group.id} />}>
      <p className="mb-4 text-xs text-muted">{group.description}</p>
      <div className="grid gap-3 md:grid-cols-2">{gmailDefs.map((d: any) => <Field key={d.key} d={d} form={form} setForm={setForm} values={values} />)}</div>
      <div className="mt-5 border-t border-line pt-4">
        <Label>Outlook / Microsoft 365</Label>
        {msDefs.length > 0 && <div className="mb-3 grid gap-3 md:grid-cols-2">{msDefs.map((d: any) => <Field key={d.key} d={d} form={form} setForm={setForm} values={values} />)}</div>}
        <OAuthStatus connected={Boolean(values.MS_REFRESH_TOKEN?.set)} email={values.MS_ACCOUNT_EMAIL?.value} provider="microsoft" label="Outlook" onDisconnected={reload} toast={toast} />
        {oauthError && <div className="mt-2"><ResultLine result={{ ok: false, text: oauthError }} /></div>}
        {(isSuperAdmin || !oauth.microsoftEnv) && <div className="mt-3"><CopyField label="Redirect URI (Azure > App registrations > Authentication > Web)" value={urls.microsoftRedirect} toast={toast} /></div>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button onClick={save} loading={busy === "save"}><Save className="h-4 w-4" /> Salvar</Button>
        {TESTS.email.map((t) => <Button key={t.id} variant="ghost" onClick={() => test(t.id)} loading={busy === t.id}><PlugZap className="h-4 w-4" /> {t.label}</Button>)}
      </div>
      <ResultLine result={result} />
    </Card>
  );
}

function VoiceGroup({ group, defs, values, toast, onSaved }: any) {
  const [form, setForm] = useGroupForm(defs, values);
  const { busy, setBusy, result, save, test } = useSaveAndTest(defs, form, setForm, onSaved, toast);
  const [voices, setVoices] = useState<any[] | null>(null);
  const [voiceErr, setVoiceErr] = useState<string | null>(null);
  const keyDef = defs.find((d: any) => d.key === "ELEVENLABS_API_KEY");
  const modelDef = defs.find((d: any) => d.key === "ELEVENLABS_MODEL");
  const typedKey = form.ELEVENLABS_API_KEY && !form.ELEVENLABS_API_KEY.includes("••") ? form.ELEVENLABS_API_KEY : undefined;
  async function loadVoices() {
    setBusy("voices"); setVoiceErr(null);
    try { const r = await apiFetch<any>("/api/elevenlabs/voices", { method: "POST", json: { apiKey: typedKey } }); setVoices(r.voices); }
    catch (e) { setVoiceErr((e as Error).message); } finally { setBusy(null); }
  }
  useEffect(() => { if (values.ELEVENLABS_API_KEY?.set) loadVoices(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  const selected = voices?.find((v) => v.voice_id === form.ELEVENLABS_VOICE_ID);
  return (
    <Card title={<span id={group.id}>{group.title}</span>} icon={groupIcon(group.id)} actions={<StatusBadge ok={Boolean(values.ELEVENLABS_API_KEY?.set)} id={group.id} />}>
      <p className="mb-4 text-xs text-muted">{group.description}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <Field d={keyDef} form={form} setForm={setForm} values={values} />
        <Field d={modelDef} form={form} setForm={setForm} values={values} />
        <div className="md:col-span-2">
          <Label>Voz (Voice ID)</Label>
          <div className="flex gap-2">
            {voices && voices.length ? (
              <Select value={form.ELEVENLABS_VOICE_ID} onChange={(e) => setForm({ ...form, ELEVENLABS_VOICE_ID: e.target.value })}>
                <option value="">Selecione uma voz...</option>
                {voices.map((v) => <option key={v.voice_id} value={v.voice_id}>{v.name}{v.labels?.accent ? ` · ${v.labels.accent}` : ""}{v.labels?.gender ? ` · ${v.labels.gender}` : ""} ({v.category})</option>)}
              </Select>
            ) : (
              <Input value={form.ELEVENLABS_VOICE_ID} onChange={(e) => setForm({ ...form, ELEVENLABS_VOICE_ID: e.target.value })} placeholder="Cole o Voice ID ou clique em Carregar vozes" />
            )}
            <Button variant="ghost" className="shrink-0 whitespace-nowrap" onClick={loadVoices} loading={busy === "voices"} title="Carregar vozes da conta"><RefreshCw className="h-4 w-4" /> Carregar vozes</Button>
          </div>
          {selected?.preview_url && <audio controls src={selected.preview_url} className="mt-2 h-9 w-full" />}
          {voiceErr && <p className="mt-1 text-xs text-bad">{voiceErr}</p>}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button onClick={save} loading={busy === "save"}><Save className="h-4 w-4" /> Salvar</Button>
        <Button variant="ghost" onClick={() => test("elevenlabs", { apiKey: typedKey })} loading={busy === "elevenlabs"}><PlugZap className="h-4 w-4" /> Testar ElevenLabs</Button>
      </div>
      <ResultLine result={result} />
    </Card>
  );
}

function Account({ toast }: { toast: Toast }) {
  const [f, setF] = useState({ current: "", next: "", email: "" });
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try { await apiFetch("/api/auth/password", { method: "POST", json: { current: f.current, next: f.next || undefined, email: f.email || undefined } }); toast("Conta atualizada."); setF({ current: "", next: "", email: "" }); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <Card title="Minha conta (login)" icon={<ShieldCheck className="h-4 w-4" />}>
      <div className="grid gap-3 md:grid-cols-3">
        <div><Label>Senha atual</Label><SecretInput value={f.current} onChange={(v) => setF({ ...f, current: v })} /></div>
        <div><Label>Nova senha</Label><SecretInput value={f.next} onChange={(v) => setF({ ...f, next: v })} placeholder="mín. 8 caracteres" /></div>
        <div><Label>Novo e-mail de login (opcional)</Label><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
      </div>
      <Button className="mt-3" onClick={save} loading={busy} disabled={!f.current}><Save className="h-4 w-4" /> Atualizar</Button>
    </Card>
  );
}

export default function Page() {
  const session = useSession();
  const { data, error, loading, setData, reload } = useApi<any>("/api/settings");
  const { toast, node } = useToast();
  const [errs, setErrs] = useState<{ gerr?: string; merr?: string }>({});
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    // Veio da tela da Agenda: depois de conectar o Google, volta direto para a Agenda
    let back = false; try { back = sessionStorage.getItem("agendaBack") === "1"; sessionStorage.removeItem("agendaBack"); } catch { /* sem storage */ }
    if (back && sp.get("ok")?.toLowerCase().includes("google")) { window.location.replace("/agenda"); return; }
    if (sp.get("ok")) toast(sp.get("ok")!);
    setErrs({ gerr: sp.get("gerr") ?? undefined, merr: sp.get("merr") ?? undefined });
    if (sp.toString()) window.history.replaceState(null, "", "/configuracoes" + (sp.get("gerr") || sp.get("ok")?.toLowerCase().includes("google") ? "#calendar" : sp.get("merr") ? "#email" : ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onSaved = (values: any) => setData({ ...data, values: { ...data.values, ...values } });
  const [tab, setTab] = useState("principais");
  // Links como /configuracoes#asaas ou #brevo abrem a aba certa e rolam até o card
  const hasData = Boolean(data);
  useEffect(() => {
    if (!hasData) return;
    const go = () => {
      const h = window.location.hash.slice(1);
      if (!h) return;
      const t = TABS.some((x) => x.id === h) ? h : tabOf(h);
      setTab(t);
      if (!TABS.some((x) => x.id === h)) setTimeout(() => document.getElementById(h)?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [hasData]);
  return (
    <>
      {node}
      <PageHeader title="Configurações e Conexões" subtitle={`Chaves de ${session.orgName}, salvas no banco com criptografia AES-256 e isoladas por organização.`} />
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="space-y-4">
          {!session.impersonating && <Account toast={toast} />}
          {session.role !== "contador" && <BrandCard toast={toast} />}

          <section className="rounded-2xl">
            <div className="mb-1 flex items-center gap-2 text-sm font-semibold"><KeyRound className="h-4 w-4 text-accent" /> APIs e Integrações</div>
            <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl border border-line bg-panel/60 p-1 backdrop-blur">
              {TABS.map((t) => {
                const gs = data.groups.filter((g: any) => tabOf(g.id) === t.id);
                if (!gs.length) return null;
                const I = t.icon;
                return (
                  <button key={t.id} onClick={() => { setTab(t.id); history.replaceState(null, "", `#${t.id}`); }}
                    className={cn("flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm transition", tab === t.id ? "bg-accent/15 font-semibold text-accent ring-1 ring-accent/30" : "text-muted hover:bg-panel-2/60 hover:text-ink")}>
                    <I className="h-4 w-4" /> {t.label}
                  </button>
                );
              })}
            </div>
            <div className="grid items-start gap-4 lg:grid-cols-2">
              {data.groups.filter((g: any) => tabOf(g.id) === tab)
                .sort((a: any, b: any) => { const o = TABS.find((t) => t.id === tab)!.groups; return (o.indexOf(a.id) + 99) % 99 - (o.indexOf(b.id) + 99) % 99; })
                .map((g0: any) => {
                const g = g0.id === "calendar" ? { ...g0, title: "Google Calendar & Google Meet" } : g0;
                const defs = data.defs.filter((d: any) => d.group === g.id);
                const common = { group: g, defs, values: data.values, urls: data.urls, oauth: data.oauth, isSuperAdmin: data.isSuperAdmin, globalAllowed: data.globalAllowed, toast, onSaved, reload };
                if (g.id === "calendar") return <CalendarGroup key={g.id} {...common} oauthError={errs.gerr} />;
                if (g.id === "email") return <EmailGroup key={g.id} {...common} oauthError={errs.merr} />;
                if (g.id === "voice") return <VoiceGroup key={g.id} {...common} />;
                return <GenericGroup key={g.id} {...common} />;
              })}
              {tab === "principais" && session.modules.includes("whatsapp") && <WaConnections toast={toast} />}
              {tab === "pagamentos" && session.modules.includes("hotmart") && <ExternalSales url={data.urls.externalSales} toast={toast} />}
            </div>
          </section>
        </div>
      )}
    </>
  );
}


// Leitura de respostas dos e-mails (Brevo Inbound Parsing): passo a passo + botão para ligar
function BrevoReplies({ toast, domain }: { toast: (m: string, t?: any) => void; domain: string }) {
  const [busy, setBusy] = useState(false);
  const d = domain || "reply.seudominio.com.br";
  async function enable() {
    setBusy(true);
    try { const r = await apiFetch<any>("/api/email-campaigns/replies", { method: "POST" }); toast(`Pronto! Respostas enviadas para ${r.domain} agora aparecem no CRM e saem da sequência.`); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <div className="mt-4 space-y-2 border-t border-line pt-3 text-xs">
      <b className="text-sm">📧 Saber quem respondeu (e parar a sequência)</b>
      <ol className="list-decimal space-y-1 pl-5 text-muted">
        <li>No site onde você comprou o domínio (ex.: Registro.br), crie 2 registros <b>MX</b> com o nome <b>reply</b>: prioridade <b>10</b> → <code>inbound1.sendinblue.com</code> e prioridade <b>20</b> → <code>inbound2.sendinblue.com</code>.</li>
        <li>Na Brevo, o domínio principal precisa estar autenticado (Remetentes, domínios e IPs → Domínios).</li>
        <li>Aqui em cima, preencha <b>Domínio de respostas</b> com <code>{d}</code> e clique em Salvar.</li>
        <li>Clique no botão abaixo.</li>
      </ol>
      <Button size="sm" onClick={enable} loading={busy}>Ligar leitura de respostas</Button>
      <p className="text-muted">Depois disso, quem responder um e-mail de campanha sai da sequência na hora, entra no CRM com a etiqueta “Respondeu e-mail” e a resposta aparece no card do lead e nos alertas.</p>
    </div>
  );
}
