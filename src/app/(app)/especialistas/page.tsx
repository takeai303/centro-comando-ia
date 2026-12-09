"use client";
// Time de Especialistas IA: escolha o especialista e converse. Social Media também gera as imagens dos criativos.
import { useEffect, useRef, useState } from "react";
import { Send, ImageIcon, Copy, Check, Trash2, Download } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Button, Card, ErrorBox, Loading, Textarea } from "@/components/ui";
import { cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
type Msg = { role: "user" | "assistant"; text: string; image?: string };

export default function Especialistas() {
  const [list, setList] = useState<any[] | null>(null);
  const [sel, setSel] = useState("copywriter");
  const [chats, setChats] = useState<Record<string, Msg[]>>({});
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(-1);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch<{ specialists: any[] }>("/api/specialists/chat").then((r) => setList(r.specialists)).catch((e) => setErr(e.message));
    try { setChats(JSON.parse(localStorage.getItem("scala_specialists") || "{}")); } catch { /* sem armazenamento */ }
  }, []);
  useEffect(() => { try { localStorage.setItem("scala_specialists", JSON.stringify(Object.fromEntries(Object.entries(chats).map(([k, v]) => [k, v.map((m) => ({ ...m, image: undefined })).slice(-30)])))); } catch { /* cheio */ } }, [chats]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [chats, sel, busy]);

  const sp = list?.find((s) => s.id === sel);
  const msgs = chats[sel] ?? [];
  const push = (m: Msg) => setChats((c) => ({ ...c, [sel]: [...(c[sel] ?? []), m] }));

  async function send(t = text) {
    const msg = t.trim(); if (!msg || busy) return;
    setText(""); setErr(""); const next = [...msgs, { role: "user" as const, text: msg }];
    setChats((c) => ({ ...c, [sel]: next })); setBusy(true);
    try { push({ role: "assistant", text: (await apiFetch<{ reply: string }>("/api/specialists/chat", { method: "POST", json: { id: sel, messages: next.map(({ role, text }) => ({ role, text })) } })).reply }); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  async function image() {
    const brief = text.trim() || [...msgs].reverse().find((m) => m.role === "user")?.text || "";
    if (!brief) { setErr("Descreva o criativo na caixa de texto e clique em Gerar imagem."); return; }
    setErr(""); setBusy(true); push({ role: "user", text: `🎨 Gerar imagem: ${brief}` }); setText("");
    try { push({ role: "assistant", text: "Aqui está o criativo:", image: (await apiFetch<{ image: string }>("/api/specialists/image", { method: "POST", json: { brief } })).image }); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Time de Especialistas IA" subtitle="Copywriter, gestor de tráfego, web designer, social media, consultor jurídico e contábil trabalhando para a sua empresa. Os vendedores que atendem no WhatsApp ficam em Agentes de IA." />
      {err && <ErrorBox error={err} />}
      {!list ? <Loading /> : (
        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
          <div className="space-y-2">
            {list.map((s) => (
              <button key={s.id} onClick={() => setSel(s.id)} className={cn("flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition", sel === s.id ? "border-accent bg-accent/10 shadow" : "border-line bg-panel hover:border-accent/40")}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl" style={{ background: `${s.color}22` }}>{s.emoji}</span>
                <span className="min-w-0"><b className="block text-sm">{s.name}</b><span className="text-xs text-muted">{s.role}</span></span>
              </button>
            ))}
          </div>
          <Card title={sp ? `${sp.emoji} ${sp.name}` : ""} actions={msgs.length ? <Button variant="ghost" size="sm" onClick={() => setChats((c) => ({ ...c, [sel]: [] }))}><Trash2 className="h-3.5 w-3.5" /> Nova conversa</Button> : null}>
            <div className="flex h-[62vh] flex-col">
              <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                {!msgs.length && sp && (
                  <div className="rounded-2xl bg-panel-2 p-4 text-sm">
                    <p>{sp.intro}</p>
                    <p className="mt-3 text-xs font-bold uppercase tracking-wide text-muted">Experimente pedir</p>
                    <div className="mt-2 flex flex-wrap gap-2">{sp.examples.map((x: string) => <button key={x} onClick={() => send(x)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-accent/50">{x}</button>)}</div>
                  </div>
                )}
                {msgs.map((m, i) => (
                  <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                    <div className={cn("group relative max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm", m.role === "user" ? "rounded-br-sm bg-accent/20" : "rounded-bl-sm bg-panel-2")}>
                      {m.text}
                      {m.image && <div className="mt-2"><img src={m.image} alt="Criativo" className="max-h-80 rounded-xl" /><a href={m.image} download="criativo-scala-ai.png" className="mt-1 inline-flex items-center gap-1 text-xs text-accent"><Download className="h-3 w-3" /> Baixar imagem</a></div>}
                      {m.role === "assistant" && !m.image && (
                        <button onClick={() => { navigator.clipboard.writeText(m.text); setCopied(i); setTimeout(() => setCopied(-1), 1200); }} className="absolute -right-2 -top-2 hidden rounded-full border border-line bg-panel p-1 group-hover:block" title="Copiar">{copied === i ? <Check className="h-3 w-3 text-ok" /> : <Copy className="h-3 w-3" />}</button>
                      )}
                    </div>
                  </div>
                ))}
                {busy && <div className="text-xs text-muted">{sp?.name} está trabalhando...</div>}
                <div ref={end} />
              </div>
              <div className="mt-3 flex items-end gap-2">
                <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder={`Peça algo para o ${sp?.name ?? "especialista"}...`} className="flex-1" />
                {sp?.image && <Button variant="ghost" onClick={image} disabled={busy} title="Gerar a imagem do criativo"><ImageIcon className="h-4 w-4" /> Gerar imagem</Button>}
                <Button onClick={() => send()} loading={busy}><Send className="h-4 w-4" /></Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
