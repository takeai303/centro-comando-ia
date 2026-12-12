"use client";
// Página do funil: a mesma tela é a página pública e o editor (no editor, clique em qualquer texto, foto, botão ou vídeo).
import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, ChevronDown, Copy, ImagePlus, Link2, Lock, Plus, ShieldCheck, Trash2, Video, X } from "lucide-react";
import type { Block, BlockType, Cta, FunnelPage, Palette, QuizQuestion } from "@/lib/funnel-blocks";

/* eslint-disable @next/next/no-img-element, @typescript-eslint/no-explicit-any */
export type Links = { checkout: string; next: string; whatsapp: string };
type Props = {
  page: FunnelPage; palette: Palette; links: Links; edit?: boolean;
  onChange?: (blocks: Block[]) => void; onUpload?: (file: File) => Promise<string>; newBlock?: (t: BlockType) => Block;
  slug?: string; orgName?: string;
};

const BLOCK_LABEL: Record<BlockType, string> = { hero: "Topo com título e botão", video: "Vídeo", cards: "Cartões (dores, benefícios)", list: "Lista com checks", text: "Texto", image: "Imagem", offer: "Oferta com preço", testimonials: "Depoimentos", guarantee: "Garantia", faq: "Perguntas frequentes", capture: "Formulário de captura", quiz: "Quiz (perguntas SPIN)", cta: "Chamada final com botão", thanks: "Obrigado" };

// Texto editável no clique
function T({ v, set, edit, as: Tag = "span", className = "", ph = "Clique para escrever" }: { v?: string; set: (s: string) => void; edit?: boolean; as?: any; className?: string; ph?: string }) {
  if (!edit) return v ? <Tag className={`${className} whitespace-pre-line`}>{v}</Tag> : null;
  return (
    <Tag contentEditable suppressContentEditableWarning spellCheck={false} data-ph={ph}
      onBlur={(e: React.FocusEvent<HTMLElement>) => { const t = e.currentTarget.innerText.trim(); if (t !== (v ?? "")) set(t); }}
      className={`${className} whitespace-pre-line rounded-md outline-none ring-sky-400/70 transition hover:ring-2 focus:ring-2 empty:before:text-current/40 empty:before:content-[attr(data-ph)]`}>{v}</Tag>
  );
}

function resolve(href: string, links: Links) {
  if (href === "#checkout") return links.checkout;
  if (href === "#next") return links.next;
  if (href === "#whatsapp") return links.whatsapp;
  return href || "#";
}

// Botão (no editor: clique para trocar texto e destino)
function Btn({ cta, set, edit, links, pal, big, ghost }: { cta?: Cta; set: (c: Cta | undefined) => void; edit?: boolean; links: Links; pal: Palette; big?: boolean; ghost?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!cta) return edit ? <button onClick={() => set({ text: "Quero agora", href: "#checkout" })} className="mt-4 rounded-full border border-dashed border-current/40 px-4 py-2 text-xs opacity-70 hover:opacity-100"><Plus className="mr-1 inline h-3 w-3" />Adicionar botão</button> : null;
  const style = ghost ? { color: "inherit" } : { background: `linear-gradient(135deg, ${pal.primary}, ${pal.accent})`, color: "#06120b", boxShadow: `0 12px 40px ${pal.primary}55` };
  const cls = ghost ? "inline-block underline underline-offset-4 opacity-70 hover:opacity-100 text-sm" : `inline-block rounded-full font-extrabold tracking-wide transition hover:scale-[1.03] ${big ? "px-9 py-5 text-lg" : "px-7 py-4 text-base"}`;
  if (!edit) return <a href={resolve(cta.href, links)} className={cls} style={style}>{cta.text}</a>;
  const dest = ["#checkout", "#next", "#whatsapp"].includes(cta.href) ? cta.href : "custom";
  return (
    <span className="relative inline-block">
      <button type="button" onClick={() => setOpen(!open)} className={`${cls} ring-sky-400/70 hover:ring-2`} style={style}>{cta.text} <Link2 className="ml-1 inline h-4 w-4 opacity-60" /></button>
      {open && (
        <span className="absolute left-1/2 top-full z-50 mt-2 block w-72 -translate-x-1/2 rounded-xl border border-black/10 bg-white p-3 text-left text-sm text-slate-800 shadow-2xl">
          <label className="block text-[11px] font-bold uppercase text-slate-500">Texto do botão</label>
          <input defaultValue={cta.text} onBlur={(e) => set({ ...cta, text: e.target.value })} className="mt-1 w-full rounded-lg border px-2 py-1.5" />
          <label className="mt-2 block text-[11px] font-bold uppercase text-slate-500">Para onde leva</label>
          <select value={dest} onChange={(e) => set({ ...cta, href: e.target.value === "custom" ? "https://" : e.target.value })} className="mt-1 w-full rounded-lg border px-2 py-1.5">
            <option value="#checkout">Checkout (pagamento)</option><option value="#next">Próxima página do funil</option><option value="#whatsapp">WhatsApp</option><option value="custom">Outro link</option>
          </select>
          {dest === "custom" && <input defaultValue={cta.href} onBlur={(e) => set({ ...cta, href: e.target.value })} placeholder="https://..." className="mt-2 w-full rounded-lg border px-2 py-1.5" />}
          <span className="mt-2 flex justify-between"><button type="button" onClick={() => { set(undefined); setOpen(false); }} className="text-xs text-red-600">Remover botão</button><button type="button" onClick={() => setOpen(false)} className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-bold text-white">Pronto</button></span>
        </span>
      )}
    </span>
  );
}

