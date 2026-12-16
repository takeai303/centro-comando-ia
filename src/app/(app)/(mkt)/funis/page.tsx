"use client";
// Funis de Vendas: lista + criar novo com a IA (modelo → dados do produto → a IA monta as páginas)
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ExternalLink, Filter, Loader2, Plus, Sparkles, Trash2, Workflow } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Textarea, useApi, useToast } from "@/components/ui";
import { brl, cn, dateTimeBR } from "@/lib/format";
import { TEMPLATES, KIND_NAME, type TemplateId } from "@/lib/funnel-blocks";
import { FunnelCanvas } from "@/components/FunnelCanvas";
import { PageThumb, PreviewModal } from "@/components/FunnelPreview";
import { isChatNode, pageName, type FlowNode } from "@/lib/funnel-flow";
import { templateFlow } from "@/lib/funnel-flow";

/* eslint-disable @typescript-eslint/no-explicit-any */
type List = { templates: typeof TEMPLATES; products: { id: string; name: string; price: number; billing: string }[]; funnels: any[] };
const STEP_LABEL = (s: string) => (s === "checkout" ? "Checkout" : KIND_NAME[s as keyof typeof KIND_NAME].replace("Página de ", "").replace("Página ", ""));

function Flow({ steps }: { steps: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1 text-[11px]">
      {steps.map((s, i) => (
        <span key={i} className="flex items-center gap-1">
          <span className={cn("rounded-md border px-1.5 py-0.5", s === "checkout" ? "border-ok/40 bg-ok/10 text-ok" : "border-line bg-panel-2")}>{STEP_LABEL(s)}</span>
          {i < steps.length - 1 && <ArrowRight className="h-3 w-3 text-muted" />}
        </span>
      ))}
    </div>
  );
}

