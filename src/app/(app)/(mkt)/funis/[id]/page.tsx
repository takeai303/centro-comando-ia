"use client";
// Funil no quadro: páginas em miniatura e etapas da conversa ligadas por linhas. Clique para ver a prévia ou editar.
import { use, useMemo, useRef, useState } from "react";
import { ArrowLeft, CircleHelp, Copy, CreditCard, Flag, MessageSquare, MessagesSquare, Rocket, Sigma, Trash2, UserRound } from "lucide-react";
import { apiFetch, Badge, Button, ErrorBox, Input, Label, Loading, Modal, Select, Switch, Textarea, useApi, useToast } from "@/components/ui";
import { brl } from "@/lib/format";
import { type FunnelPage, type FunnelSettings } from "@/lib/funnel-blocks";
import { NODE_META, PIXEL_EVENTS, isChatNode, nid, pageName, pagesFlow, type Flow, type FlowNode, type FlowNodeType } from "@/lib/funnel-flow";
import { FunnelCanvas, nodeSize } from "@/components/FunnelCanvas";
import { PageThumb, PreviewModal } from "@/components/FunnelPreview";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Data = { funnel: any & { pages: FunnelPage[]; settings: FunnelSettings; url: string }; steps: string[]; products: Record<"main" | "upsell" | "downsell", { id: string; name: string; price: number; billing: string; checkout: string } | null>; stats: { started: number; paid: number; remarketing: number } | null };

const ADD: [FlowNodeType, string, React.ElementType][] = [["message", "Mensagem", MessageSquare], ["question", "Pergunta", CircleHelp], ["capture", "Captura", UserRound], ["score", "Pontuação", Sigma], ["end", "Final", Flag]];