function embedOf(url: string) {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
  if (yt) return { kind: "iframe", src: `https://www.youtube.com/embed/${yt[1]}?rel=0` };
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return { kind: "iframe", src: `https://player.vimeo.com/video/${vm[1]}` };
  return { kind: "video", src: url };
}

function Media({ url, edit, onPick, kind }: { url?: string; edit?: boolean; onPick: (v: string | File) => void; kind: "image" | "video" }) {
  const ref = useRef<HTMLInputElement>(null);
  const pick = () => ref.current?.click();
  const input = <input ref={ref} type="file" accept={kind === "image" ? "image/*" : "video/mp4,video/webm"} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} />;
  if (kind === "video") {
    const e = url ? embedOf(url) : null;
    return (
      <div className="relative">
        {e ? (e.kind === "iframe" ? <div className="aspect-video w-full overflow-hidden rounded-2xl shadow-2xl"><iframe src={e.src} className="h-full w-full" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen /></div>
          : <video src={e.src} controls playsInline className="aspect-video w-full rounded-2xl bg-black shadow-2xl" />)
          : edit ? <div className="flex aspect-video w-full items-center justify-center rounded-2xl border-2 border-dashed border-current/30 text-sm opacity-70"><Video className="mr-2 h-5 w-5" /> Coloque o vídeo</div> : null}
        {edit && (
          <div className="mt-2 flex flex-wrap justify-center gap-2 text-xs">
            <button type="button" onClick={() => { const u = prompt("Link do vídeo (YouTube, Vimeo ou .mp4):", url ?? ""); if (u !== null) onPick(u.trim()); }} className="rounded-full bg-black/60 px-3 py-1.5 text-white">Colar link do vídeo</button>
            <button type="button" onClick={pick} className="rounded-full bg-black/60 px-3 py-1.5 text-white">Enviar vídeo (até 20 MB)</button>{input}
          </div>
        )}
      </div>
    );
  }
  if (!url && !edit) return null;
  return (
    <div className="relative">
      {url ? <img src={url} alt="" className="w-full rounded-2xl object-cover shadow-2xl" /> : <div className="flex aspect-[16/10] w-full items-center justify-center rounded-2xl border-2 border-dashed border-current/30 text-sm opacity-70"><ImagePlus className="mr-2 h-5 w-5" /> Clique para colocar uma foto</div>}
      {edit && <button type="button" onClick={pick} className="absolute inset-0 rounded-2xl ring-sky-400/70 hover:bg-black/20 hover:ring-2"><span className="sr-only">Trocar foto</span></button>}
      {edit && url && <button type="button" onClick={() => onPick("")} className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5 text-white"><X className="h-3.5 w-3.5" /></button>}
      {input}
    </div>
  );
}

