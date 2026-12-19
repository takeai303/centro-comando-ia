"use client";
import { useState } from "react";
import { Plus, Pencil, Trash2, Copy, Send, RefreshCw, ShoppingBag, Bot, Link2, ImagePlus } from "lucide-react";
import { StockModal } from "@/components/StockModal";
import { PageHeader } from "@/components/PageHeader";
import { SectionTabs } from "@/components/SectionTabs";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Switch, Textarea, useApi, useToast } from "@/components/ui";
import { IconTile } from "@/components/IconTile";
import { brl, cn, dateTimeBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Media = { id: string; kind: string; mime: string; name: string; url: string };
type P = { id: string; name: string; description: string | null; price: number; imageUrl: string | null; paymentLink: string | null; billing: string; active: boolean; keywords?: string; accessUrl?: string; salesUrl?: string; upsellProductId?: string; upsellDays?: number; bumpProductId?: string; bump2ProductId?: string; bump3ProductId?: string; downsellProductId?: string; meetingOnly?: boolean; featured?: boolean; trackStock?: boolean; stock?: number; stockMin?: number; media?: Media[] };
const abs = (u?: string | null) => (u && u.startsWith("/") && typeof window !== "undefined" ? window.location.origin + u : u ?? "");
const EMPTY = { name: "", description: "", price: "", imageUrl: "", paymentLink: "", billing: "single", active: true, keywords: "", accessUrl: "", salesUrl: "", upsellProductId: "", upsellDays: 3, bumpProductId: "", bump2ProductId: "", bump3ProductId: "", downsellProductId: "", meetingOnly: false, featured: false, trackStock: false, stock: 0, stockMin: 3, media: [] as Media[] };
const CHUNK = 2 * 1024 * 1024;

const readPart = (b: Blob) => new Promise<string>((ok, err) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = err; r.readAsDataURL(b); });
// Foto: reduz para até 1600 px (JPEG). Vídeo: envia como está (até 16 MB, limite do WhatsApp)
async function prepare(file: File): Promise<{ blob: Blob; mime: string; name: string }> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return { blob: file, mime: file.type || "video/mp4", name: file.name };
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = url; });
  const r = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  const blob = await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.86));
  return { blob, mime: "image/jpeg", name: file.name.replace(/\.\w+$/, "") + ".jpg" };
}
async function uploadMedia(productId: string, file: File, onPct: (n: number) => void) {
  const { blob, mime, name } = await prepare(file);
  const m = await apiFetch<any>(`/api/products/${productId}/media`, { method: "POST", json: { name, mime, size: blob.size } });
  const parts = Math.max(1, Math.ceil(blob.size / CHUNK));
  for (let i = 0; i < parts; i++) {
    await apiFetch(`/api/products/media/${m.id}`, { method: "PUT", json: { idx: i, data: await readPart(blob.slice(i * CHUNK, (i + 1) * CHUNK)) } });
    onPct(Math.round(((i + 1) / parts) * 100));
  }
  return apiFetch<any>(`/api/products/media/${m.id}`, { method: "POST", json: { chunks: parts } });
}

