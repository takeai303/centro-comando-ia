"use client";
// Fluxo do funil: cada etapa é um cartão (prévia da página, link, editar) ligado por setas, como num mapa
import { use, useState } from "react";
import { ArrowLeft, Check, Copy, CreditCard, ExternalLink, MessageCircle, Mail, Pencil, Rocket, ShoppingCart, Undo2 } from "lucide-react";
import { apiFetch, Badge, Button, ErrorBox, Input, Loading, Switch, useApi, useToast } from "@/components/ui";
import { brl, cn } from "@/lib/format";
import { KIND_NAME, type FunnelPage, type FunnelSettings } from "@/lib/funnel-blocks";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Data = { funnel: any & { pages: FunnelPage[]; settings: FunnelSettings; url: string }; steps: string[]; products: Record<"main" | "upsell" | "downsell", { id: string; name: string; price: number; billing: string; checkout: string } | null>; stats: { started: number; paid: number; remarketing: number } | null };

function Arrow({ label, tone = "accent" }: { label: string; tone?: "accent" | "ok" | "bad" }) {
  const color = tone === "ok" ? "#22c55e" : tone === "bad" ? "#ef4444" : "var(--accent, #38bdf8)";
  return (
    <div className="flex w-28 shrink-0 flex-col items-center justify-center self-center">
      <svg viewBox="0 0 112 40" className="h-10 w-28"><defs><marker id={`m-${tone}`} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill={color} /></marker></defs><path d="M4,30 C40,30 60,8 104,10" fill="none" stroke={color} strokeWidth="2.5" markerEnd={`url(#m-${tone})`} /></svg>
      <span className="mt-1 text-center text-[10px] font-semibold uppercase leading-tight tracking-wider text-muted">{label}</span>
    </div>
  );
}

