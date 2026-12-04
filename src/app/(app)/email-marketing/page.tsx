"use client";
import { useMemo, useRef, useState } from "react";
import { Send, Users, ClipboardPaste, CheckCircle2, XCircle, Loader2, Clock, Settings, Square } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Textarea, useApi, useToast } from "@/components/ui";
import { cn } from "@/lib/format";
import Link from "next/link";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Recipient = { email: string; name: string };
type Status = { state: "pending" | "sending" | "ok" | "error"; error?: string };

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

// Envia pela Netlify Function (brevo-send-email); fora da Netlify usa a rota do painel
async function sendOne(payload: any) {
  let res = await fetch("/.netlify/functions/brevo-send-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }).catch(() => null);
  if (!res || res.status === 404) res = await fetch("/api/marketing/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}

export default function Page() {
  const contacts = useApi<any[]>("/api/marketing/contacts");
  const [tab, setTab] = useState<"crm" | "paste">("crm");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const [pasted, setPasted] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("Olá {nome},\n\n");
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [running, setRunning] = useState(false);
  const stopRef = useRef(false);
  const { toast, node } = useToast();

  const list: Recipient[] = useMemo(() => {
    const m = new Map<string, Recipient>();
    if (tab === "crm") for (const c of contacts.data ?? []) if (selected.has(c.email)) m.set(c.email.toLowerCase(), { email: c.email.toLowerCase(), name: c.name });
    if (tab === "paste") for (const r of parsePasted(pasted)) m.set(r.email, r);
    return [...m.values()];
  }, [tab, contacts.data, selected, pasted]);

  const shown = (contacts.data ?? []).filter((c) => !filter || `${c.name} ${c.email}`.toLowerCase().includes(filter.toLowerCase()));
  const counts = Object.values(status).reduce((a, s) => ({ ...a, [s.state]: (a as any)[s.state] + 1 }), { pending: 0, sending: 0, ok: 0, error: 0 });

  async function send() {
    if (!subject.trim() || !body.trim()) return toast("Escreva o assunto e a mensagem.", "bad");
    if (!list.length) return toast("Selecione ou cole pelo menos um e-mail.", "bad");
    if (!confirm(`Enviar para ${list.length} contato(s)?`)) return;
    setRunning(true);
    stopRef.current = false;
    setStatus(Object.fromEntries(list.map((r) => [r.email, { state: "pending" } as Status])));
    for (const r of list) {
      if (stopRef.current) break;
      setStatus((s) => ({ ...s, [r.email]: { state: "sending" } }));
      try {
        await sendOne({ to: r.email, name: r.name, subject, text: body });
        setStatus((s) => ({ ...s, [r.email]: { state: "ok" } }));
      } catch (e) {
        setStatus((s) => ({ ...s, [r.email]: { state: "error", error: (e as Error).message } }));
        if (/configure|api key|unauthorized|401/i.test((e as Error).message)) { toast((e as Error).message, "bad"); break; }
      }
      await new Promise((res) => setTimeout(res, 350));
    }
    setRunning(false);
    toast("Envio finalizado.");
  }

  return (
    <>
      {node}
      <PageHeader title="E-mail Marketing" subtitle="Envio em lote pela Brevo, com personalização {nome} e status de cada contato."
        actions={<Link href="/configuracoes#brevo"><Button variant="ghost"><Settings className="h-4 w-4" /> Configurar Brevo</Button></Link>} />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card title="Destinatários" icon={<Users className="h-4 w-4" />} actions={<Badge tone="accent">{list.length} selecionado(s)</Badge>}>
          <div className="mb-3 flex gap-1">
            {([["crm", "Contatos com e-mail", Users], ["paste", "Colar lista", ClipboardPaste]] as const).map(([k, l, I]) => (
              <button key={k} onClick={() => setTab(k)} className={cn("flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs", tab === k ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted")}><I className="h-3.5 w-3.5" />{l}</button>
            ))}
          </div>
          {tab === "crm" ? (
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
                      {status[c.email.toLowerCase()] && <StatusIcon s={status[c.email.toLowerCase()]} />}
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

        <div className="space-y-4">
          <Card title="Mensagem" icon={<Send className="h-4 w-4" />}>
            <div className="space-y-3">
              <div><Label>Assunto</Label><Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Ex.: {nome}, uma condição especial para você" /></div>
              <div><Label hint="— use {nome} para o primeiro nome; aceita HTML">Corpo do e-mail</Label><Textarea rows={12} value={body} onChange={(e) => setBody(e.target.value)} /></div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={send} loading={running} disabled={running}><Send className="h-4 w-4" /> Enviar para {list.length}</Button>
                {running && <Button variant="danger" onClick={() => { stopRef.current = true; }}><Square className="h-4 w-4" /> Parar</Button>}
              </div>
            </div>
          </Card>
          {Object.keys(status).length > 0 && (
            <Card title="Status do envio" actions={<div className="flex gap-1.5 text-xs"><Badge tone="ok">{counts.ok} enviados</Badge><Badge tone="bad">{counts.error} erros</Badge><Badge>{counts.pending + counts.sending} na fila</Badge></div>}>
              <div className="mb-3 h-2 overflow-hidden rounded-full bg-panel-2"><div className="h-full bg-accent transition-all" style={{ width: `${((counts.ok + counts.error) / Math.max(1, Object.keys(status).length)) * 100}%` }} /></div>
              <div className="max-h-72 space-y-1 overflow-y-auto text-sm">
                {Object.entries(status).map(([email, s]) => (
                  <div key={email} className="flex items-center gap-2"><StatusIcon s={s} /><span className="truncate">{email}</span>{s.error && <span className="truncate text-xs text-bad">{s.error}</span>}</div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function StatusIcon({ s }: { s: Status }) {
  if (s.state === "ok") return <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" />;
  if (s.state === "error") return <XCircle className="h-4 w-4 shrink-0 text-bad" />;
  if (s.state === "sending") return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" />;
  return <Clock className="h-4 w-4 shrink-0 text-muted" />;
}