export function FunnelPageView({ page, palette: pal, links, edit, onChange, onUpload, newBlock, slug, orgName }: Props) {
  const blocks = page.blocks;
  const set = (i: number, patch: Partial<Block>) => onChange?.(blocks.map((b, j) => (j === i ? ({ ...b, ...patch } as Block) : b)));
  const move = (i: number, d: number) => { const n = [...blocks]; const [b] = n.splice(i, 1); n.splice(Math.max(0, Math.min(n.length, i + d)), 0, b); onChange?.(n); };
  const add = (i: number, t: BlockType) => { if (!newBlock) return; const n = [...blocks]; n.splice(i, 0, newBlock(t)); onChange?.(n); };
  const upload = async (i: number, key: string, v: string | File) => {
    if (typeof v === "string") return set(i, { [key]: v } as Partial<Block>);
    if (!onUpload) return;
    try { set(i, { [key]: await onUpload(v) } as Partial<Block>); } catch (e) { alert((e as Error).message); }
  };
  const bg = pal.dark ? "#06080d" : "#f6f8fb";
  const fg = pal.dark ? "#eef2f7" : "#0b1220";
  const card = pal.dark ? "bg-white/[0.04] border-white/10" : "bg-white border-black/[0.07] shadow-sm";
  const muted = pal.dark ? "text-white/70" : "text-slate-600";

  return (
    <div style={{ background: bg, color: fg, ["--p" as any]: pal.primary, ["--a" as any]: pal.accent }} className="relative min-h-screen overflow-x-clip font-sans antialiased">
      <div className={`pointer-events-none ${edit ? "absolute" : "fixed"} inset-0 opacity-60`} style={{ background: `radial-gradient(900px 500px at 15% -10%, ${pal.primary}33, transparent 60%), radial-gradient(800px 500px at 100% 10%, ${pal.accent}22, transparent 60%)` }} />
      <div className="relative">
        {blocks.map((b, i) => (
          <section key={i} className="group relative">
            {edit && (
              <div className="absolute right-3 top-3 z-40 flex gap-1 rounded-full bg-black/80 p-1 text-white opacity-0 shadow-lg transition group-hover:opacity-100">
                <span className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white/60">{BLOCK_LABEL[b.type]}</span>
                <button type="button" title="Subir" onClick={() => move(i, -1)} className="rounded-full p-1.5 hover:bg-white/20"><ArrowUp className="h-3.5 w-3.5" /></button>
                <button type="button" title="Descer" onClick={() => move(i, 1)} className="rounded-full p-1.5 hover:bg-white/20"><ArrowDown className="h-3.5 w-3.5" /></button>
                <button type="button" title="Duplicar" onClick={() => { const n = [...blocks]; n.splice(i + 1, 0, JSON.parse(JSON.stringify(b))); onChange?.(n); }} className="rounded-full p-1.5 hover:bg-white/20"><Copy className="h-3.5 w-3.5" /></button>
                <button type="button" title="Apagar" onClick={() => onChange?.(blocks.filter((_, j) => j !== i))} className="rounded-full p-1.5 hover:bg-red-500"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            )}
            <BlockView b={b} i={i} set={set} upload={upload} edit={edit} links={links} pal={pal} card={card} muted={muted} slug={slug} page={page} />
            {edit && <AddBar onAdd={(t) => add(i + 1, t)} />}
          </section>
        ))}
        {edit && !blocks.length && <AddBar onAdd={(t) => add(0, t)} />}
        <footer className={`px-6 py-10 text-center text-xs ${muted}`}><Lock className="mr-1 inline h-3 w-3" /> Compra 100% segura · {orgName || ""}</footer>
      </div>
    </div>
  );
}

function AddBar({ onAdd }: { onAdd: (t: BlockType) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative z-30 flex justify-center py-1">
      <button type="button" onClick={() => setOpen(!open)} className="rounded-full border border-dashed border-sky-400/60 bg-sky-500/10 px-3 py-1 text-[11px] font-semibold text-sky-300 opacity-0 transition hover:opacity-100 focus:opacity-100 group-hover:opacity-100"><Plus className="mr-1 inline h-3 w-3" />Adicionar bloco</button>
      {open && (
        <div className="absolute top-full z-50 mt-1 grid w-[min(92vw,520px)] grid-cols-2 gap-1 rounded-xl border border-black/10 bg-white p-2 text-sm text-slate-800 shadow-2xl">
          {(Object.keys(BLOCK_LABEL) as BlockType[]).map((t) => <button type="button" key={t} onClick={() => { onAdd(t); setOpen(false); }} className="rounded-lg px-2 py-1.5 text-left hover:bg-slate-100">{BLOCK_LABEL[t]}</button>)}
        </div>
      )}
    </div>
  );
}

