"use client";
// Espião de Anúncios: ache os anúncios que os concorrentes e grandes anunciantes estão escalando,
// veja há quanto tempo estão no ar e quantas variações rodam, salve e peça para a IA explicar a estratégia.
import { useEffect, useState } from "react";
import { Search, ExternalLink, Bookmark, Trash2, Sparkles, Flame, Clock, Copy, Plus, Info } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Select, Textarea, useToast } from "@/components/ui";
import { cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
const COUNTRIES = [["BR", "Brasil"], ["PT", "Portugal"], ["US", "Estados Unidos"], ["ES", "Espanha"], ["FR", "França"], ["DE", "Alemanha"], ["IT", "Itália"], ["GB", "Reino Unido"], ["MX", "México"]];
const EU = ["PT", "ES", "FR", "DE", "IT"];

export default function Espiao() {
  const { toast, node } = useToast();
  const [q, setQ] = useState("");
  const [country, setCountry] = useState("BR");
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState<any>(null);
  const [saved, setSaved] = useState<any[] | null>(null);
  const [form, setForm] = useState({ page: "", url: "", landing: "", text: "", start: "", variations: "", platform: "Facebook/Instagram", notes: "" });
  const [adding, setAdding] = useState(false);
  const [analyzing, setAnalyzing] = useState("");
  const [open, setOpen] = useState("");
  const [apify, setApify] = useState<{ connected: boolean } | null>(null);
  const [apifyKey, setApifyKey] = useState("");
  const [apifyOpen, setApifyOpen] = useState(false);
  useEffect(() => { apiFetch<{ connected: boolean }>("/api/spy/apify").then(setApify).catch(() => setApify({ connected: false })); }, []);
  async function saveApify(token: string) {
    try { const r = await apiFetch<{ connected: boolean }>("/api/spy/apify", { method: "POST", json: { token } }); setApify(r); setApifyKey(""); setApifyOpen(false); toast(r.connected ? "Apify conectada ✅ Agora a busca do Brasil roda aqui dentro." : "Apify desconectada."); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  const inPanel = apify?.connected || EU.includes(country);

  const loadSaved = () => apiFetch<{ saved: any[] }>("/api/spy/saved").then((r) => setSaved(r.saved)).catch((e) => setErr(e.message));
  useEffect(() => { loadSaved(); }, []);
  const links = (k: string, c: string) => ({
    meta: `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${c}&q=${encodeURIComponent(k)}&search_type=keyword_unordered&media_type=all`,
    google: `https://adstransparency.google.com/?region=${c}`,
    tiktok: `https://ads.tiktok.com/business/creativecenter/inspiration/topads/pc/pt?region=${c}`,
  });
  const L = links(q, country);

  async function search() {
    setErr(""); setRes(null);
    if (!inPanel) { setApifyOpen(true); return; }
    setBusy(true);
    try { setRes(await apiFetch("/api/spy/search", { method: "POST", json: { q, country, active } })); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  async function save(a: any) {
    try { await apiFetch("/api/spy/saved", { method: "POST", json: a }); toast("Anúncio salvo ✅"); loadSaved(); } catch (e) { toast((e as Error).message, "bad"); }
  }
  async function analyze(id: string) {
    setAnalyzing(id);
    try { await apiFetch("/api/spy/analyze", { method: "POST", json: { id } }); await loadSaved(); setOpen(id); } catch (e) { toast((e as Error).message, "bad"); } finally { setAnalyzing(""); }
  }
  async function remove(id: string) { await apiFetch(`/api/spy/saved?id=${id}`, { method: "DELETE" }).catch(() => {}); loadSaved(); }
  async function addManual() {
    try {
      await apiFetch("/api/spy/saved", { method: "POST", json: { ...form, variations: Number(form.variations) || 0 } });
      setForm({ page: "", url: "", landing: "", text: "", start: "", variations: "", platform: "Facebook/Instagram", notes: "" }); setAdding(false); toast("Anúncio salvo ✅"); loadSaved();
    } catch (e) { toast((e as Error).message, "bad"); }
  }

  return (
    <div className="space-y-5">
      {node}
      <PageHeader title="Espião de Anúncios" subtitle="Descubra os anúncios que concorrentes e grandes anunciantes estão escalando no Facebook, Instagram, Google e TikTok, e use a estratégia a seu favor." />

      <Card title="Pesquisar anúncios" icon={<Search className="h-4 w-4" />}>
        <div className="grid gap-2 md:grid-cols-[1fr_180px_auto]">
          <Input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} placeholder="Palavra-chave ou nome do anunciante (ex.: harmonização facial, curso de inglês)" />
          <Select value={country} onChange={(e) => setCountry(e.target.value)}>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</Select>
          <Button onClick={search} loading={busy}><Search className="h-4 w-4" /> Buscar aqui no painel</Button>
        </div>
        <label className="mt-2 flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Só anúncios ativos agora</label>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={L.meta} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-[#1877f2] px-3 py-2 text-xs font-bold text-white"><ExternalLink className="h-3.5 w-3.5" /> Abrir na Biblioteca da Meta</a>
          <a href={L.google} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-bold"><ExternalLink className="h-3.5 w-3.5" /> Central de Transparência do Google</a>
          <a href={L.tiktok} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-bold"><ExternalLink className="h-3.5 w-3.5" /> Top anúncios do TikTok</a>
        </div>
        <div className={cn("mt-3 rounded-xl border p-3 text-xs", apifyOpen && !apify?.connected ? "border-warn ring-2 ring-warn/30" : "border-line")}>
          {apify?.connected ? (
            <div className="flex flex-wrap items-center gap-2"><Badge tone="ok">Apify conectada</Badge><span className="text-muted">Anúncios do Brasil e de qualquer país aparecem aqui com foto, vídeo, texto e título.</span><button className="ml-auto text-muted underline" onClick={() => saveApify("")}>desconectar</button></div>
          ) : (
            <div className="space-y-2">
              <p className="flex gap-2 text-muted"><Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" /><span>Para ver os anúncios do <b>Brasil</b> aqui dentro (foto, vídeo, texto e título), conecte a <b>Apify</b>: crie a conta em apify.com, vá em <b>Settings → API & Integrations</b>, copie a <b>Personal API token</b> e cole abaixo. Custa centavos por busca.</span></p>
              {<div className="flex gap-2"><Input type="password" value={apifyKey} onChange={(e) => setApifyKey(e.target.value)} placeholder="Cole aqui a chave da Apify (apify_api_...)" /><Button onClick={() => saveApify(apifyKey)} disabled={!apifyKey.trim()}>Conectar Apify</Button></div>}
            </div>
          )}
        </div>
      </Card>

      <Card title="Como identificar um anúncio vencedor" icon={<Flame className="h-4 w-4" />}>
        <div className="grid gap-3 md:grid-cols-3 text-sm">
          <div className="rounded-xl border border-line p-3"><b className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-accent" /> No ar há mais de 30 dias</b><p className="mt-1 text-muted">Ninguém mantém verba rodando no prejuízo por muito tempo. Anúncio antigo e ativo costuma estar dando lucro.</p></div>
          <div className="rounded-xl border border-line p-3"><b className="flex items-center gap-1.5"><Copy className="h-4 w-4 text-accent" /> Muitas variações</b><p className="mt-1 text-muted">Dezenas de anúncios com a mesma oferta ou a mesma página de destino é sinal forte de escala.</p></div>
          <div className="rounded-xl border border-line p-3"><b className="flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-accent" /> Estude e adapte</b><p className="mt-1 text-muted">Salve e peça para a IA explicar o gancho, a oferta e o ângulo, e criar uma versão original para o seu negócio.</p></div>
        </div>
      </Card>

      {err && <ErrorBox error={err} />}
      {busy && <Loading label="Procurando anúncios" />}
      {res && (
        <Card title={`Resultados (${res.ads.length} de ${res.total} anúncios)`} icon={<Search className="h-4 w-4" />}>
          {!res.ads.length ? <Empty>Nenhum anúncio encontrado com esse termo.</Empty> : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {res.ads.map((a: any) => (
                <div key={a.id} className={cn("flex flex-col rounded-2xl border p-3", a.winner ? "border-warn/60 bg-warn/5" : "border-line")}>
                  <div className="flex items-center gap-2"><b className="min-w-0 flex-1 truncate">{a.page}</b>{a.winner && <Badge tone="warn">🔥 Vencedor</Badge>}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded-full bg-panel-2 px-2 py-0.5">⏱ {a.days} dias no ar</span>
                    <span className="rounded-full bg-panel-2 px-2 py-0.5">🧬 {a.variations} variação(ões)</span>
                    <span className="rounded-full bg-panel-2 px-2 py-0.5">📣 {a.pageAds} anúncio(s) da página</span>
                    {a.active ? <span className="rounded-full bg-ok/15 px-2 py-0.5 text-ok">Ativo</span> : <span className="rounded-full bg-panel-2 px-2 py-0.5">Encerrado</span>}
                  </div>
                  {a.video ? (
                    <video src={a.video} poster={a.poster || undefined} controls preload="none" className="mt-2 aspect-square w-full rounded-xl bg-black object-contain" />
                  ) : a.images?.length ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.images[0]} alt="" loading="lazy" className="mt-2 aspect-square w-full rounded-xl bg-panel-2 object-cover" />
                  ) : null}
                  {a.images?.length > 1 && <div className="mt-1 flex gap-1">{a.images.slice(1, 4).map((u: string) => <img key={u} src={u} alt="" loading="lazy" className="h-12 w-12 rounded-lg object-cover" />)}</div>}
                  {a.title && <p className="mt-2 text-sm font-semibold">{a.title}</p>}
                  <p className="mt-1 line-clamp-4 flex-1 text-xs text-muted">{a.text || "(anúncio sem texto)"}</p>
                  {(a.domain || a.cta) && <p className="mt-1 flex items-center justify-between gap-2 text-[11px] text-accent"><span className="truncate">{a.domain}</span>{a.cta && <span className="rounded bg-accent/15 px-1.5 py-0.5 font-semibold">{a.cta}</span>}</p>}
                  <div className="mt-2 flex gap-2">
                    <a href={a.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-semibold"><ExternalLink className="h-3 w-3" /> Ver anúncio</a>
                    <button onClick={() => save({ page: a.page, url: a.url, landing: a.landing || a.domain, text: [a.title, a.text].filter(Boolean).join("\n"), start: a.start, variations: a.variations, platform: a.platforms.join(", ") })} className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold text-on-accent"><Bookmark className="h-3 w-3" /> Salvar</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <Card title={`Anúncios salvos${saved ? ` (${saved.length})` : ""}`} icon={<Bookmark className="h-4 w-4" />} actions={<Button size="sm" variant="ghost" onClick={() => setAdding((x) => !x)}><Plus className="h-3.5 w-3.5" /> Salvar anúncio</Button>}>
        {adding && (
          <div className="mb-4 grid gap-2 rounded-2xl border border-line p-3 md:grid-cols-2">
            <div><Label>Link do anúncio (Biblioteca da Meta, Google ou TikTok)</Label><Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://www.facebook.com/ads/library/?id=..." /></div>
            <div><Label>Anunciante</Label><Input value={form.page} onChange={(e) => setForm({ ...form, page: e.target.value })} /></div>
            <div><Label>Página de destino</Label><Input value={form.landing} onChange={(e) => setForm({ ...form, landing: e.target.value })} placeholder="https://..." /></div>
            <div className="grid grid-cols-3 gap-2">
              <div><Label>No ar desde</Label><Input type="date" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></div>
              <div><Label>Nº de anúncios</Label><Input value={form.variations} onChange={(e) => setForm({ ...form, variations: e.target.value })} placeholder="ex.: 12" /></div>
              <div><Label>Rede</Label><Select value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>{["Facebook/Instagram", "Google", "YouTube", "TikTok"].map((x) => <option key={x}>{x}</option>)}</Select></div>
            </div>
            <div className="md:col-span-2"><Label>Texto do anúncio (copie e cole)</Label><Textarea rows={3} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></div>
            <div className="md:col-span-2"><Label>Observações (o que você viu no criativo)</Label><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="ex.: vídeo de depoimento, oferta com 50% de desconto" /></div>
            <div className="md:col-span-2"><Button onClick={addManual}><Bookmark className="h-4 w-4" /> Salvar</Button></div>
          </div>
        )}
        {!saved ? <Loading /> : !saved.length ? <Empty>Nenhum anúncio salvo ainda. Pesquise, encontre os vencedores e salve aqui para estudar.</Empty> : (
          <div className="space-y-2">
            {saved.map((s) => {
              const days = s.start ? Math.round((Date.now() - Date.parse(s.start)) / 86400000) : null;
              const win = (days ?? 0) >= 30 && s.variations >= 3;
              return (
                <div key={s.id} className="rounded-2xl border border-line p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="min-w-0 flex-1 truncate">{s.page || "Anúncio salvo"}</b>
                    {win && <Badge tone="warn">🔥 Vencedor</Badge>}
                    {days !== null && <span className="text-[11px] text-muted">⏱ {days} dias</span>}
                    {s.variations > 0 && <span className="text-[11px] text-muted">🧬 {s.variations} anúncios</span>}
                    {s.platform && <span className="text-[11px] text-muted">{s.platform}</span>}
                    {s.url && <a href={s.url} target="_blank" rel="noreferrer" className="text-xs text-accent"><ExternalLink className="inline h-3 w-3" /> Ver</a>}
                    <Button size="sm" onClick={() => analyze(s.id)} loading={analyzing === s.id}><Sparkles className="h-3.5 w-3.5" /> {s.analysis ? "Analisar de novo" : "Analisar com IA"}</Button>
                    {s.analysis && <Button size="sm" variant="ghost" onClick={() => setOpen(open === s.id ? "" : s.id)}>{open === s.id ? "Fechar" : "Ver análise"}</Button>}
                    <button onClick={() => remove(s.id)} className="p-1 text-muted hover:text-bad" title="Remover"><Trash2 className="h-4 w-4" /></button>
                  </div>
                  {s.text && <p className="mt-1 line-clamp-2 text-xs text-muted">{s.text}</p>}
                  {open === s.id && s.analysis && (
                    <div className="mt-3 grid gap-3 rounded-xl bg-panel-2 p-3 text-sm md:grid-cols-2">
                      <div><b>Nota: {s.analysis.nota}/10</b><p className="mt-1"><b>Gancho:</b> {s.analysis.gancho}</p><p className="mt-1"><b>Oferta:</b> {s.analysis.oferta}</p><p className="mt-1"><b>Ângulo:</b> {s.analysis.angulo}</p><p className="mt-1"><b>Público:</b> {s.analysis.publico}</p></div>
                      <div><b>Por que funciona</b><ul className="mt-1 list-disc pl-5">{s.analysis.por_que_funciona.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul><b className="mt-2 block">Como adaptar para você</b><ol className="mt-1 list-decimal pl-5">{s.analysis.como_adaptar.map((x: string, i: number) => <li key={i}>{x}</li>)}</ol></div>
                      {s.analysis.anuncio_adaptado && <div className="md:col-span-2"><b>Anúncio original para o seu negócio</b><p className="mt-1 whitespace-pre-line rounded-lg bg-panel p-3">{s.analysis.anuncio_adaptado}</p></div>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