export default function Page() {
  const [v, setV] = useState(0);
  const { data, loading, error } = useApi<P[]>(`/api/products?v=${v}`);
  const [form, setForm] = useState<any>(null);
  const [sendTo, setSendTo] = useState<P | null>(null);
  const [stockOf, setStockOf] = useState<P | null>(null);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState("");
  const [pending, setPending] = useState<File[]>([]);
  const [pct, setPct] = useState<string>("");
  const { toast, node } = useToast();
  const reload = () => setV((x) => x + 1);

  async function save() {
    setBusy("save");
    try {
      const payload = { ...form, media: undefined, price: Number(String(form.price).replace(",", ".")) || 0 };
      const saved = form.id ? await apiFetch<any>(`/api/products/${form.id}`, { method: "PATCH", json: payload }) : await apiFetch<any>("/api/products", { method: "POST", json: payload });
      for (const [i, f] of pending.entries()) await uploadMedia(saved.id, f, (n) => setPct(`Enviando ${i + 1}/${pending.length}: ${n}%`));
      setPending([]); setPct("");
      toast(form.id ? "Produto atualizado." : "Produto criado na vitrine! ✅");
      setForm(null); reload();
    } catch (e) { toast((e as Error).message, "bad"); setPct(""); } finally { setBusy(""); }
  }
  async function removeMedia(m: Media) {
    await apiFetch(`/api/products/media/${m.id}`, { method: "DELETE" }).catch((e) => toast((e as Error).message, "bad"));
    setForm((f: any) => ({ ...f, media: (f.media ?? []).filter((x: Media) => x.id !== m.id) })); reload();
  }
  async function remove(p: P) {
    if (!confirm(`Excluir "${p.name}" da vitrine?`)) return;
    await apiFetch(`/api/products/${p.id}`, { method: "DELETE" }).catch((e) => toast((e as Error).message, "bad"));
    reload();
  }
  async function regen(p: P) {
    setBusy(p.id);
    try { await apiFetch(`/api/products/${p.id}`, { method: "PATCH", json: { regenerateLink: true } }); toast("Link de pagamento Asaas gerado."); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function send() {
    if (!sendTo) return;
    setBusy("send");
    try { await apiFetch(`/api/products/${sendTo.id}`, { method: "POST", json: { phone } }); toast("Produto enviado no WhatsApp! ✅"); setSendTo(null); setPhone(""); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }

  const list = [...(data ?? [])].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  const nameOf = (pid?: string) => list.find((x) => x.id === pid)?.name ?? "";
  return (
    <>
      {node}
      <SectionTabs area="vitrine" />
      <PageHeader title="Vitrine de Produtos" subtitle="Cadastre seus produtos com link de pagamento. Quando o cliente pedir, a IA do WhatsApp/Instagram/Facebook puxa da vitrine e envia foto, preço e link."
        actions={<><Button variant="ghost" onClick={reload}><RefreshCw className="h-4 w-4" /> Atualizar</Button><Button onClick={() => { setPending([]); setForm({ ...EMPTY }); }}><Plus className="h-4 w-4" /> Novo produto</Button></>} />

      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="kpi-vivid kpi-green"><div className="text-sm font-medium opacity-90">Produtos na vitrine</div><div className="mt-1 text-3xl font-extrabold">{list.length}</div><div className="text-xs font-semibold opacity-90">{list.filter((p) => p.active).length} ativos para a IA</div></div>
        <div className="kpi-vivid kpi-blue"><div className="text-sm font-medium opacity-90">Com link de pagamento</div><div className="mt-1 text-3xl font-extrabold">{list.filter((p) => p.paymentLink).length}</div><div className="text-xs font-semibold opacity-90">checkout Pix ou cartão</div></div>
        <div className="kpi-vivid kpi-purple"><div className="text-sm font-medium opacity-90">Assinaturas mensais</div><div className="mt-1 text-3xl font-extrabold">{list.filter((p) => p.billing === "monthly").length}</div><div className="text-xs font-semibold opacity-90">cobrança recorrente</div></div>
        <div className="kpi-vivid kpi-orange"><div className="text-sm font-medium opacity-90">Ticket médio</div><div className="mt-1 text-3xl font-extrabold">{brl(list.length ? list.reduce((t, p) => t + p.price, 0) / list.length : 0)}</div><div className="text-xs font-semibold opacity-90">dos produtos cadastrados</div></div>
      </div>

      {list.some((p) => p.trackStock) && (
        <Card className="mb-4" title="📦 Estoque dos produtos físicos">
          <p className="mb-2 text-sm text-muted">Só para produtos físicos (digitais, SaaS, sites e mentorias são ilimitados). Cada venda paga baixa o estoque sozinha. Quando chega no mínimo você recebe um alerta; esgotado, a IA e o checkout param de vender até você repor.</p>
          <div className="flex flex-wrap gap-2">
            {list.filter((p) => p.trackStock).sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0)).map((p) => {
              const st = (p.stock ?? 0) <= 0 ? "bad" : (p.stock ?? 0) <= (p.stockMin ?? 3) ? "warn" : "ok";
              return <button key={p.id} onClick={() => setStockOf(p)} className={cn("rounded-xl border px-3 py-2 text-left text-sm transition hover:-translate-y-0.5", st === "bad" ? "border-bad/50 bg-bad/10" : st === "warn" ? "border-warn/50 bg-warn/10" : "border-line bg-panel")}><b className="block max-w-[180px] truncate">{p.name}</b><span className={st === "bad" ? "text-bad" : st === "warn" ? "text-warn" : "text-ok"}>{st === "bad" ? "Esgotado" : `${p.stock} un.${st === "warn" ? " · baixo" : ""}`}</span></button>;
            })}
          </div>
        </Card>
      )}

      <Card className="mb-4">
        <div className="flex items-center gap-3 text-sm"><IconTile icon={Bot} color="green" /><div><b>Como a IA usa a vitrine</b><p className="text-muted">Ex.: o cliente escreve “quero o kit X” ou “quanto custa?” → a IA encontra o produto e envia a foto com descrição, preço e o link de pagamento. Produtos inativos não são oferecidos.</p></div></div>
      </Card>

      {loading && !data ? <Loading /> : error ? <ErrorBox error={error} /> : !list.length ? (
        <Card><Empty>Nenhum produto ainda. Clique em “Novo produto”.</Empty></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {list.map((p) => (
            <div key={p.id} className="group overflow-hidden rounded-2xl border border-line bg-panel shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl">
              <div className={cn("relative aspect-square", p.imageUrl ? "bg-[#0b1a2e]" : "bg-gradient-to-br from-emerald-400 via-green-500 to-lime-400")}>
                {p.imageUrl ? <img src={p.imageUrl} alt={p.name} loading="lazy" className="h-full w-full object-contain" /> : <div className="flex h-full items-center justify-center"><ShoppingBag className="h-16 w-16 text-white drop-shadow-lg" /></div>}
                {p.featured && <span className="absolute bottom-3 left-3 rounded-full bg-[#f5b301] px-3 py-1 text-xs font-black text-[#1f1300] shadow">⭐ Produto principal</span>}
                {!!p.media?.length && <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-bold text-white">{p.media.filter((m) => m.kind === "image").length} 📷 · {p.media.filter((m) => m.kind === "video").length} 🎬</span>}
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <b className="min-w-0 truncate text-base">{p.name}</b>
                  {!p.active && <Badge tone="warn">inativo</Badge>}
                </div>
                {p.trackStock && <button onClick={() => setStockOf(p)} className="mt-1 text-xs font-semibold">{(p.stock ?? 0) <= 0 ? <span className="text-bad">📦 Esgotado · repor</span> : (p.stock ?? 0) <= (p.stockMin ?? 3) ? <span className="text-warn">📦 Estoque baixo: {p.stock} un.</span> : <span className="text-ok">📦 {p.stock} em estoque</span>}</button>}
                <div className="mt-0.5 text-lg font-extrabold text-accent">{p.meetingOnly || !(p.price > 0) ? "Sob consulta" : `${brl(p.price)}${p.billing === "monthly" ? "/mês" : ""}`}</div>
                <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm text-muted">{p.description || "Sem descrição"}</p>
                {(p.bumpProductId || p.bump2ProductId || p.bump3ProductId || p.upsellProductId || p.downsellProductId || p.meetingOnly) && (
                  <div className="mt-2 flex flex-wrap gap-1 text-[10.5px]">
                    {p.meetingOnly && <span className="rounded-full bg-accent-2/15 px-2 py-0.5 font-semibold text-accent-2">📅 IA agenda reunião</span>}
                    {nameOf(p.bumpProductId) && <span className="rounded-full bg-[#f5b301]/15 px-2 py-0.5 font-semibold text-[#b07d00]">+ bump: {nameOf(p.bumpProductId)}</span>}
                    {nameOf(p.bump3ProductId) && <span className="rounded-full bg-[#f5b301]/15 px-2 py-0.5 font-semibold text-[#b07d00]">+ bump 3: {nameOf(p.bump3ProductId)}</span>}
                    {nameOf(p.bump2ProductId) && <span className="rounded-full bg-[#f5b301]/15 px-2 py-0.5 font-semibold text-[#b07d00]">+ bump 2: {nameOf(p.bump2ProductId)}</span>}
                    {nameOf(p.upsellProductId) && <span className="rounded-full bg-ok/15 px-2 py-0.5 font-semibold text-ok">↑ upsell: {nameOf(p.upsellProductId)}</span>}
                    {nameOf(p.downsellProductId) && <span className="rounded-full bg-warn/15 px-2 py-0.5 font-semibold text-warn">↓ downsell: {nameOf(p.downsellProductId)}</span>}
                  </div>
                )}
                <div className="mt-2 flex items-center gap-2 text-xs">
                  {p.paymentLink ? <><Link2 className="h-3.5 w-3.5 shrink-0 text-accent" /><span className="shrink-0 text-muted">Pagamento:</span><span className="truncate text-accent">{abs(p.paymentLink)}</span></> : <span className="text-muted">Sem link de pagamento</span>}
                </div>
                {p.salesUrl && (
                  <div className="mt-1 flex items-center gap-2 text-xs">
                    <span className="shrink-0">🌐</span><span className="shrink-0 text-muted">Página de vendas:</span>
                    <a href={abs(p.salesUrl)} target="_blank" rel="noreferrer" className="truncate text-accent underline">{abs(p.salesUrl)}</a>
                    <button className="shrink-0 text-muted hover:text-fg" title="Copiar página de vendas" onClick={() => { navigator.clipboard.writeText(abs(p.salesUrl)); toast("Página de vendas copiada."); }}><Copy className="h-3.5 w-3.5" /></button>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Button size="sm" onClick={() => setSendTo(p)}><Send className="h-3.5 w-3.5" /> Enviar</Button>
                  {p.paymentLink && <Button size="sm" variant="ghost" title="Copiar link de pagamento" onClick={() => { navigator.clipboard.writeText(abs(p.paymentLink)); toast("Link de pagamento copiado."); }}><Copy className="h-3.5 w-3.5" /> Copiar</Button>}
                  <Button size="sm" variant="ghost" onClick={() => regen(p)} loading={busy === p.id} title="Gerar link Asaas"><RefreshCw className="h-3.5 w-3.5" /> Novo link</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setPending([]); setForm({ ...p, price: String(p.price), description: p.description ?? "", imageUrl: p.imageUrl ?? "", paymentLink: p.paymentLink ?? "", keywords: p.keywords ?? "", accessUrl: p.accessUrl ?? "", salesUrl: p.salesUrl ?? "", upsellProductId: p.upsellProductId ?? "", upsellDays: p.upsellDays ?? 3, media: p.media ?? [] }); }}><Pencil className="h-3.5 w-3.5" /> Editar</Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(p)} className="text-bad"><Trash2 className="h-3.5 w-3.5" /> Excluir</Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <FunnelOrders v={v} />
      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "Editar produto" : "Novo produto"}>
        {form && (
          <div className="space-y-3">
            <div><Label>Nome</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Site profissional + hospedagem" /></div>
            <div><Label>Descrição (a IA usa para explicar)</Label><Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Preço (R$)</Label><Input type="number" step="0.01" min={0} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
              <div><Label>Cobrança</Label><Select value={form.billing} onChange={(e) => setForm({ ...form, billing: e.target.value })}><option value="single">Pagamento único</option><option value="monthly">Assinatura mensal</option></Select></div>
            </div>
            <div>
              <Label hint="a IA envia estas fotos e vídeos ao cliente">Fotos e vídeos do produto</Label>
              <div className="grid grid-cols-4 gap-2">
                {(form.media ?? []).map((m: Media) => (
                  <div key={m.id} className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-panel-2">
                    {m.kind === "video" ? <video src={m.url} className="h-full w-full object-cover" muted /> : <img src={m.url} alt="" className="h-full w-full object-cover" />}
                    {m.kind === "video" && <span className="absolute left-1 top-1 rounded bg-black/60 px-1 text-[10px] text-white">🎬</span>}
                    <button onClick={() => removeMedia(m)} className="absolute right-1 top-1 hidden rounded bg-red-500 px-1.5 text-xs font-bold text-white group-hover:block">✕</button>
                  </div>
                ))}
                {pending.map((f, i) => (
                  <div key={i} className="relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-accent/50 bg-accent/5 p-1 text-center text-[10px]">
                    {f.type.startsWith("image/") ? <img src={URL.createObjectURL(f)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" /> : <span className="text-2xl">🎬</span>}
                    <span className="relative truncate font-semibold">{f.name}</span>
                    <button onClick={() => setPending(pending.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded bg-red-500 px-1.5 text-xs font-bold text-white">✕</button>
                  </div>
                ))}
                <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line text-xs text-muted transition hover:border-accent hover:text-accent">
                  <ImagePlus className="h-6 w-6" /> Importar do computador
                  <input type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => { const fs = Array.from(e.target.files ?? []); const big = fs.find((f) => f.type.startsWith("video/") && f.size > 16 * 1024 * 1024); if (big) toast(`${big.name}: vídeo acima de 16 MB (limite do WhatsApp).`, "bad"); setPending([...pending, ...fs.filter((f) => !(f.type.startsWith("video/") && f.size > 16 * 1024 * 1024))]); e.target.value = ""; }} />
                </label>
              </div>
              <p className="mt-1 text-[11px] text-muted">Fotos (JPG, PNG, WEBP) e vídeos (MP4 até 16 MB). São enviados ao salvar.</p>
            </div>
            <div><Label hint="ajuda a IA a reconhecer o produto">Palavras-chave</Label><Input value={form.keywords ?? ""} onChange={(e) => setForm({ ...form, keywords: e.target.value })} placeholder="Ex.: crédito, empréstimo pessoal, dinheiro rápido" /></div>
            <div><Label hint="página para anúncios; a IA envia para quem ainda está decidindo">Página de vendas</Label><Input value={form.salesUrl ?? ""} onChange={(e) => setForm({ ...form, salesUrl: e.target.value })} placeholder="https://… ou /mentoria" /></div>
            <div><Label hint="deixe vazio para usar o checkout próprio (Pix ou cartão) com o funil automático">Link de pagamento</Label><Input value={form.paymentLink} onChange={(e) => setForm({ ...form, paymentLink: e.target.value })} placeholder="https://…" /></div>
            <div className="rounded-xl border border-accent/30 bg-accent/5 p-3">
              <b className="text-sm">🎯 Funil de vendas deste produto</b>
              <p className="mb-2 text-[11px] text-muted">Quando alguém compra pelo link (Pix ou cartão), recebe na hora um <b>parabéns</b> no WhatsApp e no e-mail com o link de acesso. Depois, recebe a oferta seguinte.</p>
              <div className="space-y-2">
                <div><Label hint="área de membros, grupo, download, agendamento…">Link de acesso enviado no parabéns</Label><Input value={form.accessUrl ?? ""} onChange={(e) => setForm({ ...form, accessUrl: e.target.value })} placeholder="https://…" /></div>
                <div><Label hint="aparece marcável no próprio checkout">Order bump (adicional no checkout)</Label><Select value={form.bumpProductId ?? ""} onChange={(e) => setForm({ ...form, bumpProductId: e.target.value })}><option value="">Nenhum</option>{list.filter((x) => x.id !== form.id && x.price > 0 && !x.meetingOnly).map((x) => <option key={x.id} value={x.id}>{x.name} ({brl(x.price)}{x.billing === "monthly" ? "/mês" : ""})</option>)}</Select></div>
                <div><Label hint="aparece marcável no próprio checkout">2º order bump (opcional)</Label><Select value={form.bump2ProductId ?? ""} onChange={(e) => setForm({ ...form, bump2ProductId: e.target.value })}><option value="">Nenhum</option>{list.filter((x) => x.id !== form.id && x.id !== form.bumpProductId && x.price > 0 && !x.meetingOnly).map((x) => <option key={x.id} value={x.id}>{x.name} ({brl(x.price)}{x.billing === "monthly" ? "/mês" : ""})</option>)}</Select></div>
                <div><Label hint="aparece marcável no próprio checkout">3º order bump (opcional)</Label><Select value={form.bump3ProductId ?? ""} onChange={(e) => setForm({ ...form, bump3ProductId: e.target.value })}><option value="">Nenhum</option>{list.filter((x) => x.id !== form.id && x.id !== form.bumpProductId && x.id !== form.bump2ProductId && x.price > 0 && !x.meetingOnly).map((x) => <option key={x.id} value={x.id}>{x.name} ({brl(x.price)}{x.billing === "monthly" ? "/mês" : ""})</option>)}</Select></div>
                <div className="grid grid-cols-[1fr_120px] gap-2">
                  <div><Label>Upsell (oferta após a compra)</Label><Select value={form.upsellProductId ?? ""} onChange={(e) => setForm({ ...form, upsellProductId: e.target.value })}><option value="">Nenhuma</option>{list.filter((x) => x.id !== form.id).map((x) => <option key={x.id} value={x.id}>{x.name} ({brl(x.price)}{x.billing === "monthly" ? "/mês" : ""})</option>)}</Select></div>
                  <div><Label>Enviar após</Label><Select value={String(form.upsellDays ?? 3)} onChange={(e) => setForm({ ...form, upsellDays: Number(e.target.value) })}>{[0, 1, 2, 3, 5, 7, 15, 30].map((d) => <option key={d} value={d}>{d === 0 ? "na hora" : `${d} dia${d > 1 ? "s" : ""}`}</option>)}</Select></div>
                </div>
                <div><Label hint="aparece se recusar o upsell">Downsell (oferta mais leve)</Label><Select value={form.downsellProductId ?? ""} onChange={(e) => setForm({ ...form, downsellProductId: e.target.value })}><option value="">Nenhum</option>{list.filter((x) => x.id !== form.id && x.price > 0 && !x.meetingOnly).map((x) => <option key={x.id} value={x.id}>{x.name} ({brl(x.price)}{x.billing === "monthly" ? "/mês" : ""})</option>)}</Select></div>
                <p className="text-[11px] text-muted">Fluxo: checkout (com o order bump) → página do pedido → depois de pago, mostra o upsell; se recusar, o downsell. O upsell também vai por WhatsApp/e-mail no prazo escolhido.</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm"><Switch checked={Boolean(form.meetingOnly)} onChange={(x) => setForm({ ...form, meetingOnly: x })} /> Sob consulta: a IA agenda reunião (sem link de pagamento)</div>
            <div className="flex items-center gap-2 text-sm"><Switch checked={Boolean(form.featured)} onChange={(x) => setForm({ ...form, featured: x })} /> ⭐ Produto principal da vitrine</div>
            <div className="flex items-center gap-2 text-sm"><Switch checked={form.active} onChange={(x) => setForm({ ...form, active: x })} /> Ativo (a IA pode oferecer)</div>
            <div className="rounded-xl border border-line p-3">
              <Label>Tipo de produto</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                {([[false, "💻 Digital, serviço ou assinatura", "SaaS, software, site, mentoria, curso: ilimitado, sem estoque"], [true, "📦 Produto físico", "tem quantidade: estoque automático baixa a cada venda"]] as const).map(([fis, l, d]) => (
                  <button key={l} type="button" onClick={() => setForm({ ...form, trackStock: fis })} className={cn("rounded-xl border p-2 text-left text-sm transition", Boolean(form.trackStock) === fis ? "border-accent bg-accent/10" : "border-line hover:border-accent/50")}><b className="block">{l}</b><span className="text-xs text-muted">{d}</span></button>
                ))}
              </div>
              {form.trackStock && <div className="mt-2 grid grid-cols-2 gap-2">
                <div><Label hint="cada venda paga tira 1">Quantidade em estoque</Label><Input type="number" min={0} value={form.stock ?? 0} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} /></div>
                <div><Label hint="avisa quando chegar aqui">Estoque mínimo</Label><Input type="number" min={0} value={form.stockMin ?? 3} onChange={(e) => setForm({ ...form, stockMin: Number(e.target.value) })} /></div>
              </div>}
            </div>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setForm(null)}>Cancelar</Button>{pct && <span className="self-center text-xs text-accent">{pct}</span>}<Button onClick={save} loading={busy === "save"} disabled={!form.name.trim()}>Salvar</Button></div>
          </div>
        )}
      </Modal>

      <StockModal product={stockOf} onClose={() => setStockOf(null)} onSaved={reload} toast={toast} />
      <Modal open={!!sendTo} onClose={() => setSendTo(null)} title={`Enviar “${sendTo?.name ?? ""}” no WhatsApp`}>
        <div className="space-y-3">
          <div><Label>Número do cliente (com DDD)</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="11 99999-9999" /></div>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setSendTo(null)}>Cancelar</Button><Button onClick={send} loading={busy === "send"} disabled={phone.replace(/\D/g, "").length < 10}><Send className="h-4 w-4" /> Enviar</Button></div>
        </div>
      </Modal>
    </>
  );
}

// Pedidos do checkout próprio e etapa do funil de cada um
function FunnelOrders({ v }: { v: number }) {
  const { data } = useApi<any[]>(`/api/products/orders?v=${v}`); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!data?.length) return null;
  return (
    <Card className="mt-4" title="🎯 Funil de vendas – últimos pedidos" icon={<ShoppingBag className="h-4 w-4" />}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Cliente</th><th>Produto</th><th>Valor</th><th>Pagamento</th><th>Parabéns</th><th>Oferta seguinte</th></tr></thead>
          <tbody>{data.map((o) => (
            <tr key={o.id} className="border-t border-line">
              <td className="py-1.5"><b className="block truncate">{o.name || "—"}</b><span className="text-xs text-muted">{o.email}</span></td>
              <td className="max-w-[180px] truncate">{o.product}</td>
              <td className="font-mono text-xs">{brl(o.value)} · {o.method === "CREDIT_CARD" ? "cartão" : "Pix"}</td>
              <td>{o.status === "paid" ? <Badge tone="ok">Pago {o.paidAt ? dateTimeBR(o.paidAt) : ""}</Badge> : <Badge>Aguardando</Badge>}</td>
              <td className="text-xs">{o.status === "paid" ? "✅ enviado" : "—"}</td>
              <td className="text-xs">{o.upsellSentAt ? `✅ ${o.upsellName} enviada` : o.upsellAt ? `📅 ${o.upsellName} em ${dateTimeBR(o.upsellAt)}` : o.upsellName && o.status !== "paid" ? `${o.upsellName} (após pagar)` : "—"}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </Card>
  );
}