function BlockView({ b, i, set, upload, edit, links, pal, card, muted, slug, page }: { b: Block; i: number; set: (i: number, p: Partial<Block>) => void; upload: (i: number, k: string, v: string | File) => void; edit?: boolean; links: Links; pal: Palette; card: string; muted: string; slug?: string; page: FunnelPage }) {
  const s = (p: Partial<Block>) => set(i, p);
  const W = "mx-auto w-full max-w-5xl px-5 sm:px-8";
  const H2 = "text-3xl font-black leading-tight tracking-tight sm:text-4xl";
  const editItems = <K,>(items: K[], set2: (n: K[]) => void, blank: K) => edit && <button type="button" onClick={() => set2([...items, blank])} className="mt-3 rounded-full border border-dashed border-current/30 px-3 py-1 text-xs opacity-70 hover:opacity-100"><Plus className="mr-1 inline h-3 w-3" />Adicionar item</button>;
  const rm = <K,>(items: K[], j: number, set2: (n: K[]) => void) => edit && <button type="button" onClick={() => set2(items.filter((_, k) => k !== j))} className="absolute right-2 top-2 rounded-full p-1 opacity-0 hover:bg-red-500/20 group-hover/item:opacity-100"><X className="h-3 w-3" /></button>;

  switch (b.type) {
    case "hero":
      return (
        <div className={`${W} grid items-center gap-10 py-16 sm:py-24 ${b.image || (edit && b.image !== undefined) ? "lg:grid-cols-[1.1fr_1fr]" : ""}`}>
          <div className={b.image ? "" : "mx-auto max-w-3xl text-center"}>
            <T v={b.eyebrow} set={(v) => s({ eyebrow: v })} edit={edit} as="div" ph="Frase curta acima do título" className="mb-4 inline-block rounded-full border px-4 py-1.5 text-xs font-bold uppercase tracking-[0.2em]" />
            <T v={b.title} set={(v) => s({ title: v })} edit={edit} as="h1" className="text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl" />
            <T v={b.subtitle} set={(v) => s({ subtitle: v })} edit={edit} as="p" ph="Subtítulo" className={`mt-5 text-lg sm:text-xl ${muted}`} />
            <div className="mt-8"><Btn cta={b.cta} set={(c) => s({ cta: c })} edit={edit} links={links} pal={pal} big /></div>
            <T v={b.note} set={(v) => s({ note: v })} edit={edit} as="p" ph="Frase abaixo do botão (opcional)" className={`mt-3 text-xs ${muted}`} />
          </div>
          {(b.image || edit) && <Media kind="image" url={b.image} edit={edit} onPick={(v) => upload(i, "image", v)} />}
        </div>
      );
    case "video":
      return (
        <div className={`${W} max-w-4xl py-10 text-center`}>
          <T v={b.title} set={(v) => s({ title: v })} edit={edit} as="h2" ph="Título do vídeo (opcional)" className={`${H2} mb-6`} />
          <Media kind="video" url={b.url} edit={edit} onPick={(v) => upload(i, "url", v)} />
          <div className="mt-8"><Btn cta={b.cta} set={(c) => s({ cta: c })} edit={edit} links={links} pal={pal} big /></div>
        </div>
      );
    case "cards":
      return (
        <div className={`${W} py-16`}>
          <T v={b.title} set={(v) => s({ title: v })} edit={edit} as="h2" className={`${H2} text-center`} />
          <T v={b.subtitle} set={(v) => s({ subtitle: v })} edit={edit} as="p" ph="Subtítulo (opcional)" className={`mx-auto mt-3 max-w-2xl text-center ${muted}`} />
          <div className={`mt-10 grid gap-4 ${b.items.length % 3 === 0 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
            {b.items.map((it, j) => (
              <div key={j} className={`group/item relative rounded-2xl border p-6 ${card}`}>
                {rm(b.items, j, (n) => s({ items: n }))}
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl text-lg font-black" style={{ background: `${pal.primary}22`, color: pal.primary }}>{j + 1}</div>
                <T v={it.title} set={(v) => s({ items: b.items.map((x, k) => (k === j ? { ...x, title: v } : x)) })} edit={edit} as="h3" className="text-lg font-bold" />
                <T v={it.text} set={(v) => s({ items: b.items.map((x, k) => (k === j ? { ...x, text: v } : x)) })} edit={edit} as="p" className={`mt-2 text-sm leading-relaxed ${muted}`} />
              </div>
            ))}
          </div>
          {editItems(b.items, (n) => s({ items: n }), { title: "Novo item", text: "Explique" })}
        </div>
      );
    case "list":
      return (
        <div className={`${W} max-w-3xl py-14`}>
          <T v={b.title} set={(v) => s({ title: v })} edit={edit} as="h2" className={`${H2} text-center`} />
          <ul className="mt-8 space-y-3">
            {b.items.map((it, j) => (
              <li key={j} className={`group/item relative flex items-start gap-3 rounded-xl border p-4 ${card}`}>
                {rm(b.items, j, (n) => s({ items: n }))}
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full" style={{ background: pal.primary, color: "#06120b" }}><Check className="h-4 w-4" /></span>
                <T v={it} set={(v) => s({ items: b.items.map((x, k) => (k === j ? v : x)) })} edit={edit} className="text-base" />
              </li>
            ))}
          </ul>
          {editItems(b.items, (n) => s({ items: n }), "Novo item")}
        </div>
      );
    case "text":
      return (
        <div className={`${W} max-w-3xl py-12`}>
          <T v={b.title} set={(v) => s({ title: v })} edit={edit} as="h2" ph="Título (opcional)" className={`${H2} mb-4`} />
          <T v={b.text} set={(v) => s({ text: v })} edit={edit} as="p" className={`text-lg leading-relaxed ${muted}`} />
        </div>
      );
    case "image":
      return <div className={`${W} max-w-4xl py-10`}><Media kind="image" url={b.src} edit={edit} onPick={(v) => upload(i, "src", v)} /><T v={b.caption} set={(v) => s({ caption: v })} edit={edit} as="p" ph="Legenda (opcional)" className={`mt-3 text-center text-sm ${muted}`} /></div>;
    case "offer":
      return (
        <div className={`${W} max-w-3xl py-16`}>
          <div className="relative overflow-hidden rounded-3xl border-2 p-8 text-center sm:p-12" style={{ borderColor: pal.primary, background: `linear-gradient(180deg, ${pal.primary}14, transparent)` }}>
            <T v={b.title} set={(v) => s({ title: v })} edit={edit} as="h2" className={H2} />
            <ul className="mx-auto mt-6 max-w-md space-y-2 text-left">
              {b.items.map((it, j) => (
                <li key={j} className="group/item relative flex items-start gap-2">{rm(b.items, j, (n) => s({ items: n }))}<Check className="mt-1 h-4 w-4 shrink-0" style={{ color: pal.primary }} /><T v={it} set={(v) => s({ items: b.items.map((x, k) => (k === j ? v : x)) })} edit={edit} /></li>
              ))}
            </ul>
            {editItems(b.items, (n) => s({ items: n }), "Novo item")}
            <div className="mt-8">
              <T v={b.oldPrice} set={(v) => s({ oldPrice: v })} edit={edit} as="div" ph="De R$ ... (opcional)" className={`text-sm line-through ${muted}`} />
              <T v={b.price} set={(v) => s({ price: v })} edit={edit} as="div" className="text-5xl font-black sm:text-6xl" />
              <T v={b.priceNote} set={(v) => s({ priceNote: v })} edit={edit} as="div" ph="à vista no Pix ou em até 12x" className={`mt-1 text-sm ${muted}`} />
            </div>
            <div className="mt-8"><Btn cta={b.cta} set={(c) => s({ cta: c ?? { text: "Quero agora", href: "#checkout" } })} edit={edit} links={links} pal={pal} big /></div>
            <p className={`mt-4 flex items-center justify-center gap-1 text-xs ${muted}`}><Lock className="h-3 w-3" /> Pagamento seguro · Pix ou cartão</p>
          </div>
        </div>
      );
    case "testimonials":
      return (
        <div className={`${W} py-14`}>
          <T v={b.title} set={(v) => s({ title: v })} edit={edit} as="h2" className={`${H2} text-center`} />
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {b.items.map((it, j) => (
              <div key={j} className={`group/item relative rounded-2xl border p-6 ${card}`}>{rm(b.items, j, (n) => s({ items: n }))}
                <T v={it.text} set={(v) => s({ items: b.items.map((x, k) => (k === j ? { ...x, text: v } : x)) })} edit={edit} as="p" className={`text-sm leading-relaxed ${muted}`} />
                <T v={it.name} set={(v) => s({ items: b.items.map((x, k) => (k === j ? { ...x, name: v } : x)) })} edit={edit} as="div" className="mt-4 font-bold" />
              </div>
            ))}
          </div>
          {editItems(b.items, (n) => s({ items: n }), { name: "Nome", text: "Depoimento real do cliente" })}
        </div>
      );
    case "guarantee":
      return (
        <div className={`${W} max-w-3xl py-12`}>
          <div className={`flex flex-col items-center gap-5 rounded-3xl border p-8 text-center sm:flex-row sm:text-left ${card}`}>
            <ShieldCheck className="h-16 w-16 shrink-0" style={{ color: pal.primary }} />
            <div><T v={b.title} set={(v) => s({ title: v })} edit={edit} as="h3" className="text-2xl font-black" /><T v={b.text} set={(v) => s({ text: v })} edit={edit} as="p" className={`mt-2 ${muted}`} /></div>
          </div>
        </div>
      );
    case "faq":
      return (
        <div className={`${W} max-w-3xl py-14`}>
          <T v={b.title} set={(v) => s({ title: v })} edit={edit} as="h2" className={`${H2} text-center`} />
          <div className="mt-8 space-y-3">
            {b.items.map((it, j) => (
              <details key={j} open={edit} className={`group/item relative rounded-xl border p-5 ${card}`}>
                {rm(b.items, j, (n) => s({ items: n }))}
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold"><T v={it.q} set={(v) => s({ items: b.items.map((x, k) => (k === j ? { ...x, q: v } : x)) })} edit={edit} /><ChevronDown className="h-4 w-4 shrink-0 opacity-60" /></summary>
                <T v={it.a} set={(v) => s({ items: b.items.map((x, k) => (k === j ? { ...x, a: v } : x)) })} edit={edit} as="p" className={`mt-3 text-sm leading-relaxed ${muted}`} />
              </details>
            ))}
          </div>
          {editItems(b.items, (n) => s({ items: n }), { q: "Pergunta?", a: "Resposta." })}
        </div>
      );
    case "quiz":
      return <Quiz b={b} s={s} edit={edit} pal={pal} card={card} muted={muted} slug={slug} pageId={page.id} links={links} />;
    case "capture":
      return <Capture b={b} s={s} edit={edit} pal={pal} card={card} muted={muted} slug={slug} pageId={page.id} />;
    case "cta":
      return (
        <div className={`${W} max-w-3xl py-16 text-center`}>
          <T v={b.title} set={(v) => s({ title: v })} edit={edit} as="h2" className={H2} />
          <T v={b.text} set={(v) => s({ text: v })} edit={edit} as="p" ph="Texto (opcional)" className={`mx-auto mt-3 max-w-xl ${muted}`} />
          <div className="mt-8"><Btn cta={b.cta} set={(c) => s({ cta: c ?? { text: "Quero agora", href: "#checkout" } })} edit={edit} links={links} pal={pal} big ghost={b.cta.href === "#next" && /n[aã]o/i.test(b.cta.text)} /></div>
        </div>
      );
    case "thanks":
      return (
        <div className={`${W} max-w-2xl py-24 text-center`}>
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full" style={{ background: `linear-gradient(135deg, ${pal.primary}, ${pal.accent})` }}><Check className="h-10 w-10 text-black" /></div>
          <T v={b.title} set={(v) => s({ title: v })} edit={edit} as="h1" className="text-4xl font-black sm:text-5xl" />
          <T v={b.text} set={(v) => s({ text: v })} edit={edit} as="p" className={`mt-4 text-lg ${muted}`} />
          <div className="mt-8"><Btn cta={b.cta} set={(c) => s({ cta: c })} edit={edit} links={links} pal={pal} big /></div>
        </div>
      );
  }
}

function Capture({ b, s, edit, pal, card, muted, slug, pageId }: { b: Extract<Block, { type: "capture" }>; s: (p: Partial<Block>) => void; edit?: boolean; pal: Palette; card: string; muted: string; slug?: string; pageId: string }) {
  const [f, setF] = useState({ name: "", email: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (edit || !slug) return;
    setBusy(true); setErr("");
    const r = await fetch("/api/public/funnel-lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, pageId, ...f }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(d.error || "Não foi possível enviar.");
    if (d.next) window.location.href = d.next; else setDone(true);
  }
  const inp = `w-full rounded-xl border px-4 py-3.5 text-base outline-none ${pal.dark ? "border-white/15 bg-white/5 placeholder:text-white/40" : "border-black/10 bg-white"}`;
  return (
    <div className="mx-auto w-full max-w-xl px-5 py-14">
      <form onSubmit={submit} className={`rounded-3xl border p-7 sm:p-9 ${card}`} style={{ boxShadow: `0 30px 80px ${pal.primary}22` }}>
        <T v={b.title} set={(v) => s({ title: v })} edit={edit} as="h2" className="text-center text-2xl font-black sm:text-3xl" />
        <T v={b.subtitle} set={(v) => s({ subtitle: v })} edit={edit} as="p" ph="Subtítulo (opcional)" className={`mt-2 text-center text-sm ${muted}`} />
        {done ? <p className="mt-6 text-center font-bold" style={{ color: pal.primary }}>Pronto! Confira o seu e-mail e o WhatsApp.</p> : <>
          <div className="mt-6 space-y-3">
            <input required={!edit} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Seu nome" className={inp} />
            <input required={!edit} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="Seu melhor e-mail" className={inp} />
            {b.phone !== false && <input required={!edit} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="WhatsApp com DDD" className={inp} />}
          </div>
          {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
          <button type="submit" disabled={busy} className="mt-5 w-full rounded-full px-6 py-4 text-lg font-extrabold transition hover:scale-[1.02]" style={{ background: `linear-gradient(135deg, ${pal.primary}, ${pal.accent})`, color: "#06120b" }}>
            {edit ? <T v={b.button} set={(v) => s({ button: v })} edit /> : busy ? "Enviando..." : b.button}
          </button>
          {edit && <label className={`mt-3 flex items-center justify-center gap-2 text-xs ${muted}`}><input type="checkbox" checked={b.phone !== false} onChange={(e) => s({ phone: e.target.checked })} /> Pedir WhatsApp</label>}
          <p className={`mt-3 text-center text-xs ${muted}`}><Lock className="mr-1 inline h-3 w-3" />Seus dados estão seguros.</p>
        </>}
      </form>
    </div>
  );
}

const STAGE: Record<string, string> = { S: "Situação", P: "Problema", I: "Implicação", N: "Necessidade" };

// Quiz: uma pergunta por vez com barra de progresso → dados de contato → resultado → próxima etapa do funil
function Quiz({ b, s, edit, pal, card, muted, slug, pageId, links }: { b: Extract<Block, { type: "quiz" }>; s: (p: Partial<Block>) => void; edit?: boolean; pal: Palette; card: string; muted: string; slug?: string; pageId: string; links: Links }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<{ q: string; a: string; stage: string }[]>([]);
  const [f, setF] = useState({ name: "", email: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [next, setNext] = useState<string | null>(null);
  const qs = b.questions;
  const grad = { background: `linear-gradient(135deg, ${pal.primary}, ${pal.accent})`, color: "#06120b" };
  const inp = `w-full rounded-xl border px-4 py-3.5 text-base outline-none ${pal.dark ? "border-white/15 bg-white/5 placeholder:text-white/40" : "border-black/10 bg-white"}`;
  const setQ = (j: number, patch: Partial<QuizQuestion>) => s({ questions: qs.map((x, k) => (k === j ? { ...x, ...patch } : x)) });

  if (edit) {
    return (
      <div className="mx-auto w-full max-w-3xl px-5 py-14">
        <T v={b.title} set={(v) => s({ title: v })} edit as="h2" className="text-center text-3xl font-black sm:text-4xl" />
        <T v={b.subtitle} set={(v) => s({ subtitle: v })} edit as="p" ph="Subtítulo (opcional)" className={`mt-2 text-center ${muted}`} />
        <div className="mt-8 space-y-3">
          {qs.map((q, j) => (
            <div key={j} className={`group/item relative rounded-2xl border p-5 ${card}`}>
              <button type="button" onClick={() => s({ questions: qs.filter((_, k) => k !== j) })} className="absolute right-2 top-2 rounded-full p-1 opacity-0 hover:bg-red-500/20 group-hover/item:opacity-100"><X className="h-3 w-3" /></button>
              <div className="mb-2 flex items-center gap-2 text-xs">
                <span className={muted}>Pergunta {j + 1}</span>
                <select value={q.stage} onChange={(e) => setQ(j, { stage: e.target.value as QuizQuestion["stage"] })} className="rounded-md border border-current/20 bg-transparent px-1.5 py-0.5 text-xs">{Object.entries(STAGE).map(([k, l]) => <option key={k} value={k} className="text-black">{k} · {l}</option>)}</select>
              </div>
              <T v={q.q} set={(v) => setQ(j, { q: v })} edit as="h3" className="text-lg font-bold" />
              <div className="mt-3 space-y-2">
                {q.options.map((o, k) => (
                  <div key={k} className="flex items-center gap-2"><span className="h-4 w-4 rounded-full border-2" style={{ borderColor: pal.primary }} /><T v={o} set={(v) => setQ(j, { options: q.options.map((x, m) => (m === k ? v : x)) })} edit className="flex-1" /><button type="button" onClick={() => setQ(j, { options: q.options.filter((_, m) => m !== k) })} className="opacity-50 hover:opacity-100"><X className="h-3 w-3" /></button></div>
                ))}
                <button type="button" onClick={() => setQ(j, { options: [...q.options, "Nova opção"] })} className="text-xs opacity-70 hover:opacity-100"><Plus className="mr-1 inline h-3 w-3" />Opção</button>
              </div>
            </div>
          ))}
          <button type="button" onClick={() => s({ questions: [...qs, { q: "Nova pergunta?", stage: "P", options: ["Opção 1", "Opção 2", "Opção 3"] }] })} className="rounded-full border border-dashed border-current/30 px-3 py-1 text-xs opacity-70 hover:opacity-100"><Plus className="mr-1 inline h-3 w-3" />Adicionar pergunta</button>
        </div>
        <div className={`mt-8 rounded-2xl border p-5 ${card}`}>
          <div className={`mb-1 text-xs ${muted}`}>Antes do resultado (dados de contato)</div>
          <T v={b.captureTitle} set={(v) => s({ captureTitle: v })} edit as="h3" className="text-xl font-bold" />
          <div className="mt-3 inline-block rounded-full px-5 py-2 font-bold" style={grad}><T v={b.button} set={(v) => s({ button: v })} edit /></div>
        </div>
        <div className={`mt-4 rounded-2xl border p-5 ${card}`}>
          <div className={`mb-1 text-xs ${muted}`}>Resultado</div>
          <T v={b.resultTitle} set={(v) => s({ resultTitle: v })} edit as="h3" className="text-2xl font-black" />
          <T v={b.resultText} set={(v) => s({ resultText: v })} edit as="p" className={`mt-2 ${muted}`} />
          <div className="mt-4"><Btn cta={b.cta} set={(c) => s({ cta: c })} edit links={links} pal={pal} /></div>
        </div>
      </div>
    );
  }

  const total = qs.length;
  const pct = next !== null ? 100 : Math.round((Math.min(step, total) / (total + 1)) * 100);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!slug) return;
    setBusy(true); setErr("");
    const r = await fetch("/api/public/funnel-lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, pageId, ...f, answers }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(d.error || "Não foi possível enviar.");
    setNext(d.next || "");
  }
  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-12 sm:py-20">
      {step === 0 && <><T v={b.title} set={() => {}} as="h1" className="text-center text-3xl font-black leading-tight sm:text-5xl" /><T v={b.subtitle} set={() => {}} as="p" className={`mt-3 text-center text-lg ${muted}`} /></>}
      <div className="mt-8 h-2 w-full overflow-hidden rounded-full bg-current/10"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, ...grad }} /></div>
      <div className={`mt-6 rounded-3xl border p-6 sm:p-9 ${card}`} style={{ boxShadow: `0 30px 80px ${pal.primary}22` }}>
        {next !== null ? (
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full" style={grad}><Check className="h-8 w-8" /></div>
            <h2 className="text-2xl font-black sm:text-3xl">{b.resultTitle}</h2>
            <p className={`mt-3 whitespace-pre-line text-lg ${muted}`}>{b.resultText}</p>
            {b.cta && <a href={b.cta.href === "#next" ? next || links.next : resolve(b.cta.href, links)} className="mt-8 inline-block rounded-full px-8 py-4 text-lg font-extrabold transition hover:scale-[1.03]" style={grad}>{b.cta.text}</a>}
          </div>
        ) : step < total ? (
          <div key={step}>
            <div className={`text-xs font-bold uppercase tracking-widest ${muted}`}>Pergunta {step + 1} de {total}</div>
            <h2 className="mt-2 text-2xl font-black leading-snug sm:text-3xl">{qs[step].q}</h2>
            <div className="mt-6 space-y-3">
              {qs[step].options.map((o, k) => (
                <button key={k} type="button" onClick={() => { setAnswers([...answers.slice(0, step), { q: qs[step].q, a: o, stage: qs[step].stage }]); setStep(step + 1); }}
                  className={`flex w-full items-center gap-3 rounded-2xl border px-5 py-4 text-left text-base font-semibold transition hover:scale-[1.01] ${pal.dark ? "border-white/15 hover:bg-white/10" : "border-black/10 hover:bg-black/5"}`}>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-black" style={grad}>{String.fromCharCode(65 + k)}</span>{o}
                </button>
              ))}
            </div>
            {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className={`mt-4 text-sm ${muted}`}>← Voltar</button>}
          </div>
        ) : (
          <form onSubmit={submit}>
            <h2 className="text-center text-2xl font-black sm:text-3xl">{b.captureTitle}</h2>
            <div className="mt-6 space-y-3">
              <input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Seu nome" className={inp} />
              <input required type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="Seu melhor e-mail" className={inp} />
              <input required value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="WhatsApp com DDD" className={inp} />
            </div>
            {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
            <button type="submit" disabled={busy} className="mt-5 w-full rounded-full px-6 py-4 text-lg font-extrabold transition hover:scale-[1.02]" style={grad}>{busy ? "Enviando..." : b.button}</button>
            <p className={`mt-3 text-center text-xs ${muted}`}><Lock className="mr-1 inline h-3 w-3" />Seus dados estão seguros.</p>
          </form>
        )}
      </div>
    </div>
  );
}
