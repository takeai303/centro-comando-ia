"use client";
/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
// Central de Inteligência Competitiva: marketplaces, delivery, Google Maps, anúncios e radar do Instagram num lugar só.
import { useEffect, useMemo, useState } from "react";
import { Radar, Search, Download, History, Trash2, Star, ExternalLink, Users } from "lucide-react";
import { apiFetch, Card, Button, Input, Label } from "@/components/ui";
import { AdCard } from "@/components/AdCard";
import { PageHeader } from "@/components/PageHeader";

type Row = { pageTotal?: number; scale?: boolean; video?: string; images?: string[]; cta?: string; dest?: string; platforms?: string[]; variants?: number; pageAds?: number; heat?: string; libUrl?: string; format?: string; market?: string; score?: number; why?: string; publico?: string; legenda?: string; whatsapp?: string; affUrl?: string; img?: string; title: string; sub?: string; price?: number; oldPrice?: number; discount?: number; sold?: number; rating?: number; reviews?: number; shop?: string; url?: string; tag?: string; phone?: string; site?: string; start?: string; days?: number; text?: string };
type Src = { id: string; group: string; label: string; hint: string; extraLabel?: string; extraHint?: string };
type Res = { id: string; source: string; query: string; items: Row[]; insights: any; createdAt: string };

const GROUPS = [
  { id: "campeoes", label: "🏆 Produtos Campeões" },
  { id: "marketplaces", label: "Espião de Marketplaces" },
  { id: "ads", label: "Espião de Anúncios" },
  { id: "instagram", label: "Radar do Instagram" },
];
const brl = (n?: number) => (n == null ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const LABEL: Record<string, string> = { igprofiles: "Perfis do Instagram", campeoes: "Produtos Campeões" };
const NICHOS = ["Casa e cozinha", "Pet", "Beleza", "Fitness", "Bebê", "Eletrônicos", "Ferramentas", "Moda praia"];
const AFF_PORTAL: Record<string, string> = { Shopee: "https://affiliate.shopee.com.br/offer/custom_link", "Mercado Livre": "https://www.mercadolivre.com.br/afiliados/linkbuilder" };
const STEPS = ["Conectando aos concorrentes...", "Analisando concorrentes em tempo real...", "Lendo preços, fotos e avaliações...", "Organizando os resultados..."];

function csv(rows: Row[], name: string) {
  const cols: (keyof Row)[] = ["title", "sub", "price", "oldPrice", "discount", "sold", "rating", "reviews", "shop", "tag", "phone", "site", "start", "text", "url", "img"];
  const head = ["Título", "Detalhe", "Preço", "Preço original", "Desconto %", "Vendidos", "Nota", "Avaliações/Curtidas", "Loja/E-mail", "Destaque", "Telefone", "Site", "Data", "Texto", "Link", "Imagem"];
  const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
  const body = [head.map(esc).join(";"), ...rows.map((r) => cols.map((c) => esc(r[c])).join(";"))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + body], { type: "text/csv;charset=utf-8" }));
  a.download = `${name}.csv`; a.click();
}

