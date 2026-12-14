"use client";
// Reels & Instagram: biblioteca de vídeos prontos e postagem/agendamento no Instagram conectado
import { useRef, useState } from "react";
import { CalendarClock, CheckCircle2, Clapperboard, ExternalLink, Send, Trash2, Upload, XCircle } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { BetaNotice, useMetaBeta } from "@/components/BetaNotice";
import { apiFetch, Badge, Button, Card, Input, Label, Loading, Modal, Textarea, useApi, useToast } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
const CHUNK = 2 * 1024 * 1024;
const readPart = (b: Blob) => new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = bad; r.readAsDataURL(b); });
const ST: Record<string, { l: string; t: "ok" | "warn" | "bad" | "neutral" }> = { pending: { l: "agendado", t: "warn" }, processing: { l: "processando", t: "warn" }, published: { l: "publicado", t: "ok" }, error: { l: "erro", t: "bad" }, canceled: { l: "cancelado", t: "neutral" } };

export default function ReelsPage() {
  const [v, setV] = useState(0);
  const { data, loading } = useApi<any>(`/api/reels?v=${v}`);
  const reload = () => setV((x) => x + 1);
  const { toast, node } = useToast();
  const [post, setPost] = useState<any>(null);
  const [cap, setCap] = useState(""); const [at, setAt] = useState("");
  const [busy, setBusy] = useState(""); const [pct, setPct] = useState(0);
  const [up, setUp] = useState({ title: "", caption: "" });
  const file = useRef<HTMLInputElement>(null);
  const ig = data?.ig;
  const beta = useMetaBeta();

  async function upload(f: File) {
    if (!up.title.trim()) { toast("Dê um nome ao Reel antes de escolher o vídeo.", "bad"); return; }
    setBusy("up"); setPct(0);
    try {
      const r = await apiFetch<any>("/api/reels", { method: "POST", json: { ...up, mime: f.type || "video/mp4", size: f.size } });
      const parts = Math.max(1, Math.ceil(f.size / CHUNK));
      for (let i = 0; i < parts; i++) { await apiFetch(`/api/reels/media/${r.mediaId}`, { method: "PUT", json: { idx: i, data: await readPart(f.slice(i * CHUNK, (i + 1) * CHUNK)) } }); setPct(Math.round(((i + 1) / parts) * 100)); }
      await apiFetch(`/api/reels/media/${r.mediaId}`, { method: "POST", json: { chunks: parts } });
      toast("Reel salvo na biblioteca."); setUp({ title: "", caption: "" }); reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); if (file.current) file.current.value = ""; }
  }
  async function send() {
    setBusy("post");
    try {
      const r = await apiFetch<any>("/api/reels/post", { method: "POST", json: { reelId: post.id, caption: cap, at: at ? new Date(at).toISOString() : undefined } });
      toast(r.status === "published" ? "Publicado no Instagram!" : r.status === "error" ? r.error : at ? "Postagem agendada." : "Enviado: o Instagram está processando o vídeo, sai em alguns minutos.", r.status === "error" ? "bad" : "ok");
      setPost(null); reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }

  return (
    <div className="space-y-4">
      {node}
      <PageHeader title="Reels & Instagram" subtitle="Guarde seus vídeos e poste ou agende no Instagram conectado. Também dá para pedir pelo Claude: “posta o Reel X agora”." />
      <BetaNotice beta={beta} what="Postar e agendar no Instagram pelo painel" />
      {loading && !data ? <Loading /> : (<>
        <Card>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {ig?.canPublish ? <><CheckCircle2 className="h-5 w-5 text-ok" /><b>Instagram @{ig.username || "conectado"} pronto para publicar</b><span className="text-muted">({ig.used ?? 0}/{ig.limit ?? 50} postagens nas últimas 24 h)</span></>
              : <><XCircle className="h-5 w-5 text-bad" /><span><b>{ig?.connected ? "Falta a permissão de publicar" : "Instagram não conectado"}</b><span className="block text-xs text-muted">{ig?.connected ? "Reconecte uma vez e aceite a permissão de publicar conteúdo." : "Conecte a conta profissional do Instagram."}</span></span>
                <a href={ig?.mode === "facebook" ? "/api/meta-pages/start" : "/api/oauth/instagram/start"} className="ml-auto"><Button size="sm">{ig?.connected ? "Reconectar Instagram" : "Conectar Instagram"}</Button></a></>}
          </div>
        </Card>

        <Card title="Biblioteca de Reels" icon={<Clapperboard className="h-4 w-4" />}>
          <div className="mb-4 grid gap-2 rounded-xl border border-dashed border-line p-3 md:grid-cols-[1fr_1.4fr_auto]">
            <Input placeholder="Nome do Reel (ex.: Criação de Copy)" value={up.title} onChange={(e) => setUp({ ...up, title: e.target.value })} />
            <Input placeholder="Legenda sugerida (opcional)" value={up.caption} onChange={(e) => setUp({ ...up, caption: e.target.value })} />
            <Button onClick={() => file.current?.click()} loading={busy === "up"}><Upload className="h-4 w-4" /> {busy === "up" ? `${pct}%` : "Enviar vídeo"}</Button>
            <input ref={file} type="file" accept="video/mp4,video/quicktime" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          </div>
          {!data?.reels?.length ? <p className="text-sm text-muted">Nenhum Reel ainda. Envie um vídeo vertical (MP4, até 15 min).</p> : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">
              {data.reels.map((r: any) => (
                <div key={r.id} className="overflow-hidden rounded-2xl border border-line bg-panel">
                  {r.videoUrl ? <video src={`${r.videoUrl}#t=1.2`} controls playsInline preload="metadata" className="aspect-[9/16] w-full bg-black object-cover" /> : <div className="flex aspect-[9/16] items-center justify-center bg-panel-2 text-xs text-muted">enviando…</div>}
                  <div className="space-y-2 p-2.5">
                    <b className="block truncate text-sm">{r.title}</b>
                    <div className="flex gap-1">
                      <Button size="sm" className="flex-1" disabled={!r.videoUrl || beta.meta} title={beta.meta ? beta.label : undefined} onClick={() => { setPost(r); setCap(r.caption || ""); setAt(""); }}><Send className="h-3.5 w-3.5" /> {beta.meta ? "Beta" : "Postar"}</Button>
                      <Button size="sm" variant="ghost" title="Excluir" onClick={async () => { if (!confirm(`Excluir o Reel "${r.title}" da biblioteca?`)) return; await apiFetch(`/api/reels/${r.id}`, { method: "DELETE" }).catch((e) => toast(e.message, "bad")); reload(); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Postagens" icon={<CalendarClock className="h-4 w-4" />}>
          {!data?.posts?.length ? <p className="text-sm text-muted">Nenhuma postagem ainda.</p> : (
            <div className="space-y-2">
              {data.posts.map((p: any) => (
                <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-2.5 text-sm">
                  <Badge tone={ST[p.status]?.t ?? "neutral"}>{ST[p.status]?.l ?? p.status}</Badge>
                  <b className="min-w-0 flex-1 truncate">{p.title || "Reel"}</b>
                  <span className="text-xs text-muted">{p.status === "published" && p.publishedAt ? `publicado ${new Date(p.publishedAt).toLocaleString("pt-BR")}` : `para ${new Date(p.scheduledAt).toLocaleString("pt-BR")}`} · por {p.by}</span>
                  {p.permalink && <a href={p.permalink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-accent">ver no Instagram <ExternalLink className="h-3 w-3" /></a>}
                  {p.status === "pending" && <Button size="sm" variant="ghost" onClick={async () => { await apiFetch(`/api/reels/post/${p.id}`, { method: "DELETE" }).catch((e) => toast(e.message, "bad")); reload(); }}>Cancelar</Button>}
                  {p.error && <p className="w-full text-xs text-bad">{p.error}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>
      </>)}

      <Modal open={!!post} onClose={() => setPost(null)} title={`Postar no Instagram · ${post?.title ?? ""}`}>
        <div className="space-y-3">
          <div><Label>Legenda</Label><Textarea rows={6} value={cap} onChange={(e) => setCap(e.target.value)} placeholder="Legenda com chamada para ação e hashtags" /></div>
          <div><Label hint="vazio = postar agora">Agendar para</Label><Input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></div>
          <Button onClick={send} loading={busy === "post"} disabled={!ig?.canPublish}><Send className="h-4 w-4" /> {at ? "Agendar" : "Postar agora"}</Button>
          {!ig?.canPublish && <p className="text-xs text-bad">Conecte/reconecte o Instagram com a permissão de publicar.</p>}
        </div>
      </Modal>
    </div>
  );
}