function CreateModal({ data, onClose }: { data: List; onClose: () => void }) {
  const router = useRouter();
  const [tpl, setTpl] = useState<TemplateId | null>(null);
  const [prev, setPrev] = useState<{ title: string; src: string; phone?: boolean } | null>(null);
  const T = TEMPLATES.find((t) => t.id === tpl);
  const [mode, setMode] = useState<"new" | "existing">(data.products.length ? "existing" : "new");
  const [f, setF] = useState({ name: "", productId: data.products[0]?.id ?? "", pName: "", pPrice: "", billing: "single", upName: "", upPrice: "", downName: "", downPrice: "", briefing: "", videoUrl: "", whatsapp: "", leadMagnet: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const num = (v: string) => Number(v.replace(/\./g, "").replace(",", ".")) || 0;
  async function create() {
    if (!tpl) return;
    setBusy(true); setErr("");
    try {
      const r = await apiFetch<{ id: string }>("/api/funnels", { method: "POST", json: {
        template: tpl, name: f.name, briefing: f.briefing, videoUrl: f.videoUrl, whatsapp: f.whatsapp, leadMagnet: f.leadMagnet,
        product: !T?.steps.includes("checkout") && !(mode === "existing" && f.productId) ? {} : mode === "existing" ? { id: f.productId } : { name: f.pName, price: num(f.pPrice), billing: f.billing },
        ...(T?.steps.includes("upsell") ? { upsell: { name: f.upName, price: num(f.upPrice) }, downsell: { name: f.downName, price: num(f.downPrice) } } : {}),
      } });
      router.push(`/funis/${r.id}`);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <Modal open title={tpl ? `Novo funil · ${TEMPLATES.find((t) => t.id === tpl)?.name}` : "Escolha um modelo"} onClose={busy ? () => {} : onClose} wide>
      {!tpl ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {TEMPLATES.map((t) => (
            <button key={t.id} onClick={() => setTpl(t.id)} className="rounded-2xl border border-line bg-panel-2 p-4 text-left transition hover:border-accent/60 hover:bg-accent/5">
              <div className="mb-3 flex items-center gap-2 font-bold"><Filter className="h-4 w-4 text-accent" /> {t.name}</div>
              <p className="mb-2 text-xs text-muted">{t.desc}</p>
              <div className="relative mb-3 h-[170px] overflow-hidden rounded-xl border border-line bg-slate-100"><PageThumb src={`/fm/${t.id}`} width={460} height={170} /></div>
              <FunnelCanvas flow={templateFlow(t.id)} compact height={130} />
              <p className="mt-3 text-xs text-muted">{t.chat ? "Conversa com perguntas, pontos e captura, montada pela IA + " : ""}{t.steps.filter((s) => s !== "checkout").length} página{t.steps.filter((s) => s !== "checkout").length > 1 ? "s" : ""} criada{t.steps.filter((s) => s !== "checkout").length > 1 ? "s" : ""} pela IA{t.steps.includes("checkout") ? " + checkout com Pix e cartão + remarketing de quem não comprou" : " + leads direto no CRM"}</p>
            </button>
          ))}
        </div>
      ) : busy ? (
        <div className="py-14 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-accent" />
          <p className="mt-4 font-bold">A IA está escrevendo as páginas do seu funil...</p>
          <p className="mt-1 text-sm text-muted">Leva de 30 segundos a 2 minutos. Não feche esta janela.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <FunnelCanvas flow={templateFlow(tpl)} height={380} thumb={(n) => (n.type === "page" && n.pageId ? <PageThumb src={`/fm/${tpl}/${n.pageId}`} /> : undefined)} onNode={(n: FlowNode) => (n.type === "page" && n.pageId ? setPrev({ title: `${pageName(n.pageId)} · exemplo`, src: `/fm/${tpl}/${n.pageId}` }) : isChatNode(n) ? setPrev({ title: "Conversa · exemplo", src: `/fm/${tpl}/conversa`, phone: true }) : undefined)} />
          <p className="text-xs text-muted">Clique em cada página (ou na conversa) para ver o exemplo em tamanho real. A IA escreve o seu funil com os dados do seu negócio.</p>
          {prev && <PreviewModal title={prev.title} src={prev.src} phone={prev.phone} onClose={() => setPrev(null)} />}
          <div><Label>Nome do funil (opcional)</Label><Input value={f.name} onChange={set("name")} placeholder="Ex.: Lançamento do curso de confeitaria" /></div>
          {!T?.steps.includes("checkout") ? (
            <div><Label>{T?.leadLabel ? `${T.leadLabel} *` : tpl === "aplicacao" ? "O que a pessoa ganha ao se aplicar (ex.: sessão estratégica gratuita) *" : "Material gratuito que você vai entregar *"}</Label><Input value={f.leadMagnet} onChange={set("leadMagnet")} placeholder={tpl === "aplicacao" ? "Ex.: Sessão estratégica de 30 minutos" : "Ex.: E-book 10 receitas de bolo no pote que vendem"} /></div>
          ) : (
            <div className="rounded-xl border border-line p-3">
              <div className="mb-2 flex gap-2 text-xs">
                {data.products.length > 0 && <button onClick={() => setMode("existing")} className={cn("rounded-lg border px-2.5 py-1", mode === "existing" ? "border-accent/50 bg-accent/10 text-accent" : "border-line text-muted")}>Produto da Vitrine</button>}
                <button onClick={() => setMode("new")} className={cn("rounded-lg border px-2.5 py-1", mode === "new" ? "border-accent/50 bg-accent/10 text-accent" : "border-line text-muted")}>Produto novo</button>
              </div>
              {mode === "existing" ? (
                <div><Label>Produto que o funil vende</Label><Select value={f.productId} onChange={set("productId")}>{data.products.map((p) => <option key={p.id} value={p.id}>{p.name} · {brl(p.price)}{p.billing === "monthly" ? "/mês" : ""}</option>)}</Select></div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="sm:col-span-2"><Label>Nome do produto *</Label><Input value={f.pName} onChange={set("pName")} placeholder="Ex.: Curso Bolo no Pote Lucrativo" /></div>
                  <div><Label>Preço (R$) *</Label><Input value={f.pPrice} onChange={set("pPrice")} placeholder="197" /></div>
                  <div><Label>Cobrança</Label><Select value={f.billing} onChange={set("billing")}><option value="single">Pagamento único</option><option value="monthly">Mensal (assinatura)</option></Select></div>
                </div>
              )}
              <p className="mt-2 text-[11px] text-muted">O checkout usa a Vitrine: Pix e cartão, order bump e o parabéns automático no WhatsApp e e-mail.</p>
            </div>
          )}
          {T?.steps.includes("upsell") && (
            <div className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-4">
              <div className="sm:col-span-3"><Label>Oferta extra (upsell)</Label><Input value={f.upName} onChange={set("upName")} placeholder="Ex.: Mentoria em grupo 30 dias" /></div>
              <div><Label>Preço</Label><Input value={f.upPrice} onChange={set("upPrice")} placeholder="297" /></div>
              {T?.steps.includes("downsell") && <><div className="sm:col-span-3"><Label>Oferta mais barata (downsell)</Label><Input value={f.downName} onChange={set("downName")} placeholder="Ex.: Pacote de receitas extras" /></div>
              <div><Label>Preço</Label><Input value={f.downPrice} onChange={set("downPrice")} placeholder="47" /></div></>}
            </div>
          )}
          {T?.steps.includes("vsl") && <div><Label>Link do vídeo de vendas (YouTube, Vimeo ou .mp4)</Label><Input value={f.videoUrl} onChange={set("videoUrl")} placeholder="Pode deixar vazio e colocar depois" /></div>}
          <div><Label>Conte para a IA *</Label><Textarea rows={5} value={f.briefing} onChange={set("briefing")} placeholder="O que você vende, para quem, qual o maior problema que resolve, o que a pessoa recebe, diferenciais e a garantia. Quanto mais detalhes, melhor a copy." /></div>
          <div><Label>WhatsApp para o botão de contato (opcional)</Label><Input value={f.whatsapp} onChange={set("whatsapp")} placeholder="71 99999-9999" /></div>
          {err && <ErrorBox error={err} />}
          <div className="flex justify-between gap-2">
            <Button variant="ghost" onClick={() => setTpl(null)}>Voltar</Button>
            <Button onClick={create}><Sparkles className="h-4 w-4" /> Criar funil com a IA</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function FunisPage() {
  const [v, setV] = useState(0);
  const q = useApi<List>(`/api/funnels?v=${v}`);
  const [open, setOpen] = useState(false);
  const { toast, node } = useToast();
  async function remove(id: string, name: string) {
    if (!confirm(`Excluir o funil "${name}"? As páginas saem do ar. O produto continua na Vitrine.`)) return;
    try { await apiFetch(`/api/funnels/${id}`, { method: "DELETE" }); setV((x) => x + 1); } catch (e) { toast((e as Error).message, "bad"); }
  }
  return (
    <>
      {node}
      <PageHeader title="Funis de Vendas" subtitle="A IA cria o funil completo: páginas com copy e botões, checkout com Pix e cartão, ofertas extras e remarketing de quem não comprou."
        actions={q.data && <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Novo funil</Button>} />
      {q.loading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : !q.data!.funnels.length ? (
        <Card><Empty><Workflow className="mx-auto mb-2 h-8 w-8 text-accent" />Nenhum funil ainda. <button onClick={() => setOpen(true)} className="text-accent">Criar o primeiro funil com a IA</button></Empty></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {q.data!.funnels.map((f) => (
            <Card key={f.id}>
              <div className="flex items-start gap-2">
                <a href={`/funis/${f.id}`} className="min-w-0 flex-1"><b className="block truncate hover:text-accent">{f.name}</b><span className="text-xs text-muted">{TEMPLATES.find((t) => t.id === f.template)?.name} · {f.pages} páginas · {dateTimeBR(f.updatedAt)}</span></a>
                <Badge tone={f.status === "published" ? "ok" : "warn"}>{f.status === "published" ? "No ar" : "Rascunho"}</Badge>
              </div>
              <a href={`/funis/${f.id}`} className="mt-3 block"><FunnelCanvas flow={templateFlow(f.template)} compact height={140} /></a>
              {f.product && <p className="mt-2 text-xs text-muted">Produto: {f.product.name} · {brl(f.product.price)}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={`/funis/${f.id}`}><Button size="sm"><Workflow className="h-3.5 w-3.5" /> Abrir funil</Button></a>
                {f.status === "published" && <a href={f.url} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><ExternalLink className="h-3.5 w-3.5" /> Ver no ar</Button></a>}
                <Button size="sm" variant="ghost" onClick={() => remove(f.id, f.name)}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {open && q.data && <CreateModal data={q.data} onClose={() => setOpen(false)} />}
    </>
  );
}
