"use client";
import { useEffect, useMemo, useState } from "react";
import { Send, Users, ClipboardPaste, CheckCircle2, XCircle, Loader2, Clock, Settings, Pause, Play, RotateCcw, Trash2, CalendarClock, MailOpen, MousePointerClick, BadgeDollarSign, BarChart3, PenSquare } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Stat, Textarea, useApi, useToast } from "@/components/ui";
import { SchedulePicker, localInputToIso, fmtWhen, toLocalInput } from "@/components/SchedulePicker";
import { cn, dateTimeBR } from "@/lib/format";
import Link from "next/link";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Recipient = { email: string; name: string };
type Stats = { sent: number; opened: number; clicked: number; converted: number; errors: number; pending: number; openRate: number; clickRate: number; convRate: number };

function parsePasted(text: string): Recipient[] {
  const out: Recipient[] = [];
  for (const line of text.split(/[\n;]+/)) {
    const m = line.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
    if (!m) continue;
    const name = line.replace(m[0], "").replace(/[<>,"\t]/g, " ").trim();
    out.push({ email: m[0].toLowerCase(), name });
  }
  return out;
}

const CST: Record<string, { label: string; tone: "ok" | "warn" | "neutral" | "accent" }> = {
  draft: { label: "Rascunho", tone: "neutral" }, scheduled: { label: "Agendado", tone: "accent" }, sending: { label: "Enviando", tone: "accent" }, paused: { label: "Pausado", tone: "warn" }, done: { label: "Concluído", tone: "ok" },
};

export default function Page() {
  const [tab, setTab] = useState<"new" | "metrics">("new");
  const [openId, setOpenId] = useState<string | null>(null);
  const { toast, node } = useToast();
  return (
    <>
      {node}
      <PageHeader title="E-mail Marketing" subtitle="Envie agora ou agende (dia, data e hora) e acompanhe aberturas, cliques e conversões."
        actions={<Link href="/configuracoes#brevo"><Button variant="ghost"><Settings className="h-4 w-4" /> Configurar Brevo</Button></Link>} />
      <div className="mb-4 flex gap-1">
        {([["new", "Nova campanha", PenSquare], ["metrics", "Campanhas e métricas", BarChart3]] as const).map(([k, l, I]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm", tab === k ? "border-accent/40 bg-accent/15 font-medium text-accent" : "border-line text-muted hover:text-ink")}><I className="h-4 w-4" />{l}</button>
        ))}
      </div>
      {tab === "new" ? <Composer toast={toast} onCreated={(id) => { setOpenId(id); setTab("metrics"); }} /> : <Metrics toast={toast} openId={openId} setOpenId={setOpenId} />}
    </>
  );
}

function Composer({ toast, onCreated }: { toast: (m: string, t?: any) => void; onCreated: (id: string) => void }) {
  const contacts = useApi<any[]>("/api/marketing/contacts");
  const [src, setSrc] = useState<"crm" | "paste">("crm");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const [pasted, setPasted] = useState("");
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("Olá {nome},\n\n");
  const [schedOn, setSchedOn] = useState(false);
  const [schedAt, setSchedAt] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const list: Recipient[] = useMemo(() => {
    const m = new Map<string, Recipient>();
    if (src === "crm") for (const c of contacts.data ?? []) if (selected.has(c.email)) m.set(c.email.toLowerCase(), { email: c.email.toLowerCase(), name: c.name });
    if (src === "paste") for (const r of parsePasted(pasted)) m.set(r.email, r);
    return [...m.values()];
  }, [src, contacts.data, selected, pasted]);
  const shown = (contacts.data ?? []).filter((c) => !filter || `${c.name} ${c.email}`.toLowerCase().includes(filter.toLowerCase()));

  async function create(mode: "now" | "schedule" | "draft") {
    if (!subject.trim() || !body.trim()) return toast("Escreva o assunto e a mensagem.", "bad");
    if (!list.length) return toast("Selecione ou cole pelo menos um e-mail.", "bad");
    if (mode === "schedule" && !schedAt) return toast("Escolha o dia e a hora do envio.", "bad");
    if (mode === "now" && !confirm(`Enviar agora para ${list.length} contato(s)?`)) return;
    setBusy(mode);
    try {
      const c = await apiFetch<any>("/api/email-campaigns", { method: "POST", json: { name, subject, body, recipients: list, start: mode === "now", scheduledAt: mode === "schedule" ? localInputToIso(schedAt) : null } });
      toast(mode === "schedule" ? `Campanha agendada para ${fmtWhen(schedAt)}.` : mode === "now" ? "Envio iniciado!" : "Rascunho salvo.");
      onCreated(c.id);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
      <Card title="Destinatários" icon={<Users className="h-4 w-4" />} actions={<Badge tone="accent">{list.length} selecionado(s)</Badge>}>
        <div className="mb-3 flex gap-1">
          {([["crm", "Contatos com e-mail", Users], ["paste", "Colar lista", ClipboardPaste]] as const).map(([k, l, I]) => (
            <button key={k} onClick={() => setSrc(k)} className={cn("flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs", src === k ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted")}><I className="h-3.5 w-3.5" />{l}</button>
          ))}
        </div>
        {src === "crm" ? (
          contacts.loading ? <Loading /> : contacts.error ? <ErrorBox error={contacts.error} /> : !contacts.data?.length ? <Empty>Nenhum contato com e-mail no CRM ou na Prospecção. Adicione o e-mail no card do lead ou cole uma lista.</Empty> : (
            <>
              <div className="mb-2 flex gap-2">
                <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrar" className="py-1.5" />
                <Button size="sm" variant="ghost" onClick={() => setSelected(new Set([...selected, ...shown.map((c) => c.email)]))}>Todos</Button>
                <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Limpar</Button>
              </div>
              <div className="max-h-[420px] space-y-1 overflow-y-auto">
                {shown.map((c) => (
                  <label key={c.source + c.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-panel-2/60">
                    <input type="checkbox" checked={selected.has(c.email)} onChange={(e) => { const s = new Set(selected); if (e.target.checked) s.add(c.email); else s.delete(c.email); setSelected(s); }} className="accent-[var(--color-accent)]" />
                    <span className="min-w-0 flex-1"><span className="block truncate">{c.name || "—"}</span><span className="block truncate text-xs text-muted">{c.email}</span></span>
                    <Badge>{c.source}</Badge>
                  </label>
                ))}
              </div>
            </>
          )
        ) : (
          <>
            <Label hint="(um por linha: e-mail ou Nome <e-mail>)">Lista de e-mails</Label>
            <Textarea rows={12} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder={"maria@email.com\nJoão Silva <joao@email.com>"} />
          </>
        )}
      </Card>

      <Card title="Mensagem" icon={<Send className="h-4 w-4" />}>
        <div className="space-y-3">
          <div><Label>Nome da campanha</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Black Friday clientes antigos" /></div>
          <div><Label>Assunto</Label><Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Ex.: {nome}, uma condição especial para você" /></div>
          <div><Label hint="— use {nome} para o primeiro nome; aceita HTML; links são rastreados automaticamente">Corpo do e-mail</Label><Textarea rows={12} value={body} onChange={(e) => setBody(e.target.value)} /></div>
          <SchedulePicker enabled={schedOn} onEnabled={setSchedOn} value={schedAt} onChange={setSchedAt} label="Agendar o envio (dia, data e hora)" />
          <div className="flex flex-wrap gap-2">
            {schedOn
              ? <Button onClick={() => create("schedule")} loading={busy === "schedule"} disabled={!!busy}><CalendarClock className="h-4 w-4" /> Agendar para {list.length}</Button>
              : <Button onClick={() => create("now")} loading={busy === "now"} disabled={!!busy}><Send className="h-4 w-4" /> Enviar agora para {list.length}</Button>}
            <Button variant="ghost" onClick={() => create("draft")} loading={busy === "draft"} disabled={!!busy}>Salvar rascunho</Button>
          </div>
          <p className="text-[11px] text-muted">O envio roda no servidor (pode fechar o painel). Aberturas são medidas por um pixel invisível e cliques pelos links do e-mail; conversão é quando a pessoa abre um pedido de pagamento (Pix ou cartão) em até 30 dias.</p>
        </div>
      </Card>
    </div>
  );
}

function Rate({ icon: I, label, value, count, tone }: { icon: React.ElementType; label: string; value: number; count: number; tone: string }) {
  return (
    <div className="kpi-card rounded-xl border border-line bg-panel-2/60 p-3.5">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted"><I className={cn("h-3.5 w-3.5", tone)} />{label}</div>
      <div className={cn("mt-1 font-mono text-2xl font-semibold", tone)}>{value.toLocaleString("pt-BR")}%</div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-panel"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, value)}%` }} /></div>
      <div className="mt-1 text-xs text-muted">{count.toLocaleString("pt-BR")} {count === 1 ? "pessoa" : "pessoas"}</div>
    </div>
  );
}

function Metrics({ toast, openId, setOpenId }: { toast: (m: string, t?: any) => void; openId: string | null; setOpenId: (id: string | null) => void }) {
  const [v, setV] = useState(0);
  const data = useApi<{ total: Stats; campaigns: any[] }>(`/api/email-campaigns?v=${v}`);
  const t = data.data?.total;
  return (
    <div className="space-y-4">
      {t && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Stat label="E-mails enviados" value={t.sent.toLocaleString("pt-BR")} sub={`${t.pending} na fila · ${t.errors} erros`} />
          <Rate icon={MailOpen} label="Taxa de abertura" value={t.openRate} count={t.opened} tone="text-accent" />
          <Rate icon={MousePointerClick} label="Taxa de cliques" value={t.clickRate} count={t.clicked} tone="text-accent-2" />
          <Rate icon={BadgeDollarSign} label="Taxa de conversão" value={t.convRate} count={t.converted} tone="text-ok" />
          <Stat label="Cliques por abertura" value={`${t.opened ? Math.round((t.clicked / t.opened) * 1000) / 10 : 0}%`} sub="de quem abriu, quantos clicaram" />
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card title="Campanhas" icon={<BarChart3 className="h-4 w-4" />}>
          {data.loading && !data.data ? <Loading /> : data.error ? <ErrorBox error={data.error} /> : !data.data?.campaigns.length ? <Empty>Nenhuma campanha ainda. Crie uma em “Nova campanha”.</Empty> : (
            <div className="space-y-1.5">
              {data.data.campaigns.map((c) => (
                <div key={c.id} onClick={() => setOpenId(c.id)} className={cn("cursor-pointer rounded-xl border p-2.5 text-sm transition", openId === c.id ? "border-accent/50 bg-accent/10" : "border-line hover:bg-panel-2/50")}>
                  <div className="flex items-center gap-2"><b className="min-w-0 flex-1 truncate">{c.name}</b><Badge tone={CST[c.status]?.tone ?? "neutral"}>{CST[c.status]?.label ?? c.status}</Badge></div>
                  {c.status === "scheduled" && c.scheduledAt && <div className="mt-1 text-[11px] text-accent">📅 {fmtWhen(c.scheduledAt)}</div>}
                  <div className="mt-1.5 grid grid-cols-4 gap-1 text-center text-[11px]">
                    <div><b className="block font-mono text-xs">{c.stats.sent}</b><span className="text-muted">enviados</span></div>
                    <div><b className="block font-mono text-xs text-accent">{c.stats.openRate}%</b><span className="text-muted">abertura</span></div>
                    <div><b className="block font-mono text-xs text-accent-2">{c.stats.clickRate}%</b><span className="text-muted">cliques</span></div>
                    <div><b className="block font-mono text-xs text-ok">{c.stats.convRate}%</b><span className="text-muted">conversão</span></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
        {openId ? <CampaignDetail id={openId} toast={toast} onChanged={() => setV((x) => x + 1)} onDeleted={() => { setOpenId(null); setV((x) => x + 1); }} /> : <Card><Empty>Escolha uma campanha para ver quem abriu, clicou e comprou.</Empty></Card>}
      </div>
    </div>
  );
}

function CampaignDetail({ id, toast, onChanged, onDeleted }: { id: string; toast: (m: string, t?: any) => void; onChanged: () => void; onDeleted: () => void }) {
  const [c, setC] = useState<any>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [schedOpen, setSchedOpen] = useState(false);
  const [schedAt, setSchedAt] = useState("");
  const load = () => apiFetch<any>(`/api/email-campaigns/${id}`).then(setC).catch((e) => toast((e as Error).message, "bad"));
  useEffect(() => { setC(null); load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Enquanto a tela está aberta, o navegador também empurra a fila
  useEffect(() => {
    if (c?.status !== "sending") return;
    const tm = setInterval(async () => {
      try { await apiFetch(`/api/email-campaigns/${id}`, { method: "POST", json: { action: "tick" } }); } catch { /* ignore */ }
      await load(); onChanged();
    }, 4000);
    return () => clearInterval(tm);
  }, [c?.status, id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function act(action: string, extra: Record<string, unknown> = {}) {
    setBusy(action);
    try { await apiFetch(`/api/email-campaigns/${id}`, { method: "POST", json: { action, ...extra } }); await load(); onChanged(); if (action === "schedule") setSchedOpen(false); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function remove() {
    if (!confirm("Excluir esta campanha e as métricas dela?")) return;
    try { await apiFetch(`/api/email-campaigns/${id}`, { method: "DELETE" }); onDeleted(); } catch (e) { toast((e as Error).message, "bad"); }
  }
  if (!c) return <Card><Loading /></Card>;
  const s: Stats = c.stats;
  const total = c.recipients.length;
  const editable = c.status !== "sending" && c.status !== "done";
  return (
    <Card title={c.name} icon={<Send className="h-4 w-4" />} actions={<Badge tone={CST[c.status]?.tone ?? "neutral"}>{CST[c.status]?.label ?? c.status}</Badge>}>
      <p className="mb-2 truncate text-xs text-muted">Assunto: <b className="text-ink">{c.subject}</b></p>
      {c.status === "scheduled" && c.scheduledAt && <div className="mb-2 flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/5 p-2.5 text-sm"><CalendarClock className="h-4 w-4 text-accent" /> Envio programado para <b>{fmtWhen(c.scheduledAt)}</b></div>}
      <div className="mb-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Enviados" value={`${s.sent}/${total}`} sub={s.errors ? `${s.errors} erros` : undefined} />
        <Stat label="Abertura" value={`${s.openRate}%`} sub={`${s.opened} abriram`} tone="accent" />
        <Stat label="Cliques" value={`${s.clickRate}%`} sub={`${s.clicked} clicaram`} />
        <Stat label="Conversão" value={`${s.convRate}%`} sub={`${s.converted} compraram`} tone="ok" />
      </div>
      <div className="mb-3 h-2 overflow-hidden rounded-full bg-panel-2"><div className="h-full bg-accent transition-all" style={{ width: `${total ? ((s.sent + s.errors) / total) * 100 : 0}%` }} /></div>
      <div className="mb-3 flex flex-wrap gap-2">
        {editable && <Button size="sm" onClick={() => act("start")} loading={busy === "start"}><Play className="h-4 w-4" /> Enviar agora</Button>}
        {editable && <Button size="sm" variant="ghost" onClick={() => { setSchedAt(c.scheduledAt ? toLocalInput(new Date(c.scheduledAt)) : ""); setSchedOpen(!schedOpen); }}><CalendarClock className="h-4 w-4" /> {c.status === "scheduled" ? "Mudar agendamento" : "Agendar"}</Button>}
        {(c.status === "sending" || c.status === "scheduled") && <Button size="sm" variant="ghost" onClick={() => act("pause")} loading={busy === "pause"}><Pause className="h-4 w-4" /> {c.status === "scheduled" ? "Cancelar agendamento" : "Pausar"}</Button>}
        {s.errors > 0 && <Button size="sm" variant="ghost" onClick={() => act("retry")} loading={busy === "retry"}><RotateCcw className="h-4 w-4" /> Reenviar erros</Button>}
        <Button size="sm" variant="ghost" onClick={remove}><Trash2 className="h-4 w-4" /> Excluir</Button>
        {schedOpen && <div className="w-full space-y-2"><SchedulePicker enabled onEnabled={(x) => !x && setSchedOpen(false)} value={schedAt} onChange={setSchedAt} label="Agendar para (dia, data e hora)" /><Button size="sm" disabled={!schedAt} loading={busy === "schedule"} onClick={() => act("schedule", { at: localInputToIso(schedAt) })}><CalendarClock className="h-4 w-4" /> Confirmar agendamento</Button></div>}
      </div>
      <div className="max-h-[420px] space-y-1 overflow-y-auto text-sm">
        {c.recipients.map((r: any) => (
          <div key={r.id} className="flex items-center gap-2 rounded-lg border border-line bg-bg/30 px-2.5 py-1.5">
            {r.status === "SENT" ? <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" /> : r.status === "ERROR" ? <XCircle className="h-4 w-4 shrink-0 text-bad" /> : r.status === "SENDING" ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" /> : <Clock className="h-4 w-4 shrink-0 text-muted" />}
            <span className="min-w-0 flex-1 truncate">{r.name ? <b>{r.name} </b> : null}<span className="text-muted">{r.email}</span></span>
            {r.openedAt && <span title={`Abriu ${r.opens}x · ${dateTimeBR(r.openedAt)}`}><MailOpen className="h-4 w-4 text-accent" /></span>}
            {r.clickedAt && <span title={`Clicou ${r.clicks}x · ${dateTimeBR(r.clickedAt)}`}><MousePointerClick className="h-4 w-4 text-accent-2" /></span>}
            {r.convertedAt && <span title={`Comprou · ${dateTimeBR(r.convertedAt)}`}><BadgeDollarSign className="h-4 w-4 text-ok" /></span>}
            {r.error && <span className="max-w-[40%] truncate text-xs text-bad" title={r.error}>{r.error}</span>}
          </div>
        ))}
      </div>
    </Card>
  );
}