export default function InteligenciaPage() {
  const [sources, setSources] = useState<Src[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [group, setGroup] = useState("campeoes");
  const [src, setSrc] = useState("campeoes");
  const [aff, setAff] = useState<Record<number, string>>({});
  const [amzTag, setAmzTag] = useState("");
  useEffect(() => { apiFetch<any>("/api/settings?page=inteligencia").then((r) => setAmzTag(r.values?.AFF_AMAZON_TAG?.value ?? "")).catch(() => {}); }, []);
  const copy = (t?: string) => { if (t) { navigator.clipboard.writeText(t); setErr(""); } };
  const saveAff = async (i: number, url: string) => { if (!res) return; try { await apiFetch(`/api/intel/${res.id}`, { method: "PATCH", json: { index: i, url } }); setRes({ ...res, items: res.items.map((x, k) => (k === i ? { ...x, affUrl: url } : x)) }); } catch (e) { setErr((e as Error).message); } };
  const saveTag = async () => { try { await apiFetch("/api/settings", { method: "POST", json: { values: { AFF_AMAZON_TAG: amzTag.trim() } } }); setErr(""); alertTag(); } catch (e) { setErr((e as Error).message); } };
  const [tagOk, setTagOk] = useState(false); const alertTag = () => { setTagOk(true); setTimeout(() => setTagOk(false), 2000); };
  const [q, setQ] = useState(""); const [extra, setExtra] = useState("");
  const [busy, setBusy] = useState(false); const [step, setStep] = useState(0); const [err, setErr] = useState("");
  const [res, setRes] = useState<Res | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [connected, setConnected] = useState(true); const [key, setKey] = useState(""); const [keyMsg, setKeyMsg] = useState("");
  const load = () => apiFetch<any>("/api/intel").then((r) => { setSources(r.sources ?? []); setHistory(r.history ?? []); setConnected(Boolean(r.connected)); }).catch(() => {});
  const saveKey = async () => { setKeyMsg(""); try { await apiFetch("/api/intel/key", { method: "POST", json: { token: key } }); setKey(""); setKeyMsg("Chave salva!"); load(); } catch (e) { setKeyMsg((e as Error).message); } };
  useEffect(() => { load(); }, []);
  useEffect(() => { if (!busy) return; setStep(0); const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 9000); return () => clearInterval(t); }, [busy]);
  const cur = src === "campeoes" ? { id: "campeoes", group: "campeoes", label: "Produtos Campeões", hint: "Nicho ou produto (ex.: cozinha, pet, fone bluetooth)" } as Src : sources.find((s) => s.id === src);
  const inGroup = sources.filter((s) => s.group === group);

  const run = async () => {
    setBusy(true); setErr(""); setRes(null); setSel(new Set());
    try { setRes(await apiFetch<Res>("/api/intel", { method: "POST", json: { source: src, q, extra } })); load(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const open = async (id: string) => { setErr(""); setSel(new Set()); try { setRes(await apiFetch<Res>(`/api/intel/${id}`)); window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { setErr((e as Error).message); } };
  const del = async (id: string) => { await apiFetch(`/api/intel/${id}`, { method: "DELETE" }).catch(() => {}); if (res?.id === id) setRes(null); load(); };
  const enrich = async () => {
    setBusy(true); setErr("");
    try { setRes(await apiFetch<Res>("/api/intel/enrich", { method: "POST", json: { usernames: [...sel] } })); setSel(new Set()); load(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const ins = res?.insights ?? {};
  const cards = useMemo(() => {
    if (!res) return [];
    const c: { k: string; v: string }[] = [{ k: "Resultados", v: String(ins.total ?? res.items.length) }];
    if (ins.avgPrice) c.push({ k: "Preço médio", v: brl(ins.avgPrice) });
    if (ins.minPrice) c.push({ k: "Menor preço", v: brl(ins.minPrice) });
    if (ins.maxDiscount) c.push({ k: "Maior desconto", v: `${ins.maxDiscount}%` });
    if (ins.hot != null) c.push({ k: "🔥 Anúncios quentes", v: String(ins.hot) });
    if (ins.scale != null) c.push({ k: "📈 Dá para escalar", v: String(ins.scale) });
    if (ins.longRunning != null) c.push({ k: "Ativos há +30 dias", v: String(ins.longRunning) });
    if (ins.avgDays != null) c.push({ k: "Tempo médio no ar", v: `${ins.avgDays} dias` });
    if (ins.videos != null) c.push({ k: "Em vídeo", v: String(ins.videos) });
    if (ins.business != null) c.push({ k: "Contas comerciais", v: String(ins.business) });
    return c;
  }, [res, ins]);
  const isComments = res?.source === "igcomments";

  return (
    <div>
      <PageHeader title="Central de Inteligência" subtitle="Pesquise um nicho, produto ou concorrente e veja num lugar só o que está funcionando: preços, fotos, anúncios, e o que os clientes estão pedindo." />

      {!connected && (
        <Card title="Conecte a sua Apify (1 vez só)" className="mb-4">
          <p className="text-sm text-muted">As pesquisas usam a sua conta da Apify. Crie grátis em apify.com, vá em Settings → API &amp; Integrations, copie a chave e cole aqui.</p>
          <div className="mt-3 flex flex-wrap gap-2"><Input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="apify_api_..." className="max-w-md" /><Button onClick={saveKey} disabled={!key.trim()}>Salvar chave</Button></div>
          {keyMsg && <p className="mt-2 text-xs">{keyMsg}</p>}
        </Card>
      )}

      <Card title="Nova pesquisa" icon={<Radar className="h-4 w-4" />}>
        <div className="flex flex-wrap gap-2">
          {GROUPS.map((g) => (
            <button key={g.id} onClick={() => { setGroup(g.id); if (g.id === "campeoes") setSrc("campeoes"); else { const f = sources.find((s) => s.group === g.id); if (f) setSrc(f.id); } setExtra(""); }}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${group === g.id ? "bg-accent text-white" : "border border-line text-muted"}`}>{g.label}</button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {inGroup.map((s) => (
            <button key={s.id} onClick={() => { setSrc(s.id); setExtra(""); }} className={`rounded-lg border px-3 py-1.5 text-xs ${src === s.id ? "border-accent bg-accent/10 font-semibold" : "border-line"}`}>{s.label}</button>
          ))}
        </div>
        {group === "campeoes" && (
          <div className="mt-3 rounded-xl bg-panel-2 p-3 text-xs">
            <p>O Radar garimpa a <b>Shopee</b>, o <b>Mercado Livre</b> e a <b>Amazon</b> ao mesmo tempo, dá uma nota de 0 a 100 para cada produto (vendas, avaliações e desconto) e entrega os 10 campeões prontos para você vender como afiliado, sem estoque: com o porquê de vender, o público, a legenda e a mensagem de WhatsApp.</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{NICHOS.map((n) => <button key={n} onClick={() => setQ(n)} className="rounded-full border border-line bg-panel px-2.5 py-1">{n}</button>)}</div>
            <div className="mt-2 flex flex-wrap items-center gap-2"><span>ID de afiliado da Amazon:</span><Input value={amzTag} onChange={(e) => setAmzTag(e.target.value)} placeholder="seunome-20" className="max-w-[160px]" /><Button size="sm" variant="ghost" onClick={saveTag}>{tagOk ? "Salvo!" : "Salvar"}</Button><span className="text-muted">Com ele, os links da Amazon já saem com a sua comissão.</span></div>
          </div>
        )}
        <div className={`mt-3 grid gap-3 ${cur?.extraLabel ? "sm:grid-cols-[2fr_1fr_auto]" : "sm:grid-cols-[1fr_auto]"}`}>
          <div><Label>O que pesquisar</Label><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={cur?.hint} onKeyDown={(e) => e.key === "Enter" && !busy && q.trim() && run()} /></div>
          {cur?.extraLabel && <div><Label>{cur.extraLabel}</Label><Input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder={cur.extraHint} /></div>}
          <div className="flex items-end"><Button onClick={run} disabled={busy || !q.trim()}><Search className="mr-1 h-4 w-4" />Pesquisar</Button></div>
        </div>
        {busy && (
          <div className="mt-4">
            <div className="h-2 overflow-hidden rounded-full bg-panel-2"><div className="h-full animate-pulse rounded-full bg-accent transition-all duration-1000" style={{ width: `${25 + step * 22}%` }} /></div>
            <p className="mt-2 text-xs text-muted">{STEPS[step]} Pode levar de 30 segundos a 2 minutos.</p>
          </div>
        )}
        {err && <p className="mt-3 text-sm text-red-500">{err}</p>}
      </Card>

      {res && (
        <div className="mt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm"><b>{LABEL[res.source] ?? sources.find((s) => s.id === res.source)?.label}</b> · “{res.query}” · {new Date(res.createdAt).toLocaleString("pt-BR")}</p>
            <div className="flex gap-2">
              {isComments && <Button onClick={enrich} disabled={busy || !sel.size}><Users className="mr-1 h-4 w-4" />Enriquecer perfis selecionados ({sel.size})</Button>}
              <Button onClick={() => csv(res.items, `inteligencia-${res.source}`)} disabled={!res.items.length}><Download className="mr-1 h-4 w-4" />Exportar CSV</Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => <div key={c.k} className="rounded-2xl border border-line bg-panel p-4"><p className="text-xs text-muted">{c.k}</p><p className="mt-1 text-xl font-bold">{c.v}</p></div>)}
          </div>
          {(ins.bestRated?.length || ins.topSeller || ins.topComment || ins.topAdvertisers?.length) && (
            <div className="mt-3 rounded-2xl border border-line bg-panel p-4 text-sm">
              {ins.topSeller && <p><b>Campeão de vendas:</b> {ins.topSeller}</p>}
              {ins.bestRated?.length > 0 && <p className="mt-1"><b>Mais bem avaliados:</b> {ins.bestRated.join(" · ")}</p>}
              {ins.topComment && <p><b>Comentário mais curtido:</b> “{ins.topComment}”</p>}
              {ins.topAdvertisers?.length > 0 && <p className="mt-1"><b>Quem mais anuncia:</b> {ins.topAdvertisers.join(" · ")}</p>}
            </div>
          )}
          {!res.items.length && <p className="mt-4 text-sm text-muted">Nada encontrado. Tente outro termo ou um link direto.</p>}
          {res.source === "metaads" && <p className="mt-3 text-xs text-muted">Ordenados pela nota de anúncio quente: tempo no ar, quantos anúncios usam o mesmo criativo, quantos anúncios ativos a página tem no total e em quantas plataformas aparece. "Dá para escalar" = já roda há 30+ dias e o anunciante está multiplicando (3+ versões do criativo ou 5+ anúncios ativos). Ninguém mantém por meses um anúncio que não dá retorno, mas a Meta não mostra o faturamento: são sinais, não garantia.</p>}
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {res.source === "metaads" && res.items.map((r, i) => <AdCard key={i} r={r} searchId={res.id} index={i} />)}
            {res.source !== "metaads" && res.items.map((r, i) => {
              const user = r.title.replace(/^@/, "");
              return (
                <div key={i} className="flex gap-3 rounded-2xl border border-line bg-panel p-3">
                  {isComments && <input type="checkbox" className="mt-1" checked={sel.has(user)} onChange={(e) => { const s = new Set(sel); if (e.target.checked) s.add(user); else s.delete(user); setSel(s); }} />}
                  {r.img ? <img src={r.img} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-20 w-20 shrink-0 rounded-xl bg-panel-2 object-cover" /> : null}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold">{r.title}</p>
                    {r.sub && <p className="line-clamp-1 text-xs text-muted">{r.sub}</p>}
                    {r.price != null && <p className="mt-1 text-sm"><b>{brl(r.price)}</b>{r.oldPrice ? <span className="ml-2 text-xs text-muted line-through">{brl(r.oldPrice)}</span> : null}{r.discount ? <span className="ml-2 rounded bg-green-500/15 px-1.5 text-xs font-semibold text-green-600">-{r.discount}%</span> : null}</p>}
                    <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">
                      {r.rating != null && <span className="inline-flex items-center gap-0.5"><Star className="h-3 w-3" />{r.rating.toFixed(1)}</span>}
                      {r.reviews != null && <span>{r.reviews.toLocaleString("pt-BR")} {isComments ? "curtidas" : res.source === "igprofiles" ? "seguidores" : res.source === "googleads" ? "anúncios" : "avaliações"}</span>}
                      {r.sold != null && <span>{r.sold.toLocaleString("pt-BR")} vendidos</span>}
                      {r.start && <span>{r.start}</span>}
                    </div>
                    {r.tag && <span className="mt-1 inline-block rounded bg-accent/10 px-1.5 py-0.5 text-[11px] font-semibold text-accent">{r.tag}</span>}
                    {r.shop && <p className="mt-1 truncate text-xs">{r.shop}</p>}
                    {r.phone && <p className="text-xs">📞 {r.phone}</p>}
                    {r.site && <a href={r.site} target="_blank" rel="noreferrer" className="block truncate text-xs text-accent">{r.site}</a>}
                    {r.text && <p className="mt-1 line-clamp-4 whitespace-pre-line text-xs text-muted">{r.text}</p>}
                    {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-accent">Abrir <ExternalLink className="h-3 w-3" /></a>}
                    {res.source === "campeoes" && (
                      <div className="mt-2 space-y-1.5 border-t border-line pt-2 text-xs">
                        <div className="flex items-center gap-2"><span className="rounded bg-accent px-1.5 py-0.5 text-[11px] font-bold text-white">{r.market}</span><b>Nota {r.score}/100</b></div>
                        {r.why && <p><b>Por que vende:</b> {r.why}</p>}
                        {r.publico && <p className="text-muted"><b>Quem compra:</b> {r.publico}</p>}
                        {r.affUrl ? <p className="truncate">✅ Seu link: <a href={r.affUrl} target="_blank" rel="noreferrer" className="text-accent">{r.affUrl}</a></p>
                          : AFF_PORTAL[r.market ?? ""] ? (
                            <div className="space-y-1">
                              <button onClick={() => { copy(r.url); window.open(AFF_PORTAL[r.market!], "_blank"); }} className="rounded-lg border border-line px-2 py-1">1) Copiar o link e abrir o gerador de afiliado</button>
                              <div className="flex gap-1"><input value={aff[i] ?? ""} onChange={(e) => setAff({ ...aff, [i]: e.target.value })} placeholder="2) Cole aqui o seu link de afiliado" className="min-w-0 flex-1 rounded-lg border border-line bg-panel px-2 py-1" /><button onClick={() => saveAff(i, aff[i] ?? "")} className="rounded-lg bg-accent px-2 py-1 font-semibold text-white">Salvar</button></div>
                            </div>
                          ) : <p className="text-muted">Coloque o seu ID de afiliado da Amazon acima e pesquise de novo.</p>}
                        <div className="flex flex-wrap gap-1.5">
                          {r.legenda && <button onClick={() => copy(`${r.legenda}${r.affUrl ? `\n\n${r.affUrl}` : ""}`)} className="rounded-lg border border-line px-2 py-1">Copiar legenda</button>}
                          {r.whatsapp && <button onClick={() => copy(`${r.whatsapp}${r.affUrl ? `\n${r.affUrl}` : ""}`)} className="rounded-lg border border-line px-2 py-1">Copiar WhatsApp</button>}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Card title="Pesquisas salvas (abrir não gasta de novo)" icon={<History className="h-4 w-4" />} className="mt-4">
        {!history.length && <p className="text-sm text-muted">Suas pesquisas vão aparecer aqui.</p>}
        <div className="divide-y divide-line">
          {history.map((h) => (
            <div key={h.id} className="flex items-center justify-between gap-2 py-2">
              <button onClick={() => open(h.id)} className="min-w-0 text-left text-sm"><b>{LABEL[h.source] ?? sources.find((s) => s.id === h.source)?.label ?? h.source}</b> · <span className="truncate">{h.query}</span> <span className="text-xs text-muted">· {h.insights?.total ?? 0} resultados · {new Date(h.createdAt).toLocaleDateString("pt-BR")}</span></button>
              <button onClick={() => del(h.id)} className="text-muted hover:text-red-500" title="Apagar"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
