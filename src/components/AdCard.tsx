"use client";
/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
// Cartões ricos de referência: anúncio da Meta (mídia, copy inteira, sinais de anúncio quente e raio-x) e produto de marketplace
import { useState } from "react";
import { ExternalLink, Star } from "lucide-react";
import { apiFetch } from "@/components/ui";

export type AdRow = { pageTotal?: number; scale?: boolean; title: string; sub?: string; text?: string; img?: string; images?: string[]; video?: string; cta?: string; dest?: string; url?: string; libUrl?: string; platforms?: string[]; variants?: number; pageAds?: number; score?: number; heat?: string; days?: number; price?: number; oldPrice?: number; sold?: number; rating?: number; reviews?: number; shop?: string; fonte?: string; market?: string };
type Row = AdRow;

export function AdCard({ r, searchId, index, highlight }: { r: Row; searchId?: string; index?: number; highlight?: boolean }) {
  const [more, setMore] = useState(false); const [an, setAn] = useState<any>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const analyze = async () => { setBusy(true); setErr(""); try { setAn(await apiFetch<any>("/api/intel/analyze", { method: "POST", json: { id: searchId, index } })); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const heatCls = (r.score ?? 0) >= 65 ? "bg-red-500 text-white" : (r.score ?? 0) >= 40 ? "bg-amber-500 text-white" : "bg-panel-2 text-muted";
  return (
    <div className={`flex flex-col overflow-hidden rounded-2xl border bg-panel ${highlight ? "border-accent ring-2 ring-accent/30" : "border-line"}`}>
      <div className="flex items-center justify-between gap-2 p-3">
        <div className="min-w-0"><b className="block truncate text-sm">{r.title}</b>{r.sub && <span className="block truncate text-xs text-muted">{r.sub}</span>}</div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${heatCls}`}>{r.heat ?? "Anúncio"} · {r.score ?? 0}</span>
      </div>
      <div className="bg-black">
        {r.video ? <video src={r.video} poster={r.img} controls preload="none" playsInline className="max-h-[420px] w-full object-contain" />
          : r.img ? <img src={r.img} alt="" loading="lazy" referrerPolicy="no-referrer" className="max-h-[420px] w-full object-contain" /> : <div className="flex h-40 items-center justify-center text-sm text-muted">Sem imagem</div>}
      </div>
      {(r.images?.length ?? 0) > 1 && <div className="flex gap-1 overflow-x-auto p-2">{r.images!.slice(1).map((u) => <img key={u} src={u} alt="" referrerPolicy="no-referrer" className="h-14 w-14 shrink-0 rounded-lg object-cover" />)}</div>}
      <div className="flex flex-1 flex-col p-3 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {r.days != null && <span className="rounded bg-accent/10 px-1.5 py-0.5 font-semibold text-accent">No ar há {r.days} dias</span>}
          {(r.variants ?? 1) > 1 && <span className="rounded bg-accent/10 px-1.5 py-0.5 font-semibold text-accent">{r.variants} anúncios com este criativo</span>}
          {r.pageTotal != null ? <span className="rounded bg-panel-2 px-1.5 py-0.5 font-semibold">A página tem {r.pageTotal >= 60 ? "60+" : r.pageTotal} anúncios ativos</span> : (r.pageAds ?? 1) > 1 && <span className="rounded bg-panel-2 px-1.5 py-0.5">{r.pageAds} anúncios da página nesta busca</span>}
          {r.scale && <span className="rounded bg-ok/15 px-1.5 py-0.5 font-bold text-ok">📈 Dá para escalar</span>}
          {r.platforms?.length ? <span className="rounded bg-panel-2 px-1.5 py-0.5">{r.platforms.join(", ")}</span> : null}
          <span className="rounded bg-panel-2 px-1.5 py-0.5">{r.video ? "Vídeo" : (r.images?.length ?? 0) > 1 ? "Carrossel" : "Imagem"}</span>
        </div>
        {r.text && <p className={`mt-2 whitespace-pre-line text-sm ${more ? "" : "line-clamp-6"}`}>{r.text}</p>}
        {r.text && r.text.length > 280 && <button onClick={() => setMore((x) => !x)} className="mt-1 self-start text-accent">{more ? "ver menos" : "ver a copy inteira"}</button>}
        {(r.cta || r.dest) && <p className="mt-2 text-muted">Botão: <b>{r.cta ?? "-"}</b>{r.dest ? <> · Leva para: <b>{r.dest}</b></> : null}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          {r.libUrl && <a href={r.libUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1">Ver na Biblioteca <ExternalLink className="h-3 w-3" /></a>}
          {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1">Página de destino <ExternalLink className="h-3 w-3" /></a>}
          {searchId && index != null && <button onClick={analyze} disabled={busy} className="rounded-lg bg-accent px-2 py-1 font-semibold text-white">{busy ? "Analisando..." : "Raio-x + criar o meu"}</button>}
        </div>
        {err && <p className="mt-1 text-red-500">{err}</p>}
        {an && (
          <div className="mt-3 space-y-1.5 rounded-xl bg-panel-2 p-3">
            <p><b>Gancho:</b> {an.gancho}</p><p><b>Ângulo:</b> {an.angulo}</p><p><b>Estrutura:</b> {an.estrutura}</p><p><b>Por que está funcionando:</b> {an.por_que}</p><p><b>Oferta:</b> {an.oferta}</p>
            <div className="rounded-lg border border-accent/40 bg-panel p-2"><b>✍️ A sua versão:</b><p className="mt-1 whitespace-pre-line">{an.versao}</p><button onClick={() => navigator.clipboard.writeText(an.versao)} className="mt-1 text-accent">Copiar</button></div>
            {an.roteiro && <div className="rounded-lg border border-line bg-panel p-2"><b>🎬 Roteiro/criativo:</b><p className="mt-1 whitespace-pre-line">{an.roteiro}</p></div>}
          </div>
        )}
      </div>
    </div>
  );
}

// Produto de marketplace (referência de demanda)
export function ProductRefCard({ r, highlight }: { r: Row; highlight?: boolean }) {
  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return (
    <div className={`flex gap-3 rounded-2xl border bg-panel p-3 text-xs ${highlight ? "border-accent ring-2 ring-accent/30" : "border-line"}`}>
      {r.img ? <img src={r.img} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-24 w-24 shrink-0 rounded-xl bg-white object-contain" /> : null}
      <div className="min-w-0 flex-1">
        <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-bold text-white">{r.fonte ?? r.market ?? "Marketplace"}</span>
        <p className="mt-1 line-clamp-3 text-sm font-semibold">{r.title}</p>
        {r.price != null && <p className="mt-1 text-sm"><b>{brl(r.price)}</b>{r.oldPrice ? <span className="ml-2 text-muted line-through">{brl(r.oldPrice)}</span> : null}</p>}
        <div className="mt-1 flex flex-wrap gap-x-3 text-muted">
          {r.sold != null && <b className="text-ok">{r.sold.toLocaleString("pt-BR")} vendidos</b>}
          {r.rating != null && <span className="inline-flex items-center gap-0.5"><Star className="h-3 w-3" />{Number(r.rating).toFixed(1)}</span>}
          {r.reviews != null && <span>{r.reviews.toLocaleString("pt-BR")} avaliações</span>}
          {r.shop && <span>{r.shop}</span>}
        </div>
        {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-accent">Ver o produto <ExternalLink className="h-3 w-3" /></a>}
      </div>
    </div>
  );
}
