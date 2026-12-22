"use client";
import { AgentFace } from "@/components/AgentFace";
// Time de Especialistas (fica no Escritório Virtual): escolha o especialista e converse. Social Media também gera as imagens dos criativos.
import { useEffect, useRef, useState } from "react";
import { Send, ImageIcon, Copy, Check, Trash2, Download, Instagram } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { IgPostModal } from "@/components/IgPostModal";
import { AutopilotCard } from "@/components/AutopilotCard";
import { apiFetch, Button, Card, ErrorBox, Loading, Textarea } from "@/components/ui";
import { cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
type Msg = { role: "user" | "assistant"; text: string; image?: string; imageId?: string; brief?: string };

export function SpecialistsTeam({ embedded = false }: { embedded?: boolean }) {
  const [list, setList] = useState<any[] | null>(null);
  const [sel, setSel] = useState("copywriter");
  const [chats, setChats] = useState<Record<string, Msg[]>>({});
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(-1);
  const [okMsg, alertOk] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<"chat" | "claude">("chat");
  const [jobs, setJobs] = useState<any[]>([]);
  const [igItem, setIgItem] = useState<{ imageId: string; image: string; brief: string } | null>(null);
  const toast = (t: string, tone?: "ok" | "bad") => { if (tone === "bad") setErr(t); else { setErr(""); alertOk(t); } };

  useEffect(() => {
    apiFetch<{ specialists: any[] }>("/api/specialists/chat").then((r) => setList(r.specialists)).catch((e) => setErr(e.message));
    try { setChats(JSON.parse(localStorage.getItem("scala_specialists") || "{}")); } catch { /* sem armazenamento */ }
    const e = new URLSearchParams(window.location.search).get("e");
    if (e) { setSel(e); setTab("claude"); }
  }, []);
  // Pedidos que o Claude fez a este especialista
  useEffect(() => { apiFetch<any[]>(`/api/specialists/jobs?id=${sel}`).then(setJobs).catch(() => setJobs([])); }, [sel, tab]);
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
    try { const r = await apiFetch<{ image: string; imageId: string | null }>("/api/specialists/image", { method: "POST", json: { brief } }); push({ role: "assistant", text: "Aqui está o criativo:", image: r.image, imageId: r.imageId ?? undefined, brief }); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      {embedded
        ? <div id="especialistas" className="scroll-mt-20"><h2 className="text-lg font-bold">Time de Especialistas</h2><p className="text-sm text-muted">Copywriter, gestor de tráfego, web designer, social media, consultora de vendas, estrategista digital, consultor jurídico e contábil trabalhando para a sua empresa.</p></div>
        : <PageHeader title="Time de Especialistas" subtitle="Copywriter, gestor de tráfego, web designer, social media, consultora de vendas (SPIN e Storytelling), estrategista digital, consultor jurídico e contábil trabalhando para a sua empresa." />}
      {err && <ErrorBox error={err} />}
      {okMsg && <div className="rounded-xl border border-ok/40 bg-ok/10 px-3 py-2 text-sm text-ok">{okMsg}</div>}
      <IgPostModal item={igItem} onClose={() => setIgItem(null)} toast={toast} />
      <AutopilotCard />
      {!list ? <Loading /> : (
        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
          <div className="space-y-2">
            {list.map((s) => (
              <button key={s.id} onClick={() => setSel(s.id)} className={cn("flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition", sel === s.id ? "border-accent bg-accent/10 shadow" : "border-line bg-panel hover:border-accent/40")}>
                <AgentFace name={s.person} avatarUrl={`face:${s.face}`} realSrc={`/api/public/face/spec-${s.id}`} size={46} badge={false} />
                <span className="min-w-0"><b className="block text-sm">{s.person}</b><span className="text-xs text-muted">{s.name} · {s.role}</span></span>
              </button>
            ))}
          </div>
          <Card title={sp ? `${sp.person} · ${sp.name}` : ""} actions={
            <div className="flex flex-wrap items-center gap-1">
              <button onClick={() => setTab("chat")} className={cn("rounded-lg border px-2.5 py-1 text-xs font-semibold", tab === "chat" ? "border-accent bg-accent text-white" : "border-line")}>Conversa</button>
              <button onClick={() => setTab("claude")} className={cn("rounded-lg border px-2.5 py-1 text-xs font-semibold", tab === "claude" ? "border-accent bg-accent text-white" : "border-line")}>Feito pelo Claude{jobs.length ? ` (${jobs.length})` : ""}</button>
              {tab === "chat" && msgs.length > 0 && <Button variant="ghost" size="sm" onClick={() => setChats((c) => ({ ...c, [sel]: [] }))}><Trash2 className="h-3.5 w-3.5" /> Nova conversa</Button>}
            </div>}>
            {tab === "claude" ? (
              <div className="h-[62vh] space-y-3 overflow-y-auto pr-1">
                {!jobs.length ? <p className="rounded-2xl bg-panel-2 p-4 text-sm text-muted">Nada ainda. Quando você pedir pelo Claude (conector Scala AI) algo para {sp?.person ?? "este especialista"}, o pedido e o resultado aparecem aqui.</p> : jobs.map((j) => (
                  <div key={j.id} className="rounded-2xl border border-line p-3 text-sm">
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted"><b className="text-accent">Pedido pelo {j.by}</b> · feito por {sp?.person} ({sp?.name}) · {new Date(j.createdAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</div>
                    <p className="rounded-xl bg-accent/10 px-3 py-2">{j.request}</p>
                    {j.imageId ? <div className="mt-2"><img src={`/api/images/${j.imageId}`} alt="Criativo" className="max-h-80 rounded-xl" /><div className="mt-1 flex flex-wrap items-center gap-3"><a href={`/api/images/${j.imageId}`} download="criativo-scala-ai.png" className="inline-flex items-center gap-1 text-xs text-accent"><Download className="h-3 w-3" /> Baixar imagem</a><button onClick={() => setIgItem({ imageId: j.imageId, image: `/api/images/${j.imageId}`, brief: j.request })} className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-fuchsia-500 to-orange-400 px-2.5 py-1 text-xs font-bold text-white"><Instagram className="h-3.5 w-3.5" /> Postar no Instagram</button></div></div>
                      : <div className="group relative mt-2 whitespace-pre-wrap rounded-xl bg-panel-2 px-3 py-2">{j.reply}<button onClick={() => navigator.clipboard.writeText(j.reply)} className="absolute right-1 top-1 hidden rounded-full border border-line bg-panel p-1 group-hover:block" title="Copiar"><Copy className="h-3 w-3" /></button></div>}
                  </div>
                ))}
              </div>
            ) : (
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
                      {m.image && <div className="mt-2"><img src={m.image} alt="Criativo" className="max-h-80 rounded-xl" /><div className="mt-1 flex flex-wrap items-center gap-3"><a href={m.image} download="criativo-scala-ai.png" className="inline-flex items-center gap-1 text-xs text-accent"><Download className="h-3 w-3" /> Baixar imagem</a>{m.imageId && <button onClick={() => setIgItem({ imageId: m.imageId!, image: m.image!, brief: m.brief || "" })} className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-fuchsia-500 to-orange-400 px-2.5 py-1 text-xs font-bold text-white"><Instagram className="h-3.5 w-3.5" /> Postar no Instagram</button>}</div></div>}
                      {m.role === "assistant" && !m.image && (
                        <button onClick={() => { navigator.clipboard.writeText(m.text); setCopied(i); setTimeout(() => setCopied(-1), 1200); }} className="absolute -right-2 -top-2 hidden rounded-full border border-line bg-panel p-1 group-hover:block" title="Copiar">{copied === i ? <Check className="h-3 w-3 text-ok" /> : <Copy className="h-3 w-3" />}</button>
                      )}
                    </div>
                  </div>
                ))}
                {busy && <div className="text-xs text-muted">{sp?.person} ({sp?.name}) está trabalhando...</div>}
                <div ref={end} />
              </div>
              <div className="mt-3 flex items-end gap-2">
                <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder={`Peça algo para ${sp?.person ?? "o especialista"} (${sp?.name ?? ""})...`} className="flex-1" />
                {sp?.image && <Button variant="ghost" onClick={image} disabled={busy} title="Gerar a imagem do criativo"><ImageIcon className="h-4 w-4" /> Gerar imagem</Button>}
                <Button onClick={() => send()} loading={busy}><Send className="h-4 w-4" /></Button>
              </div>
            </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
