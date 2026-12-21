"use client";
// Quadro do funil: etapas ligadas por linhas cinza, como num editor visual. Arraste o fundo para andar,
// arraste as etapas para organizar, clique numa etapa para ver a prévia ou editar.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CircleHelp, CreditCard, Flag, Globe, Maximize2, MessageSquare, Minus, Plus, Sigma, UserRound, Zap } from "lucide-react";
import { flowEdges, NODE_META, pageName, type Flow, type FlowNode, type FlowNodeType } from "@/lib/funnel-flow";

const SIZE: Record<FlowNodeType, [number, number]> = {
  page: [230, 196], checkout: [230, 104], source: [230, 128], message: [270, 92], question: [270, 100], capture: [270, 92], score: [270, 84], end: [270, 96], auto: [230, 80],
};
export const nodeSize = (n: FlowNode) => (n.type === "page" && n.text ? [230, 224] : SIZE[n.type] ?? [260, 90]) as [number, number];
const ICON: Record<FlowNodeType, React.ElementType> = { page: Globe, checkout: CreditCard, source: Globe, message: MessageSquare, question: CircleHelp, capture: UserRound, score: Sigma, end: Flag, auto: Zap };

// Miniatura cinza de uma página (quando não há a página real, como nos modelos)
export function WireThumb({ kind }: { kind?: string }) {
  const bar = (w: string, h = "h-1.5", c = "bg-slate-300") => <div className={`${h} ${w} rounded-full ${c}`} />;
  return (
    <div className="flex h-full w-full flex-col gap-1.5 bg-slate-100 p-3">
      <div className="flex items-center gap-1">{bar("w-6", "h-1.5", "bg-slate-400")}<div className="flex-1" />{bar("w-8")}</div>
      <div className="mt-1 space-y-1">{bar("w-4/5", "h-2.5", "bg-slate-400")}{bar("w-3/5", "h-2.5", "bg-slate-400")}{bar("w-2/3")}</div>
      {kind === "vsl" ? <div className="mt-1 flex h-12 items-center justify-center rounded-md bg-slate-300"><div className="h-0 w-0 border-y-[6px] border-l-[10px] border-y-transparent border-l-white" /></div>
        : kind === "capture" ? <div className="mt-1 space-y-1">{bar("w-full", "h-3", "bg-white")}{bar("w-full", "h-3", "bg-white")}{bar("w-full", "h-3.5", "bg-slate-500")}</div>
        : kind === "quiz" ? <div className="mt-1 space-y-1">{["", "", ""].map((_, i) => <div key={i} className="h-3 w-full rounded border border-slate-300 bg-white" />)}</div>
        : kind === "thanks" ? <div className="mt-2 flex flex-col items-center gap-1"><div className="h-6 w-6 rounded-full bg-slate-300" />{bar("w-2/3")}</div>
        : <div className="mt-1 grid grid-cols-3 gap-1">{[0, 1, 2].map((i) => <div key={i} className="h-8 rounded bg-white" />)}</div>}
      <div className="mt-auto">{bar("w-1/2", "h-3.5", "bg-slate-500")}</div>
    </div>
  );
}

function Body({ n, thumb, info }: { n: FlowNode; thumb?: React.ReactNode; info?: React.ReactNode }) {
  const I = ICON[n.type];
  const meta = NODE_META[n.type];
  if (n.type === "page") {
    return (
      <>
        <div className="flex items-center gap-1.5 border-b border-slate-200 px-3 py-2 text-[12px] font-bold text-slate-700"><I className="h-3.5 w-3.5 text-slate-400" /><span className="truncate">{n.title || pageName(n.pageId)}</span></div>
        <div className="relative h-[156px] overflow-hidden bg-slate-100">{thumb ?? <WireThumb kind={n.pageId} />}</div>
        {n.text && <div className="truncate border-t border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600">{n.text}</div>}
      </>
    );
  }
  const sub = n.type === "question" ? `${n.options?.length ?? 0} opções · ${n.display === "list" ? "Lista em janela" : "Botões na conversa"}${n.scoring ? " · com pontos" : ""}`
    : n.type === "capture" ? (n.placeholder || (n.input === "whatsapp" ? "Seu WhatsApp" : n.input === "email" ? "Seu e-mail" : n.input === "name" ? "Seu nome" : "Resposta"))
    : n.type === "message" ? (n.typing?.length ? `Com “${n.typing[0]}”` : n.waitMs ? "Com espera antes" : "")
    : n.type === "score" ? `${n.threshold ?? 0}+ pontos segue · abaixo vai para o outro caminho`
    : n.type === "end" ? (n.action === "whatsapp" ? "Abre o WhatsApp" : n.action === "checkout" ? "Vai para o checkout" : n.action === "url" ? "Abre um link" : `Vai para: ${pageName(n.pageId)}`)
    : n.type === "source" ? (n.channels ?? []).join(" · ")
    : n.type === "checkout" ? "Pix e cartão · order bump"
    : n.type === "auto" ? ""
    : n.text ?? "";
  const title = n.type === "auto" || (n.type === "checkout" && n.title) ? n.title || meta.label : meta.label;
  const text = n.type === "source" ? "Links com rastreio para cada canal" : n.type === "score" ? "Soma os pontos das respostas" : n.type === "checkout" ? n.text || "Pagamento" : n.text;
  return (
    <div className="flex h-full items-start gap-2.5 px-3 py-2.5">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500"><I className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1 leading-tight">
        <b className="block text-[13px] text-slate-800">{title}</b>
        {text && <span className="mt-0.5 line-clamp-2 block text-[12px] text-slate-600">{text}</span>}
        {sub && <span className="mt-1 block truncate text-[11px] text-slate-400">{sub}</span>}
        {info}
      </div>
    </div>
  );
}

