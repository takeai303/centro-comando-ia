"use client";
import { useState } from "react";
import { Inbox, Send, Sparkles, PenLine, Bot, Reply } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { ApprovalQueue } from "@/components/ApprovalQueue";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Textarea, useApi, useToast } from "@/components/ui";
import { cn, dateTimeBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */

function Compose({ initial, onClose, toast }: { initial: any; onClose: () => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const [f, setF] = useState({ to: "", subject: "", text: "", account: "", inReplyTo: "", ...initial });
  const [instr, setInstr] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  async function send() {
    setBusy("send");
    try { await apiFetch("/api/email/send", { method: "POST", json: { ...f, account: f.account || undefined } }); toast("E-mail enviado."); onClose(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function ai() {
    setBusy("ai");
    try { await apiFetch("/api/email/draft", { method: "POST", json: { to: f.to, instructions: instr } }); toast("Rascunho da IA criado em 'Rascunhos da IA'."); onClose(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  return (
    <Modal open onClose={onClose} title="Novo e-mail" wide>
      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <div><Label>Para</Label><Input value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} placeholder="email@exemplo.com" /></div>
        <div><Label>Enviar por</Label><Select value={f.account} onChange={(e) => setF({ ...f, account: e.target.value })}><option value="">Conta padrão</option><option value="gmail">Gmail</option><option value="outlook">Outlook</option></Select></div>
      </div>
      <div className="mt-3"><Label>Assunto</Label><Input value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></div>
      <div className="mt-3"><Label>Mensagem</Label><Textarea rows={9} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></div>
      <Button className="mt-3" onClick={send} loading={busy === "send"} disabled={!f.to || !f.subject}><Send className="h-4 w-4" /> Enviar agora</Button>
      <div className="mt-5 border-t border-line pt-4">
        <Label>Ou peça para a IA escrever (vai para aprovação)</Label>
        <div className="flex gap-2"><Input value={instr} onChange={(e) => setInstr(e.target.value)} placeholder="Ex.: follow-up da proposta enviada semana passada, oferecer call" /><Button variant="ghost" onClick={ai} loading={busy === "ai"} disabled={!f.to || !instr}><Sparkles className="h-4 w-4" /> Gerar</Button></div>
      </div>
    </Modal>
  );
}

function Reader({ id, onReply, toast }: { id: string; onReply: (m: any) => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const { data, error, loading } = useApi<any>(`/api/email/message?id=${encodeURIComponent(id)}`);
  const [busy, setBusy] = useState(false);
  async function suggest() {
    setBusy(true);
    try { await apiFetch("/api/email/suggest", { method: "POST", json: { id } }); toast("Sugestão de resposta criada em 'Rascunhos da IA'."); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  if (loading) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-base font-semibold">{data.subject}</h3>
        <div className="mt-1 text-xs text-muted">De <b className="text-ink">{data.from}</b> &lt;{data.fromEmail}&gt; • {dateTimeBR(data.date)} <Badge>{data.account}</Badge></div>
        <div className="text-xs text-muted">Para {data.to}</div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={suggest} loading={busy}><Bot className="h-3.5 w-3.5" /> Sugerir resposta com IA</Button>
        <Button size="sm" variant="ghost" onClick={() => onReply(data)}><Reply className="h-3.5 w-3.5" /> Responder</Button>
      </div>
      {data.html ? (
        <iframe sandbox="" srcDoc={data.html} className="h-[60vh] w-full rounded-lg bg-white" title="email" />
      ) : (
        <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-bg/60 p-3 font-sans text-sm">{data.text}</pre>
      )}
    </div>
  );
}

export default function Page() {
  const [tab, setTab] = useState<"inbox" | "sent" | "drafts">("inbox");
  const [account, setAccount] = useState("");
  const [v, setV] = useState(0);
  const list = useApi<any>(tab === "drafts" ? null : `/api/email/list?folder=${tab}${account ? `&account=${account}` : ""}&v=${v}`);
  const [selected, setSelected] = useState<string | null>(null);
  const [compose, setCompose] = useState<any>(null);
  const [triage, setTriage] = useState(false);
  const { toast, node } = useToast();

  async function runTriage() {
    setTriage(true);
    try { const r = await apiFetch<any>("/api/email/triage", { method: "POST" }); toast(`IA analisou ${r.analisados} e-mails não lidos e criou ${r.sugestoes} sugestões.`); setTab("drafts"); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setTriage(false); }
  }

  const tabs = [
    { id: "inbox", label: "Caixa de Entrada", icon: Inbox },
    { id: "sent", label: "Enviados", icon: Send },
    { id: "drafts", label: "Rascunhos da IA", icon: Bot },
  ] as const;

  return (
    <>
      {node}
      <PageHeader title="Central de E-mails" subtitle="Gmail e Outlook unificados. A IA lê, sugere respostas e envia somente após sua aprovação."
        actions={<>
          <Button variant="ghost" onClick={runTriage} loading={triage}><Sparkles className="h-4 w-4" /> IA: analisar não lidos</Button>
          <Button onClick={() => setCompose({})}><PenLine className="h-4 w-4" /> Escrever</Button>
        </>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => { setTab(id); setSelected(null); }} className={cn("flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm", tab === id ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted")}>
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
        {tab !== "drafts" && (
          <Select value={account} onChange={(e) => setAccount(e.target.value)} className="ml-auto w-auto py-1.5"><option value="">Todas as contas</option><option value="gmail">Gmail</option><option value="outlook">Outlook</option></Select>
        )}
      </div>
      {tab === "drafts" ? (
        <div className="max-w-3xl"><ApprovalQueue /></div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
          <Card className="max-h-[78vh] overflow-y-auto">
            {list.loading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : !list.data?.accounts?.length ? <ErrorBox error="E-mail: configure Gmail ou Outlook em Configurações." /> : (
              <>
                {list.data.errors?.map((er: string) => <div key={er} className="mb-2"><ErrorBox error={er} /></div>)}
                {!list.data.items.length ? <Empty>Nenhum e-mail.</Empty> : (
                  <ul className="-mx-2 space-y-1">
                    {list.data.items.map((m: any) => (
                      <li key={m.id}>
                        <button onClick={() => setSelected(m.id)} className={cn("w-full rounded-md px-2 py-2 text-left transition", selected === m.id ? "bg-accent/10" : "hover:bg-panel-2")}>
                          <div className="flex items-center gap-2 text-sm">
                            {m.unread && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />}
                            <span className={cn("truncate", m.unread && "font-semibold")}>{tab === "sent" ? m.to : m.from}</span>
                            <span className="ml-auto shrink-0 font-mono text-[10px] text-muted">{dateTimeBR(m.date)}</span>
                          </div>
                          <div className="flex items-center gap-2"><span className="truncate text-xs text-muted">{m.subject}</span><Badge>{m.account}</Badge></div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </Card>
          <Card>
            {selected ? (
              <Reader key={selected} id={selected} toast={toast} onReply={(m) => setCompose({ to: m.fromEmail, subject: m.subject.startsWith("Re:") ? m.subject : `Re: ${m.subject}`, account: m.account, inReplyTo: m.messageId, text: `\n\n---\nEm ${dateTimeBR(m.date)}, ${m.from} escreveu:\n${(m.text || "").slice(0, 1500)}` })} />
            ) : <Empty>Selecione um e-mail para ler.</Empty>}
          </Card>
        </div>
      )}
      {compose && <Compose initial={compose} onClose={() => { setCompose(null); setV(v + 1); }} toast={toast} />}
    </>
  );
}
