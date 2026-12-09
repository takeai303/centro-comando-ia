"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Instagram, RefreshCw, Send, LogOut, Bot, MessageCircle, Settings } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Button, Card, Empty, ErrorBox, Loading, useApi, useToast } from "@/components/ui";
import { cn, dateTimeBR } from "@/lib/format";
import { MetaConnectButton, MetaPagePicker, MetaWebhookInfo } from "@/components/MetaConnect";

/* eslint-disable @typescript-eslint/no-explicit-any */
function Inbox() {
  const sp = useSearchParams();
  const [v, setV] = useState(0);
  const { data, loading, error } = useApi<any>(`/api/instagram/conversations?v=${v}`);
  const [open, setOpen] = useState<any>(null);
  const [msgs, setMsgs] = useState<any[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const { toast, node } = useToast();
  useEffect(() => { if (sp.get("ok")) toast(`Instagram @${sp.get("ok")} conectado! ✅`); if (sp.get("pagina")) toast(`Página "${sp.get("pagina")}" conectada, mas ela não tem um Instagram profissional ligado.`, "bad"); if (sp.get("erro")) toast(sp.get("erro")!, "bad"); }, [sp, toast]);
  useEffect(() => {
    if (!open) return;
    setMsgs(null);
    const load = () => apiFetch<any[]>(`/api/instagram/conversations/${open.id}`).then(setMsgs).catch((e) => toast((e as Error).message, "bad"));
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [open, toast]);
  useEffect(() => { endRef.current?.scrollIntoView(); }, [msgs?.length]);
  useEffect(() => { const t = setInterval(() => setV((x) => x + 1), 30000); return () => clearInterval(t); }, []);

  async function send() {
    if (!text.trim() || !open) return;
    setBusy(true);
    try {
      await apiFetch(`/api/instagram/conversations/${open.id}`, { method: "POST", json: { userId: open.userId, text } });
      setText("");
      setMsgs(await apiFetch<any[]>(`/api/instagram/conversations/${open.id}`));
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  async function disconnect() {
    if (!confirm("Desconectar o Instagram?")) return;
    await apiFetch("/api/instagram/disconnect", { method: "POST" }).catch(() => {});
    setV((x) => x + 1);
  }

  return (
    <>
      {node}
      <PageHeader title="Instagram Direct" subtitle="Conecte em 1 clique e veja todas as conversas do Direct. A IA responde automaticamente."
        actions={data?.connected ? <><Button variant="ghost" onClick={() => setV((x) => x + 1)}><RefreshCw className="h-4 w-4" /> Atualizar</Button><Button variant="ghost" onClick={disconnect}><LogOut className="h-4 w-4" /> Desconectar</Button></> : null} />
      {loading && !data ? <Loading /> : error ? <ErrorBox error={error} /> : !data?.connected ? (
        <Card>
          <div className="flex flex-col items-center gap-4 py-10 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] text-white shadow-xl"><Instagram className="h-10 w-10" /></div>
            <div><h2 className="text-lg font-semibold">Conecte seu Instagram profissional</h2><p className="max-w-md text-sm text-muted">Você entra com o Facebook, escolhe a Página ligada ao seu Instagram, autoriza as mensagens e pronto: todas as conversas do Direct aparecem aqui e a IA passa a responder.</p></div>
            {sp.get("escolher") ? <MetaPagePicker onDone={() => setV((x) => x + 1)} /> : <MetaConnectButton />}
            <MetaWebhookInfo />
            <p className="text-xs text-muted">Precisa ser conta Comercial ou de Criador. Prefere ManyChat? Configure em <Link href="/configuracoes#manychat" className="text-accent">Configurações → Instagram / ManyChat</Link>.</p>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
          <Card title={`@${data.username}`} icon={<Instagram className="h-4 w-4" />} actions={<Link href="/configuracoes#instagram" className="text-xs text-accent"><Settings className="inline h-3.5 w-3.5" /></Link>}>
            {!data.conversations.length ? <Empty>Nenhuma conversa no Direct ainda.</Empty> : (
              <div className="max-h-[65vh] space-y-1 overflow-y-auto">
                {data.conversations.map((c: any) => (
                  <button key={c.id} onClick={() => setOpen(c)} className={cn("flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition", open?.id === c.id ? "bg-accent/12 ring-1 ring-accent/40" : "hover:bg-panel-2/60")}>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] text-sm font-bold text-white">{(c.username[0] ?? "?").toUpperCase()}</div>
                    <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><b className="truncate text-sm">@{c.username}</b><span className="ml-auto shrink-0 text-[10px] text-muted">{dateTimeBR(c.updated)}</span></div><div className="truncate text-xs text-muted">{c.lastFromMe ? "Você: " : ""}{c.last}</div></div>
                  </button>
                ))}
              </div>
            )}
          </Card>
          <Card title={open ? `@${open.username}` : "Conversa"} icon={<MessageCircle className="h-4 w-4" />} actions={<span className="flex items-center gap-1 text-xs text-accent"><Bot className="h-3.5 w-3.5" /> IA respondendo automaticamente</span>}>
            {!open ? <Empty>Escolha uma conversa à esquerda.</Empty> : !msgs ? <Loading /> : (
              <>
                <div className="max-h-[55vh] min-h-[300px] space-y-2 overflow-y-auto pr-1">
                  {msgs.map((m) => (
                    <div key={m.id} className={cn("flex", m.fromMe ? "justify-end" : "justify-start")}>
                      <div className={cn("max-w-[78%] rounded-2xl px-3.5 py-2 text-sm", m.fromMe ? "rounded-br-sm bg-accent/20" : "rounded-bl-sm bg-panel-2")}>
                        {m.attachment && <a href={m.attachment} target="_blank" rel="noreferrer" className="block text-xs text-accent underline">📎 anexo</a>}
                        <div className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</div>
                        <div className="mt-0.5 text-right text-[10px] text-muted">{dateTimeBR(m.at)}</div>
                      </div>
                    </div>
                  ))}
                  <div ref={endRef} />
                </div>
                <div className="mt-3 flex gap-2">
                  <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Responder como atendente…" className="min-w-0 flex-1 rounded-xl border border-line bg-bg/60 px-3 py-2.5 text-sm outline-none focus:border-accent/60" />
                  <Button onClick={send} loading={busy} disabled={!text.trim()}><Send className="h-4 w-4" /></Button>
                </div>
              </>
            )}
          </Card>
        </div>
      )}
      {data?.connected && <details className="mt-4"><summary className="cursor-pointer text-xs text-muted">Dados para o Webhook (token de verificação)</summary><div className="mt-2"><MetaWebhookInfo /></div></details>}
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<Loading />}><Inbox /></Suspense>;
}
