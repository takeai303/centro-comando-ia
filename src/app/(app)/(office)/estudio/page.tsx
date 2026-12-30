"use client";
import { useEffect, useRef, useState } from "react";
import { Clapperboard, Scissors, Loader2, Trash2, Send, Download, AlertTriangle, Upload } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Button, Card, Input, Label, Switch, Textarea, useToast } from "@/components/ui";
import { cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Job = { id: string; kind: "motion" | "editor"; title: string; status: "rodando" | "pronto" | "erro"; doing?: string; url?: string; error?: string; info?: string; at: string };
const CHUNK = 2 * 1024 * 1024;
const readPart = (b: Blob) => new Promise<string>((ok, err) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = err; r.readAsDataURL(b); });

export default function Page() {
  const { toast, node } = useToast();
  const [tab, setTab] = useState<"motion" | "editor">("motion");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [f, setF] = useState({ produto: "", descricao: "", publico: "", estilo: "" });
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [pct, setPct] = useState(0);
  const [cortar, setCortar] = useState(true);
  const [marca, setMarca] = useState(true);
  const [cerebro, setCerebro] = useState("auto");
  const [pedido, setPedido] = useState("");
  const inp = useRef<HTMLInputElement>(null);

  const load = () => apiFetch<{ jobs: Job[] }>("/api/estudio").then((r) => setJobs(r.jobs)).catch(() => {});
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!jobs.some((j) => j.status === "rodando")) return;
    const t = setInterval(load, 5000); return () => clearInterval(t);
  }, [jobs]);

  async function criar() {
    setBusy(true);
    try { await apiFetch("/api/estudio", { method: "POST", json: { acao: "criar", ...f, cerebro } }); toast("O time começou a montar o seu vídeo. Leva de 2 a 4 minutos."); load(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  async function editar() {
    if (!file) return;
    setBusy(true); setPct(0);
    try {
      const m = await apiFetch<any>("/api/estudio", { method: "POST", json: { acao: "enviar", name: file.name, mime: file.type || "video/mp4", size: file.size } });
      const parts = Math.max(1, Math.ceil(file.size / CHUNK));
      for (let i = 0; i < parts; i++) {
        await apiFetch(`/api/estudio/${m.id}`, { method: "PUT", json: { idx: i, data: await readPart(file.slice(i * CHUNK, (i + 1) * CHUNK)) } });
        setPct(Math.round(((i + 1) / parts) * 100));
      }
      await apiFetch(`/api/estudio/${m.id}`, { method: "POST", json: { chunks: parts } });
      await apiFetch("/api/estudio", { method: "POST", json: { acao: "editar", mediaId: m.id, cortar, marca, cerebro, pedido } });
      toast("Vídeo enviado! Estamos editando. Leva de 1 a 4 minutos."); setFile(null); load();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); setPct(0); }
  }
  async function act(acao: string, id: string) {
    try { await apiFetch("/api/estudio", { method: "POST", json: { acao, id } }); toast(acao === "whatsapp" ? "Enviado no seu WhatsApp." : "Excluído."); load(); }
    catch (e) { toast((e as Error).message, "bad"); }
  }

  return (
    <div className="space-y-4">
      {node}
      <PageHeader title="Estúdio de Vídeo" subtitle="Anúncios em vídeo prontos para Reels e Stories, sem precisar de nenhum programa: o time cria um vídeo animado do zero ou edita o vídeo que você gravou (corta as pausas, coloca legenda e a sua marca)." />
      <div className="flex gap-2">
        {([["motion", "Criar vídeo animado", Clapperboard], ["editor", "Edu · Editar o meu vídeo com IA", Scissors]] as const).map(([k, label, Icon]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold", tab === k ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:bg-panel-2")}><Icon className="h-4 w-4" />{label}</button>
        ))}
      </div>

      {tab === "motion" ? (
        <Card title="Vídeo animado do zero" icon={<Clapperboard className="h-4 w-4" />}>
          <p className="mb-3 text-sm text-muted">Bia e Lucas escrevem o roteiro, criam as fotos, gravam a narração e montam as cenas animadas com legenda. Sai um vídeo vertical de 20 a 35 segundos.</p>
          <div className="grid gap-3 md:grid-cols-2">
            <div><Label>Nome do produto</Label><Input value={f.produto} onChange={(e) => setF({ ...f, produto: e.target.value })} placeholder="Ex.: Script de Vendas SPIN" /></div>
            <div><Label>Para quem é</Label><Input value={f.publico} onChange={(e) => setF({ ...f, publico: e.target.value })} placeholder="Ex.: vendedores que perdem venda no preço" /></div>
            <div className="md:col-span-2"><Label>O que ele entrega</Label><Textarea rows={3} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} placeholder="Conte o produto, a promessa e o que a pessoa recebe" /></div>
            <div className="md:col-span-2"><Label>Quem escreve o roteiro</Label><div className="flex flex-wrap gap-2">{([["auto", "Automático"], ["claude", "Claude"], ["gpt", "ChatGPT"], ["gemini", "Gemini"]] as const).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setCerebro(k)} className={cn("rounded-lg border px-3 py-1.5 text-xs font-semibold", cerebro === k ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:bg-panel-2")}>{l}</button>
            ))}</div></div>
            <div className="md:col-span-2"><Label>Estilo (opcional)</Label><Input value={f.estilo} onChange={(e) => setF({ ...f, estilo: e.target.value })} placeholder="Ex.: direto, com humor, igual ao anúncio do concorrente X" /></div>
          </div>
          <Button className="mt-3" loading={busy} onClick={criar}>Criar o vídeo</Button>
        </Card>
      ) : (
        <Card title="Edu · Editor de Vídeo com IA" icon={<Scissors className="h-4 w-4" />}>
          <p className="mb-3 text-sm text-muted">Grave com o celular e envie aqui (até 3 minutos). O Edu ouve a sua fala e edita no estilo dos Reels que mais prendem: corta as pausas, legenda palavra por palavra com a palavra da vez colorida, zoom nas frases fortes, cartões com os números e frases que você fala, o vídeo encolhendo numa moldura nas explicações e o efeito de som de cada cartão.</p>
          <div className="mb-3 grid gap-3 md:grid-cols-2">
            <div><Label>Cérebro do Edu</Label>
              <div className="flex flex-wrap gap-2">{([["auto", "Automático"], ["claude", "Claude"], ["gpt", "ChatGPT"], ["gemini", "Gemini"]] as const).map(([k, l]) => (
                <button key={k} type="button" onClick={() => setCerebro(k)} className={cn("rounded-lg border px-3 py-1.5 text-xs font-semibold", cerebro === k ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:bg-panel-2")}>{l}</button>
              ))}</div>
              <p className="mt-1 text-xs text-muted">Quem decide a edição. Automático usa o Claude se a chave estiver cadastrada; senão o ChatGPT; senão o Gemini.</p>
            </div>
            <div><Label>Pedido para o Edu (opcional)</Label><Input value={pedido} onChange={(e) => setPedido(e.target.value)} placeholder="Ex.: mais dinâmico, destaque o preço, poucos cartões" /></div>
          </div>
          <input ref={inp} type="file" accept="video/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <button onClick={() => inp.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line p-6 text-sm text-muted hover:bg-panel-2">
            <Upload className="h-6 w-6" />{file ? <b className="text-ink">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</b> : "Toque para escolher o vídeo"}
          </button>
          <div className="mt-3 flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2"><Switch checked={cortar} onChange={setCortar} /> Cortar pausas e silêncios</label>
            <label className="flex items-center gap-2"><Switch checked={marca} onChange={setMarca} /> Colocar o nome da minha marca</label>
          </div>
          <Button className="mt-3" loading={busy} disabled={!file} onClick={editar}>{busy && pct > 0 && pct < 100 ? `Enviando ${pct}%` : "Editar o vídeo"}</Button>
        </Card>
      )}

      <Card title="Meus vídeos" icon={<Clapperboard className="h-4 w-4" />}>
        {!jobs.length && <p className="text-sm text-muted">Os vídeos que o time montar aparecem aqui.</p>}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {jobs.map((j) => (
            <div key={j.id} className="rounded-2xl border border-line p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="min-w-0"><div className="truncate font-semibold">{j.title}</div><div className="text-xs text-muted">{j.kind === "motion" ? "Vídeo animado" : "Vídeo editado"} · {new Date(j.at).toLocaleString("pt-BR")}</div></div>
                <button onClick={() => confirm("Excluir este vídeo?") && act("excluir", j.id)} className="text-muted hover:text-red-500"><Trash2 className="h-4 w-4" /></button>
              </div>
              {j.status === "rodando" && <div className="flex h-60 flex-col items-center justify-center gap-2 rounded-xl bg-panel-2 text-center text-sm text-muted"><Loader2 className="h-6 w-6 animate-spin" />{j.doing || "Montando..."}</div>}
              {j.status === "erro" && <div className="flex items-start gap-2 rounded-xl bg-red-500/10 p-3 text-sm text-red-500"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{j.error}</div>}
              {j.status === "pronto" && j.url && (
                <>
                  <video src={j.url} controls playsInline preload="metadata" className="mx-auto h-[420px] w-auto max-w-full rounded-xl bg-black" />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <a href={j.url} download={`${j.title}.mp4`} className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold hover:bg-panel-2"><Download className="h-3.5 w-3.5" />Baixar</a>
                    <button onClick={() => act("whatsapp", j.id)} className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold hover:bg-panel-2"><Send className="h-3.5 w-3.5" />Mandar no meu WhatsApp</button>
                  </div>
                  {j.info && <details className="mt-2 text-xs text-muted"><summary className="cursor-pointer">Roteiro / legenda</summary><p className="mt-1 whitespace-pre-line">{j.info}</p></details>}
                </>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