function PageCard({ f, p, onEdit }: { f: Data["funnel"]; p: FunnelPage; onEdit: () => void }) {
  const src = `/f/${f.slug}/${p.id}?preview=1`;
  const link = `${f.url}/${p.id}`;
  return (
    <div className="w-72 shrink-0 overflow-hidden rounded-2xl border border-line bg-panel shadow-lg">
      <div className="group relative h-[180px] overflow-hidden border-b border-line bg-black">
        <iframe src={src} title={p.name} loading="lazy" className="pointer-events-none absolute left-0 top-0 origin-top-left" style={{ width: 1280, height: 800, transform: "scale(0.225)" }} />
        <button onClick={onEdit} className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/50 group-hover:opacity-100"><span className="rounded-full bg-white px-4 py-2 text-sm font-bold text-black"><Pencil className="mr-1 inline h-4 w-4" />Editar página</span></button>
      </div>
      <div className="p-3">
        <div className="flex items-center gap-1.5"><Badge tone="neutral">PÁGINA</Badge><Badge tone={f.status === "published" ? "ok" : "warn"}>{f.status === "published" ? "NO AR" : "RASCUNHO"}</Badge></div>
        <b className="mt-2 block">{p.name || KIND_NAME[p.kind]}</b>
        <a href={f.status === "published" ? link : src} target="_blank" rel="noreferrer" className="block truncate text-xs text-accent hover:underline">{link.replace(/^https?:\/\//, "")}</a>
        <div className="mt-3 flex gap-2">
          <Button size="sm" onClick={onEdit}><Pencil className="h-3.5 w-3.5" /> Editar</Button>
          <a href={src} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><ExternalLink className="h-3.5 w-3.5" /> Abrir</Button></a>
        </div>
      </div>
    </div>
  );
}

export default function FunnelFlow({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [v, setV] = useState(0);
  const q = useApi<Data>(`/api/funnels/${id}?v=${v}`);
  const { toast, node } = useToast();
  const [busy, setBusy] = useState(false);
  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error || "Funil não encontrado."} />;
  const { funnel: f, steps, products, stats } = q.data;
  const pages = f.pages as FunnelPage[];
  const s = f.settings as FunnelSettings;
  const go = (pid: string) => { window.location.href = `/funis/${id}/editar/${pid}`; };
  async function patch(json: Record<string, unknown>, msg?: string) {
    setBusy(true);
    try { await apiFetch(`/api/funnels/${id}`, { method: "PATCH", json }); setV((x) => x + 1); if (msg) toast(msg); } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  const productOf = (k: string) => (k === "upsell" ? products.upsell : k === "downsell" ? products.downsell : products.main);

  // Monta o mapa na ordem do modelo
  const nodes: React.ReactNode[] = [];
  steps.forEach((st, i) => {
    if (i > 0) {
      const prev = steps[i - 1];
      nodes.push(<Arrow key={`a${i}`} label={st === "checkout" ? "Clicou no botão" : prev === "checkout" ? "Compra aprovada" : prev === "capture" ? "Enviou o formulário" : st === "downsell" ? "Recusou a oferta" : "Aceitou ou recusou"} tone={prev === "checkout" ? "ok" : "accent"} />);
    }
    if (st === "checkout") {
      const pm = products.main;
      nodes.push(
        <div key="checkout" className="flex w-72 shrink-0 flex-col gap-3">
          <div className="overflow-hidden rounded-2xl border border-ok/40 bg-panel shadow-lg">
            <div className="flex h-[120px] items-center justify-center bg-gradient-to-br from-emerald-500/20 to-sky-500/10"><ShoppingCart className="h-12 w-12 text-ok" /></div>
            <div className="p-3">
              <Badge tone="ok">CHECKOUT</Badge>
              <b className="mt-2 block">{pm ? pm.name : "Produto"}</b>
              <span className="text-xs text-muted">{pm ? `${brl(pm.price)}${pm.billing === "monthly" ? "/mês" : ""} · Pix e cartão · order bump da Vitrine` : ""}</span>
              {pm?.checkout && <a href={pm.checkout} target="_blank" rel="noreferrer" className="mt-2 block"><Button size="sm" variant="ghost"><CreditCard className="h-3.5 w-3.5" /> Ver checkout</Button></a>}
            </div>
          </div>
          <div className="rounded-2xl border border-bad/30 bg-panel p-3">
            <div className="flex items-center gap-2"><Undo2 className="h-4 w-4 text-bad" /><b className="flex-1 text-sm">Não comprou → remarketing</b><Switch checked={s.remarketing !== false} onChange={(c: boolean) => patch({ settings: { remarketing: c } }, c ? "Remarketing ligado" : "Remarketing desligado")} /></div>
            <p className="mt-1 text-xs text-muted">Quem começou o pedido e não pagou recebe mensagem em <b>15 min</b>, <b>24 h</b> e <b>72 h</b> com o link do pedido.</p>
            <div className="mt-2 flex gap-3 text-xs text-muted"><span><MessageCircle className="mr-1 inline h-3.5 w-3.5 text-ok" />WhatsApp</span><span><Mail className="mr-1 inline h-3.5 w-3.5 text-accent" />E-mail</span></div>
          </div>
        </div>,
      );
      return;
    }
    const p = pages.find((x) => x.kind === st);
    if (p) {
      const pr = st === "upsell" || st === "downsell" ? productOf(st) : null;
      nodes.push(<div key={p.id} className="flex flex-col gap-2"><PageCard f={f} p={p} onEdit={() => go(p.id)} />{pr && <span className="text-center text-xs text-muted">{pr.name} · {brl(pr.price)}</span>}</div>);
    }
  });

  return (
    <div className="space-y-4">
      {node}
      <div className="flex flex-wrap items-center gap-2">
        <a href="/funis"><Button size="sm" variant="ghost"><ArrowLeft className="h-4 w-4" /> Funis</Button></a>
        <Input defaultValue={f.name} onBlur={(e) => e.target.value !== f.name && patch({ name: e.target.value }, "Nome salvo")} className="max-w-sm font-bold" />
        <Badge tone={f.status === "published" ? "ok" : "warn"}>{f.status === "published" ? "No ar" : "Rascunho"}</Badge>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(f.url); toast("Link copiado"); }}><Copy className="h-3.5 w-3.5" /> Copiar link</Button>
          {f.status === "published"
            ? <Button size="sm" variant="ghost" loading={busy} onClick={() => patch({ status: "draft" }, "Funil tirado do ar")}>Tirar do ar</Button>
            : <Button size="sm" loading={busy} onClick={() => patch({ status: "published" }, "Funil publicado 🚀")}><Rocket className="h-3.5 w-3.5" /> Publicar</Button>}
        </div>
      </div>
      {stats && (
        <div className="grid grid-cols-3 gap-3">
          {[["Pedidos iniciados", stats.started], ["Pagos", stats.paid], ["Recebeu remarketing", stats.remarketing]].map(([l, n]) => (
            <div key={l as string} className="rounded-2xl border border-line bg-panel p-3"><div className="text-xs text-muted">{l}</div><div className="text-2xl font-black">{n as number}</div></div>
          ))}
        </div>
      )}
      <div className="rounded-3xl border border-line bg-[radial-gradient(circle,rgba(148,163,184,0.18)_1px,transparent_1px)] bg-[length:18px_18px] p-6">
        <div className="flex items-start gap-0 overflow-x-auto pb-4">{nodes}</div>
      </div>
      <p className={cn("text-xs text-muted")}><Check className="mr-1 inline h-3.5 w-3.5 text-ok" />Depois do pagamento, o comprador recebe o parabéns e o acesso no WhatsApp e no e-mail (Vitrine) e é levado para a página de obrigado do funil{products.upsell ? ", passando antes pelas ofertas extras" : ""}.</p>
    </div>
  );
}
