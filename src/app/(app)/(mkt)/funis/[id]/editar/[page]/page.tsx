"use client";
// Editor da página do funil: clique em qualquer texto, foto, botão ou vídeo para trocar; ou peça para a IA.
import { use, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ExternalLink, Image as ImageIcon, Loader2, Palette as PaletteIcon, Sparkles } from "lucide-react";
import { FunnelPageView } from "@/components/FunnelPageView";
import { apiFetch, Button, ErrorBox, Loading, useApi, useToast } from "@/components/ui";
import { cn } from "@/lib/format";
import { newBlock, type Block, type FunnelPage, type FunnelSettings, type Palette } from "@/lib/funnel-blocks";

/* eslint-disable @typescript-eslint/no-explicit-any */
const PRESETS: Palette[] = [
  { primary: "#22c55e", accent: "#a3e635", dark: true }, { primary: "#6366f1", accent: "#22d3ee", dark: true }, { primary: "#f59e0b", accent: "#fde047", dark: true },
  { primary: "#ec4899", accent: "#f9a8d4", dark: true }, { primary: "#ef4444", accent: "#f97316", dark: true }, { primary: "#0ea5e9", accent: "#22c55e", dark: false }, { primary: "#7c3aed", accent: "#ec4899", dark: false },
];

// Foto: reduz para até 1600 px (JPEG) antes de enviar; vídeo vai como está (até 20 MB)
async function fileToData(file: File) {
  if (file.type.startsWith("video/")) {
    if (file.size > 20 * 1024 * 1024) throw new Error("Vídeo grande demais (máximo 20 MB). Para vídeos maiores, use um link do YouTube.");
    return new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); });
  }
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c.toDataURL("image/jpeg", 0.88);
}