type Props = {
  flow: Flow; height?: number | string; compact?: boolean; editable?: boolean;
  thumb?: (n: FlowNode) => React.ReactNode | undefined; info?: (n: FlowNode) => React.ReactNode;
  onNode?: (n: FlowNode) => void; onMove?: (id: string, x: number, y: number) => void; toolbar?: React.ReactNode; selected?: string;
};

export function FunnelCanvas({ flow, height = 560, compact, editable, thumb, info, onNode, onMove, toolbar, selected }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ x: 40, y: 40, k: 1 });
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>({});
  const drag = useRef<{ mode: "pan" | "node"; id?: string; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);
  const nodes = flow.nodes.map((n) => (pos[n.id] ? { ...n, ...pos[n.id] } : n));
  useEffect(() => setPos({}), [flow]);

  const fit = useCallback(() => {
    const el = box.current;
    if (!el || !flow.nodes.length) return;
    const xs = flow.nodes.map((n) => n.x), ys = flow.nodes.map((n) => n.y);
    const x2 = Math.max(...flow.nodes.map((n) => n.x + nodeSize(n)[0] + 110)), y2 = Math.max(...flow.nodes.map((n) => n.y + nodeSize(n)[1]));
    const x1 = Math.min(...xs), y1 = Math.min(...ys);
    const pad = compact ? 10 : 40;
    const kAll = Math.min(compact ? 0.6 : 1, (el.clientWidth - pad * 2) / (x2 - x1), (el.clientHeight - pad * 2) / (y2 - y1));
    // Funil comprido: em vez de ficar minúsculo, abre na largura certa a partir do topo (role para ver o resto)
    if (!compact && kAll < 0.5) {
      const k = Math.min(0.8, Math.max(kAll, (el.clientWidth - pad * 2) / (x2 - x1)));
      setView({ k, x: (el.clientWidth - (x2 - x1) * k) / 2 - x1 * k, y: pad - y1 * k });
      return;
    }
    const k = kAll;
    setView({ k, x: (el.clientWidth - (x2 - x1) * k) / 2 - x1 * k, y: (el.clientHeight - (y2 - y1) * k) / 2 - y1 * k });
  }, [flow, compact]);
  useLayoutEffect(() => { fit(); }, [fit]);
  useEffect(() => { const ro = new ResizeObserver(() => fit()); if (box.current) ro.observe(box.current); return () => ro.disconnect(); }, [fit]);

  const zoom = (f: number, cx?: number, cy?: number) => setView((v) => {
    const el = box.current!; const px = cx ?? el.clientWidth / 2, py = cy ?? el.clientHeight / 2;
    const k = Math.min(2, Math.max(0.15, v.k * f));
    return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k };
  });
  useEffect(() => {
    const el = box.current;
    if (!el || compact) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoom(e.deltaY < 0 ? 1.1 : 0.9, e.clientX - r.left, e.clientY - r.top);
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [compact]);

  function down(e: React.PointerEvent, n?: FlowNode) {
    if (compact) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = n ? { mode: "node", id: n.id, sx: e.clientX, sy: e.clientY, ox: n.x, oy: n.y, moved: false } : { mode: "pan", sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y, moved: false };
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
    if (d.mode === "pan") setView((v) => ({ ...v, x: d.ox + dx, y: d.oy + dy }));
    else if (editable && d.moved) setPos((p) => ({ ...p, [d.id!]: { x: Math.round(d.ox + dx / view.k), y: Math.round(d.oy + dy / view.k) } }));
  }
  function up() {
    const d = drag.current;
    drag.current = null;
    if (!d || d.mode !== "node") return;
    const n = nodes.find((x) => x.id === d.id);
    if (!n) return;
    if (!d.moved) onNode?.(n);
    else if (editable) onMove?.(n.id, n.x, n.y);
  }

  // Linhas
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = flowEdges({ ...flow, nodes }).map((e, i) => {
    const a = byId.get(e.from)!, b = byId.get(e.to)!;
    const [aw, ah] = nodeSize(a), [bw, bh] = nodeSize(b);
    const horiz = b.x >= a.x + aw - 20 || b.x + bw <= a.x + 20;
    let x1, y1, x2, y2, d;
    if (horiz) {
      const right = b.x >= a.x;
      x1 = right ? a.x + aw : a.x; y1 = a.y + ah / 2; x2 = right ? b.x : b.x + bw; y2 = b.y + bh / 2;
      const c = Math.max(40, Math.abs(x2 - x1) / 2) * (right ? 1 : -1);
      d = `M${x1},${y1} C${x1 + c},${y1} ${x2 - c},${y2} ${x2},${y2}`;
    } else {
      const downward = b.y >= a.y;
      x1 = a.x + aw / 2; y1 = downward ? a.y + ah : a.y; x2 = b.x + bw / 2; y2 = downward ? b.y : b.y + bh;
      const c = Math.max(30, Math.abs(y2 - y1) / 2) * (downward ? 1 : -1);
      d = `M${x1},${y1} C${x1},${y1 + c} ${x2},${y2 - c} ${x2},${y2}`;
    }
    return { ...e, d, mx: (x1 + x2) / 2, my: (y1 + y2) / 2, x2, y2, key: `${e.from}-${e.to}-${i}` };
  });

  const bx = Math.min(0, ...nodes.map((n) => n.x)) - 300, by = Math.min(0, ...nodes.map((n) => n.y)) - 300;
  const bw = Math.max(...nodes.map((n) => n.x + nodeSize(n)[0]), 0) - bx + 600, bh = Math.max(...nodes.map((n) => n.y + nodeSize(n)[1]), 0) - by + 600;
  return (
    <div ref={box} onPointerDown={(e) => down(e)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      className={`relative select-none overflow-hidden rounded-2xl border border-slate-200 bg-[#f6f7f9] ${compact ? "pointer-events-none" : "cursor-grab active:cursor-grabbing"}`}
      style={{ height, touchAction: compact ? "auto" : "none", backgroundImage: "radial-gradient(circle, rgba(100,116,139,.22) 1px, transparent 1px)", backgroundSize: `${18 * view.k}px ${18 * view.k}px`, backgroundPosition: `${view.x}px ${view.y}px` }}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.k})` }}>
        <svg className="pointer-events-none absolute overflow-visible" style={{ left: bx, top: by, width: bw, height: bh, maxWidth: "none" }} width={bw} height={bh} viewBox={`${bx} ${by} ${bw} ${bh}`}>
          <defs><marker id="fc-arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#94a3b8" /></marker></defs>
          {edges.map((e) => <path key={e.key} d={e.d} fill="none" stroke="#a3acb9" strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeDasharray={e.dashed ? "5 5" : undefined} markerEnd={e.dashed ? undefined : "url(#fc-arrow)"} />)}
        </svg>
        {edges.filter((e) => e.label).map((e) => (
          <span key={`l${e.key}`} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 shadow-sm" style={{ left: e.mx, top: e.my }}>{e.label}</span>
        ))}
        {nodes.map((n) => {
          const [w, h] = nodeSize(n);
          return (
            <div key={n.id} onPointerDown={(e) => down(e, n)} style={{ left: n.x, top: n.y, width: w, height: h }}
              className={`absolute overflow-visible rounded-2xl border bg-white shadow-[0_1px_3px_rgba(15,23,42,.08)] transition-shadow ${n.type === "auto" ? "border-dashed border-slate-300 bg-slate-50" : "border-slate-200"} ${selected === n.id ? "ring-2 ring-slate-900" : ""} ${compact ? "" : "cursor-pointer hover:shadow-[0_6px_20px_rgba(15,23,42,.12)]"}`}>
              <div className="h-full overflow-hidden rounded-2xl"><Body n={n} thumb={thumb?.(n)} info={info?.(n)} /></div>
              {(n.field || n.pixel) && n.type !== "auto" && (
                <div className="pointer-events-none absolute left-full top-2 ml-3 flex flex-col gap-1.5">
                  {n.field && <span className="relative whitespace-nowrap rounded-lg border border-dashed border-slate-300 bg-white px-2 py-1 text-[10px] leading-tight text-slate-500 before:absolute before:right-full before:top-1/2 before:w-3 before:border-t before:border-dashed before:border-slate-300"><b className="block text-[9px] uppercase tracking-wider text-slate-400">Salva em</b><span className="font-bold text-slate-700">{n.field}</span></span>}
                  {n.pixel && <span className="whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] leading-tight text-slate-500"><b className="block text-[9px] uppercase tracking-wider text-slate-400">⚡ Automático</b><span className="font-bold text-slate-700">Pixel: {n.pixel}</span></span>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {!compact && (
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-lg" onPointerDown={(e) => e.stopPropagation()}>
          {toolbar}
          {toolbar && <span className="mx-1 h-5 w-px bg-slate-200" />}
          <button onClick={() => zoom(0.85)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Diminuir"><Minus className="h-4 w-4" /></button>
          <span className="w-10 text-center text-[11px] text-slate-500">{Math.round(view.k * 100)}%</span>
          <button onClick={() => zoom(1.15)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Aumentar"><Plus className="h-4 w-4" /></button>
          <button onClick={fit} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Ver tudo"><Maximize2 className="h-4 w-4" /></button>
        </div>
      )}
    </div>
  );
}