// Janela de editar uma etapa da conversa (como no editor visual)
function NodeEditor({ node, flow, pages, onApply, onRemove, onClose }: { node: FlowNode; flow: Flow; pages: FunnelPage[]; onApply: (n: FlowNode) => void; onRemove: () => void; onClose: () => void }) {
  const [n, setN] = useState<FlowNode>(() => JSON.parse(JSON.stringify(node)));
  const set = (p: Partial<FlowNode>) => setN((x) => ({ ...x, ...p }));
  const others = flow.nodes.filter((x) => x.id !== n.id && x.type !== "auto" && x.type !== "source");
  const label = (x: FlowNode) => `${x.type === "page" ? pageName(x.pageId) : NODE_META[x.type].label}${x.text ? `: ${x.text.slice(0, 40)}` : ""}`;
  const NextSel = ({ value, onChange, none = "Fim da conversa" }: { value?: string; onChange: (v: string) => void; none?: string }) => (
    <Select value={value ?? ""} onChange={(e) => onChange(e.target.value)}><option value="">{none}</option>{others.map((x) => <option key={x.id} value={x.id}>{label(x)}</option>)}</Select>
  );
  const textLabel = n.type === "question" ? "Pergunta" : n.type === "capture" ? "Pedido" : n.type === "end" ? "Mensagem final" : "Título";
  return (
    <Modal open title={NODE_META[n.type].label} onClose={onClose}>
      <div className="space-y-3">
        {n.type !== "score" && <div><Label hint="Use {{nome}} para chamar a pessoa pelo nome">{textLabel}</Label><Textarea rows={3} value={n.text ?? ""} onChange={(e) => set({ text: e.target.value })} /></div>}
        {n.type === "question" && (
          <>
            <div><Label>Como as opções aparecem</Label>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-line p-1">{(["buttons", "list"] as const).map((d) => <button key={d} onClick={() => set({ display: d })} className={`rounded-lg py-1.5 text-xs ${(n.display ?? "buttons") === d ? "bg-ink font-bold text-bg" : "text-muted"}`}>{d === "buttons" ? "Botões na conversa" : "Lista em janela"}</button>)}</div>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-line p-3"><div><b className="text-sm">Pontuar respostas</b><p className="text-xs text-muted">Cada opção soma pontos na nota do visitante.</p></div><Switch checked={!!n.scoring} onChange={(v) => set({ scoring: v })} /></div>
            <div className="flex items-center justify-between rounded-xl border border-line p-3"><div><b className="text-sm">Cada opção leva a um caminho diferente</b></div><Switch checked={!!n.branch} onChange={(v) => set({ branch: v })} /></div>
            <div><Label>Opções</Label>
              <div className="space-y-1.5">
                {(n.options ?? []).map((o, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <Input value={o.label} onChange={(e) => set({ options: n.options!.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                    {n.scoring && <Input className="w-16" type="number" value={o.score ?? 0} onChange={(e) => set({ options: n.options!.map((x, j) => (j === i ? { ...x, score: Number(e.target.value) } : x)) })} title="Pontos" />}
                    {n.branch && <div className="w-44"><NextSel value={o.next} onChange={(v) => set({ options: n.options!.map((x, j) => (j === i ? { ...x, next: v } : x)) })} /></div>}
                    <button onClick={() => set({ options: n.options!.filter((_, j) => j !== i) })} className="p-1 text-muted hover:text-bad"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
                <button onClick={() => set({ options: [...(n.options ?? []), { label: "Nova opção", score: 0 }] })} className="text-xs font-semibold text-accent">+ Adicionar opção</button>
              </div>
            </div>
          </>
        )}
        {n.type === "capture" && (
          <div className="grid gap-2 sm:grid-cols-2">
            <div><Label>O que pedir</Label><Select value={n.input ?? "text"} onChange={(e) => set({ input: e.target.value as FlowNode["input"] })}><option value="name">Nome</option><option value="whatsapp">WhatsApp</option><option value="email">E-mail</option><option value="text">Texto livre</option></Select></div>
            <div><Label>Texto dentro do campo</Label><Input value={n.placeholder ?? ""} onChange={(e) => set({ placeholder: e.target.value })} placeholder="Seu WhatsApp" /></div>
          </div>
        )}
        {(n.type === "question" || n.type === "capture") && <div><Label hint="Fica salvo no CRM e vira variável, ex.: {{cargo}}">Salvar resposta no campo</Label><Input value={n.field ?? ""} onChange={(e) => set({ field: e.target.value })} placeholder="Ex.: Cargo" /></div>}
        {n.type === "message" && (
          <details className="rounded-xl border border-line p-3" open={!!n.typing?.length}>
            <summary className="cursor-pointer text-sm font-bold">Avançado</summary>
            <div className="mt-2 space-y-2">
              <div><Label>Espera antes da mensagem (segundos)</Label><Input type="number" value={(n.waitMs ?? 1100) / 1000} onChange={(e) => set({ waitMs: Math.round(Number(e.target.value) * 1000) })} /></div>
              <div><Label hint="Uma frase por linha (até 5). Elas giram embaixo do “digitando” antes de a mensagem aparecer.">Frases do “digitando”</Label><Textarea rows={3} value={(n.typing ?? []).join("\n")} onChange={(e) => set({ typing: e.target.value.split("\n").slice(0, 5) })} placeholder="Analisando o seu perfil…" /></div>
            </div>
          </details>
        )}
        {n.type === "score" && (
          <div className="space-y-2">
            <div><Label>Pontos mínimos para seguir</Label><Input type="number" value={n.threshold ?? 0} onChange={(e) => set({ threshold: Number(e.target.value) })} /></div>
            <div><Label>Se atingir</Label><NextSel value={n.next} onChange={(v) => set({ next: v })} /></div>
            <div><Label>Se não atingir</Label><NextSel value={n.elseNext} onChange={(v) => set({ elseNext: v })} /></div>
          </div>
        )}
        {n.type === "end" && (
          <div className="grid gap-2 sm:grid-cols-2">
            <div><Label>Ao tocar no botão</Label><Select value={n.action ?? "whatsapp"} onChange={(e) => set({ action: e.target.value as FlowNode["action"] })}><option value="whatsapp">Abre o WhatsApp</option><option value="page">Vai para uma página</option><option value="checkout">Vai para o checkout</option><option value="url">Abre um link</option></Select></div>
            <div><Label>Texto do botão</Label><Input value={n.button ?? ""} onChange={(e) => set({ button: e.target.value })} /></div>
            {(n.action ?? "whatsapp") === "whatsapp" && <div className="sm:col-span-2"><Label hint="{{respostas}} coloca o resumo das respostas">Mensagem que já vai escrita no WhatsApp</Label><Textarea rows={2} value={n.waText ?? ""} onChange={(e) => set({ waText: e.target.value })} /></div>}
            {n.action === "page" && <div className="sm:col-span-2"><Label>Página</Label><Select value={n.pageId ?? ""} onChange={(e) => set({ pageId: e.target.value })}>{pages.map((p) => <option key={p.id} value={p.id}>{p.name || pageName(p.kind)}</option>)}</Select></div>}
            {n.action === "url" && <div className="sm:col-span-2"><Label>Link</Label><Input value={n.url ?? ""} onChange={(e) => set({ url: e.target.value })} placeholder="https://" /></div>}
          </div>
        )}
        <div><Label hint="Dispara no Pixel da Meta quando a pessoa passa por aqui">Evento do pixel</Label><Select value={n.pixel ?? ""} onChange={(e) => set({ pixel: e.target.value })}>{PIXEL_EVENTS.map((e) => <option key={e} value={e}>{e || "Nenhum"}</option>)}</Select></div>
        {n.type !== "score" && n.type !== "end" && !(n.type === "question" && n.branch) && <div><Label>Próximo passo · depois, segue para</Label><NextSel value={n.next} onChange={(v) => set({ next: v })} /></div>}
        <div className="flex items-center gap-2 border-t border-line pt-3">
          <button onClick={onRemove} className="flex items-center gap-1 text-xs text-muted hover:text-bad"><Trash2 className="h-3.5 w-3.5" /> Remover etapa</button>
          <div className="ml-auto flex gap-2"><Button variant="ghost" size="sm" onClick={onClose}>Cancelar</Button><Button size="sm" onClick={() => onApply({ ...n, typing: n.typing?.map((t) => t.trim()).filter(Boolean) })}>Aplicar</Button></div>
        </div>
      </div>
    </Modal>
  );
}

export default function FunnelBoard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [v, setV] = useState(0);
  const q = useApi<Data>(`/api/funnels/${id}?v=${v}`);
  const { toast, node: toastNode } = useToast();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<FlowNode | null>(null);
  const [local, setLocal] = useState<Flow | null>(null);
  const saving = useRef<ReturnType<typeof setTimeout> | null>(null);

  const f = q.data?.funnel;
  const s = (f?.settings ?? {}) as FunnelSettings;
  const chat = s.flow?.mode === "chat";
  const site = s.flow?.mode === "site"; // funil com as páginas reais do site (checkout externo)
  const flow: Flow | null = useMemo(() => (q.data ? local ?? (chat || site ? s.flow! : pagesFlow(q.data.steps, s.layout)) : null), [q.data, local, chat, site, s.flow, s.layout]);

  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data || !flow) return <ErrorBox error={q.error || "Funil não encontrado."} />;
  const { products, stats } = q.data;
  const pages = f.pages as FunnelPage[];

  async function patch(json: Record<string, unknown>, msg?: string, reload = true) {
    setBusy(true);
    try { await apiFetch(`/api/funnels/${id}`, { method: "PATCH", json }); if (reload) { setLocal(null); setV((x) => x + 1); } if (msg) toast(msg); } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  function saveFlow(next: Flow, msg?: string) {
    setLocal(next);
    if (saving.current) clearTimeout(saving.current);
    saving.current = setTimeout(() => patch(chat || site ? { settings: { flow: next } } : { settings: { layout: Object.fromEntries(next.nodes.map((n) => [n.id, { x: n.x, y: n.y }])) } }, msg, false), msg ? 0 : 600);
  }
  const productOf = (k: string) => (k === "upsell" ? products.upsell : k === "downsell" ? products.downsell : products.main);

  function addNode(type: FlowNodeType) {
    const last = flow!.nodes.filter(isChatNode).sort((a, b) => b.y - a.y)[0];
    const n: FlowNode = { id: nid(), type, x: last ? last.x : 380, y: last ? last.y + nodeSize(last)[1] + 60 : 0,
      ...(type === "message" ? { text: "Nova mensagem" } : type === "question" ? { text: "Nova pergunta?", options: [{ label: "Opção 1", score: 0 }, { label: "Opção 2", score: 0 }], display: "buttons" as const } : type === "capture" ? { text: "Qual é o seu nome?", input: "name" as const, placeholder: "Seu nome" } : type === "score" ? { threshold: 3 } : { text: "Obrigado!", action: "whatsapp" as const, button: "Falar no WhatsApp" }) };
    const nodes = flow!.nodes.map((x) => (last && x.id === last.id && !x.next && x.type !== "end" && x.type !== "score" ? { ...x, next: n.id } : x));
    saveFlow({ ...flow!, nodes: [...nodes, n] });
    setOpen(n);
  }

  const thumb = (n: FlowNode) => (n.type === "page" && n.url ? <PageThumb src={n.url} /> : n.type === "page" && n.pageId && pages.some((p) => p.id === n.pageId) ? <PageThumb src={`/f/${f.slug}/${n.pageId}?preview=1`} /> : undefined);
  const info = (n: FlowNode) => {
    if (site) return null;
    if (n.type === "checkout") { const pm = products.main; return pm ? <span className="mt-1 block truncate text-[11px] font-semibold text-slate-700">{pm.name} · {brl(pm.price)}{pm.billing === "monthly" ? "/mês" : ""}</span> : null; }
    if (n.type === "page" && (n.pageId === "upsell" || n.pageId === "downsell")) { const pr = productOf(n.pageId); return pr ? <span className="text-[11px]">{pr.name}</span> : null; }
    return null;
  };
  const opened = open ? flow.nodes.find((x) => x.id === open.id) ?? open : null;
  const openedPage = opened?.type === "page" ? pages.find((p) => p.id === opened.pageId) : undefined;
  const firstChat = flow.nodes.find(isChatNode);

  return (
    <div className="space-y-3">
      {toastNode}
      <div className="flex flex-wrap items-center gap-2">
        <a href="/funis"><Button size="sm" variant="ghost"><ArrowLeft className="h-4 w-4" /> Funis</Button></a>
        <Input defaultValue={f.name} onBlur={(e) => e.target.value !== f.name && patch({ name: e.target.value }, "Nome salvo")} className="max-w-sm font-bold" />
        <Badge tone={f.status === "published" ? "ok" : "warn"}>{f.status === "published" ? "No ar" : "Rascunho"}</Badge>
        <div className="ml-auto flex flex-wrap gap-2">
          {chat && firstChat && <a href={`/f/${f.slug}/conversa?n=${firstChat.id}&preview=1`} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><MessagesSquare className="h-3.5 w-3.5" /> Testar conversa</Button></a>}
          <Button size="sm" variant="ghost" onClick={() => { const first = site ? flow.nodes.find((n) => n.type === "page" && n.url)?.url : ""; navigator.clipboard.writeText(first ? new URL(first, window.location.origin).href : f.url); toast("Link copiado"); }}><Copy className="h-3.5 w-3.5" /> Copiar link</Button>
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
      <FunnelCanvas flow={flow} height="72vh" editable thumb={thumb} info={info} selected={opened?.id}
        onNode={(n) => setOpen(n)}
        onMove={(nodeId, x, y) => saveFlow({ ...flow, nodes: flow.nodes.map((n) => (n.id === nodeId ? { ...n, x, y } : n)) })}
        toolbar={chat ? ADD.map(([t, l, I]) => <button key={t} onClick={() => addNode(t)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100" title={NODE_META[t].hint}><I className="h-3.5 w-3.5" /><span className="hidden sm:inline">{l}</span></button>) : undefined} />
      <p className="text-xs text-muted">Clique numa página para ver a prévia{chat ? " e numa etapa da conversa para editar" : ""}. Arraste o fundo para andar pelo quadro e arraste as etapas para organizar. Ctrl + rolagem dá zoom.</p>

      {site && opened?.type === "page" && opened.url && <PreviewModal title={opened.title || "Página"} src={opened.url} onClose={() => setOpen(null)} />}
      {site && opened?.type === "checkout" && (
        <Modal open title={opened.title || "Checkout"} onClose={() => setOpen(null)}>
          <div className="space-y-3 text-sm"><p className="text-muted">{opened.text}</p>{opened.url && <a href={opened.url} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><CreditCard className="h-3.5 w-3.5" /> Ver checkout</Button></a>}</div>
        </Modal>
      )}
      {site && opened?.type === "auto" && (
        <Modal open title={opened.title || "Automático"} onClose={() => setOpen(null)}><p className="text-sm text-muted">{opened.text}</p></Modal>
      )}
      {openedPage && <PreviewModal title={openedPage.name || pageName(openedPage.kind)} src={`/f/${f.slug}/${openedPage.id}?preview=1`} onClose={() => setOpen(null)} onEdit={() => { window.location.href = `/funis/${id}/editar/${openedPage.id}`; }} />}
      {opened && isChatNode(opened) && chat && (
        <NodeEditor node={opened} flow={flow} pages={pages} onClose={() => setOpen(null)}
          onApply={(n) => { saveFlow({ ...flow, nodes: flow.nodes.map((x) => (x.id === n.id ? n : x)) }, "Etapa salva"); setOpen(null); }}
          onRemove={() => { saveFlow({ ...flow, nodes: flow.nodes.filter((x) => x.id !== opened.id).map((x) => ({ ...x, next: x.next === opened.id ? undefined : x.next, elseNext: x.elseNext === opened.id ? undefined : x.elseNext, options: x.options?.map((o) => (o.next === opened.id ? { ...o, next: undefined } : o)) })) }, "Etapa removida"); setOpen(null); }} />
      )}
      {!site && opened && (opened.type === "checkout" || (opened.type === "auto" && /comprou|recupera/i.test(`${opened.title} ${opened.text}`))) && (
        <Modal open title={opened.type === "checkout" ? "Checkout" : opened.title || "Automático"} onClose={() => setOpen(null)}>
          <div className="space-y-3 text-sm">
            {products.main && <div className="rounded-xl border border-line p-3"><b>{products.main.name}</b><p className="text-muted">{brl(products.main.price)}{products.main.billing === "monthly" ? "/mês" : ""} · Pix e cartão · order bump da Vitrine</p>
              <a href={products.main.checkout} target="_blank" rel="noreferrer" className="mt-2 inline-block"><Button size="sm" variant="ghost"><CreditCard className="h-3.5 w-3.5" /> Ver checkout</Button></a></div>}
            <div className="flex items-center justify-between rounded-xl border border-line p-3"><div><b>Recuperar quem não comprou</b><p className="text-xs text-muted">WhatsApp em 15 min, 24 h e 72 h, mais e-mail, com o link do pedido.</p></div><Switch checked={s.remarketing !== false} onChange={(c) => patch({ settings: { remarketing: c } }, c ? "Recuperação ligada" : "Recuperação desligada")} /></div>
          </div>
        </Modal>
      )}
      {opened?.type === "source" && (
        <Modal open title="Fontes de tráfego" onClose={() => setOpen(null)}>
          <div className="space-y-2 text-sm">
            <p className="text-muted">Use um link para cada canal: assim você vê no CRM de onde veio cada lead.</p>
            {(opened.channels ?? []).map((c) => { const link = `${f.url}?utm_source=${c.toLowerCase()}`; return (
              <div key={c} className="flex items-center gap-2 rounded-xl border border-line p-2.5"><b className="w-24 shrink-0">{c}</b><span className="min-w-0 flex-1 truncate text-xs text-muted">{link}</span><Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(link); toast("Link copiado"); }}><Copy className="h-3.5 w-3.5" /></Button></div>
            ); })}
            <div className="pt-2"><Label hint="Meta → Gerenciador de Eventos → copie o número do pixel">ID do Pixel da Meta (opcional)</Label><Input defaultValue={s.pixelId ?? ""} placeholder="Ex.: 123456789012345" onBlur={(e) => e.target.value !== (s.pixelId ?? "") && patch({ settings: { pixelId: e.target.value } }, "Pixel salvo")} /></div>
          </div>
        </Modal>
      )}
    </div>
  );
}