export default function EditFunnelPage({ params }: { params: Promise<{ id: string; page: string }> }) {
  const { id, page: pageId } = use(params);
  const q = useApi<any>(`/api/funnels/${id}`);
  const { toast, node } = useToast();
  const [pages, setPages] = useState<FunnelPage[] | null>(null);
  const [pal, setPal] = useState<Palette | null>(null);
  const [save, setSave] = useState<"" | "saving" | "saved">("");
  const [ask, setAsk] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [showPal, setShowPal] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { if (q.data && !pages) { setPages(q.data.funnel.pages); setPal((q.data.funnel.settings as FunnelSettings).palette); } }, [q.data, pages]);
  if (q.loading && !q.data) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  if (!pages || !pal) return <Loading />;
  const f = q.data.funnel;
  const page = pages.find((p) => p.id === pageId) ?? pages[0];
  const links = { checkout: "#", next: "#", whatsapp: "#" };

  function persist(next: FunnelPage[], palette?: Palette) {
    setSave("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try { await apiFetch(`/api/funnels/${id}`, { method: "PATCH", json: { pages: next, ...(palette ? { settings: { palette } } : {}) } }); setSave("saved"); }
      catch (e) { setSave(""); toast((e as Error).message, "bad"); }
    }, 900);
  }
  const change = (blocks: Block[]) => { const next = pages.map((p) => (p.id === page.id ? { ...p, blocks } : p)); setPages(next); persist(next); };
  const changePal = (p: Palette) => { setPal(p); persist(pages, p); };
  async function upload(file: File) {
    const data = await fileToData(file);
    const r = await apiFetch<{ url: string }>(`/api/funnels/${id}/upload`, { method: "POST", json: { data } });
    return r.url;
  }
  async function askAI() {
    if (!ask.trim()) return;
    setAiBusy(true);
    try {
      const r = await apiFetch<{ blocks: Block[]; palette: Palette }>(`/api/funnels/${id}/ai`, { method: "POST", json: { pageId: page.id, instruction: ask } });
      setPages((pages ?? []).map((p) => (p.id === page.id ? { ...p, blocks: r.blocks } : p))); setPal(r.palette); setAsk(""); setSave("saved"); toast("A IA alterou a página ✅");
    } catch (e) { toast((e as Error).message, "bad"); } finally { setAiBusy(false); }
  }

  return (
    <div className="-m-4 sm:-m-6">
      {node}
      <div className="sticky top-0 z-[60] border-b border-line bg-panel/95 px-3 py-2 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <a href={`/funis/${id}`}><Button size="sm" variant="ghost"><ArrowLeft className="h-4 w-4" /> Fluxo</Button></a>
          <div className="flex flex-wrap gap-1">
            {pages.map((p) => <a key={p.id} href={`/funis/${id}/editar/${p.id}`} className={cn("rounded-lg border px-2.5 py-1 text-xs", p.id === page.id ? "border-accent/60 bg-accent/10 text-accent" : "border-line text-muted hover:text-ink")}>{p.name}</a>)}
          </div>
          <span className="ml-auto flex items-center gap-1 text-xs text-muted">{save === "saving" ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Salvando...</> : save === "saved" ? <><Check className="h-3.5 w-3.5 text-ok" /> Salvo</> : "Clique em qualquer texto, foto, botão ou vídeo para editar"}</span>
          <div className="relative">
            <Button size="sm" variant="ghost" onClick={() => setShowPal(!showPal)}><PaletteIcon className="h-4 w-4" /> Cores</Button>
            {showPal && (
              <div className="absolute right-0 top-full z-50 mt-1 w-64 rounded-xl border border-line bg-panel p-3 shadow-2xl">
                <div className="grid grid-cols-7 gap-1.5">{PRESETS.map((p, i) => <button key={i} onClick={() => changePal(p)} title={p.dark ? "Fundo escuro" : "Fundo claro"} className="h-7 w-7 rounded-full border-2 border-white/20" style={{ background: `linear-gradient(135deg, ${p.primary}, ${p.accent})`, outline: p.dark ? "2px solid #000" : "2px solid #fff" }} />)}</div>
                <div className="mt-3 flex items-center gap-2 text-xs"><input type="color" value={pal.primary} onChange={(e) => changePal({ ...pal, primary: e.target.value })} /> Principal <input type="color" value={pal.accent} onChange={(e) => changePal({ ...pal, accent: e.target.value })} /> Destaque</div>
                <label className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={pal.dark} onChange={(e) => changePal({ ...pal, dark: e.target.checked })} /> Fundo escuro</label>
              </div>
            )}
          </div>
          <Button size="sm" variant="ghost" onClick={async () => { try { const r = await apiFetch<{ pages: FunnelPage[] }>(`/api/funnels/${id}/photos`, { method: "POST" }); setPages(r.pages); toast("Fotos colocadas ✅ Clique em qualquer foto para trocar pela sua."); } catch (e) { toast((e as Error).message, "bad"); } }}><ImageIcon className="h-4 w-4" /> Fotos automáticas</Button>
          <a href={`/f/${f.slug}/${page.id}?preview=1`} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><ExternalLink className="h-4 w-4" /> Ver página</Button></a>
        </div>
        <div className="mt-2 flex gap-2">
          <input value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => e.key === "Enter" && askAI()} disabled={aiBusy}
            placeholder='Peça para a IA: "deixe o título mais forte", "troque as cores para preto e dourado", "adicione uma seção de bônus"...'
            className="min-w-0 flex-1 rounded-xl border border-line bg-panel-2 px-3 py-2 text-sm outline-none focus:border-accent/60" />
          <Button size="sm" onClick={askAI} loading={aiBusy}><Sparkles className="h-4 w-4" /> {aiBusy ? "A IA está mudando..." : "Pedir à IA"}</Button>
        </div>
      </div>
      <FunnelPageView page={page} palette={pal} links={links} edit onChange={change} onUpload={upload} newBlock={newBlock} slug={f.slug} orgName="" />
    </div>
  );
}
