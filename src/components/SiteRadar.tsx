"use client";
// Radar de oportunidades (Google) + Remessas de sites prontos para mandar no WhatsApp de cada dono
import { useMemo, useState } from "react";
import { Radar, Sparkles, MapPin, Star, Check, Send, ExternalLink, Pencil, X, Rocket, Search } from "lucide-react";
import { apiFetch, Button, Card, Empty, Input, Label, Modal, Select } from "@/components/ui";
import { WhatsAppLogo } from "@/components/BrandLogos";
import { NICHES, NICHE_BY_ID } from "@/lib/site-niches";
import { cn } from "@/lib/format";
import type { Place } from "@/components/GooglePlacesSearch";
import { SitesMap } from "@/components/SitesMap";
import { MapsTutorialVideo } from "@/components/MapsTutorialVideo";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Toast = (t: string, tone?: "ok" | "bad") => void;

async function places(nicho: string, cidade: string, pageToken?: string) {
  const json = { nicho, cidade, pageToken };
  try {
    const r = await fetch("/.netlify/functions/google-places-search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(json), credentials: "include" });
    if (r.status !== 404) {
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? `Erro ${r.status}`);
      return d as { places: (Place & { score?: number; badge?: string; reasons?: string[]; lat?: number; lng?: number })[]; nextPageToken: string | null };
    }
  } catch (e) { if (!(e instanceof TypeError)) throw e; }
  return apiFetch<any>("/api/places/search", { method: "POST", json });
}

const initials = (n: string) => n.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
const heat = (s = 0) => (s >= 85 ? "#16a34a" : s >= 70 ? "#22c55e" : s >= 55 ? "#eab308" : "#94a3b8");

function RadarMap({ list, sel, onPick, focus }: { list: any[]; sel: Set<string>; onPick: (id: string) => void; focus: string | null }) {
  const pts = list.filter((p) => p.lat != null && p.lng != null);
  const [minLa, maxLa, minLo, maxLo] = pts.length
    ? [Math.min(...pts.map((p) => p.lat)), Math.max(...pts.map((p) => p.lat)), Math.min(...pts.map((p) => p.lng)), Math.max(...pts.map((p) => p.lng))]
    : [0, 1, 0, 1];
  const pos = (p: any, i: number) => {
    if (p.lat == null) { const a = (i * 137.5 * Math.PI) / 180; const r = 18 + (i % 7) * 4; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; }
    const x = maxLo - minLo < 1e-6 ? 50 : 10 + ((p.lng - minLo) / (maxLo - minLo)) * 80;
    const y = maxLa - minLa < 1e-6 ? 50 : 10 + (1 - (p.lat - minLa) / (maxLa - minLa)) * 80;
    return [x, y];
  };
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-line" style={{ background: "linear-gradient(135deg,#0b2342,#0b3a5c 60%,#073f3c)" }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
        <defs>
          <pattern id="grid" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0H0V8" fill="none" stroke="rgba(255,255,255,.06)" strokeWidth=".4" /></pattern>
          <radialGradient id="sweep"><stop offset="0" stopColor="rgba(62,224,143,.35)" /><stop offset="1" stopColor="rgba(62,224,143,0)" /></radialGradient>
        </defs>
        <rect width="100" height="100" fill="url(#grid)" />
        {[14, 28, 42].map((r) => <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="rgba(62,224,143,.18)" strokeWidth=".4" />)}
        <g className="origin-center animate-[spin_6s_linear_infinite]" style={{ transformOrigin: "50px 50px" }}>
          <path d="M50 50 L50 6 A44 44 0 0 1 88 30 Z" fill="url(#sweep)" />
        </g>
        {list.map((p, i) => {
          const [x, y] = pos(p, i);
          const on = sel.has(p.placeId);
          const f = focus === p.placeId;
          return (
            <g key={p.placeId} onClick={() => onPick(p.placeId)} className="cursor-pointer">
              {(f || on) && <circle cx={x} cy={y} r={f ? 5.2 : 4.2} fill="none" stroke="#fff" strokeWidth=".5" opacity=".8" />}
              <circle cx={x} cy={y} r={p.score >= 70 ? 3.4 : 2.4} fill={heat(p.score)} stroke="#0b2342" strokeWidth=".5" />
              {p.score >= 70 && <text x={x} y={y + 1.1} textAnchor="middle" fontSize="2.6" fontWeight="800" fill="#fff">{p.score}</text>}
            </g>
          );
        })}
      </svg>
      <div className="absolute bottom-3 left-3 rounded-xl bg-white/95 px-3 py-2 text-slate-900 shadow-lg">
        <span className="text-2xl font-black">{list.filter((p) => p.badge).length}</span> <span className="text-xs font-semibold">precisam de um site</span>
      </div>
    </div>
  );
}

export function SiteRadar({ toast, onCreated }: { toast: Toast; onCreated: (batch: string) => void }) {
  const [niche, setNiche] = useState("barbearia");
  const [term, setTerm] = useState("");
  const [city, setCity] = useState("");
  const [list, setList] = useState<any[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [focus, setFocus] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [noKey, setNoKey] = useState(false);
  const n = NICHE_BY_ID[niche];

  async function scan(more = false) {
    setBusy(more ? "more" : "scan");
    try {
      const d = await places(term.trim() || n.label, city, more ? token ?? undefined : undefined);
      const all = more ? [...list, ...d.places.filter((p: any) => !list.some((x) => x.placeId === p.placeId))] : d.places;
      all.sort((a: any, b: any) => (b.score ?? 0) - (a.score ?? 0));
      setList(all); setToken(d.nextPageToken);
      setSel(new Set(all.filter((p: any) => p.badge && p.whatsapp && (p.score ?? 0) >= 60).slice(0, 10).map((p: any) => p.placeId)));
      setFocus(all[0]?.placeId ?? null);
      if (!d.places.length) toast("Nenhum negócio encontrado.", "bad");
    } catch (e) {
      const m = (e as Error).message;
      if (/places/i.test(m) && /configur|key|chave/i.test(m)) setNoKey(true); else toast(m, "bad");
    } finally { setBusy(""); }
  }
  async function create(ids: string[]) {
    const chosen = list.filter((p) => ids.includes(p.placeId));
    if (!chosen.length) return;
    setBusy("create");
    try {
      const r = await apiFetch<any>("/api/sites/import", { method: "POST", json: { places: chosen, cidade: city, niche, batch: `${n.label} em ${city}` } });
      toast(`${r.total} sites prontos e no ar ✅ – cada um com o nome e o link do negócio`);
      onCreated(r.batch);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  const f = list.find((p) => p.placeId === focus);
  const toggle = (id: string) => { const s = new Set(sel); if (s.has(id)) s.delete(id); else s.add(id); setSel(s); };

  return (
    <div className="space-y-4">
      <Card>
        <div className="grid gap-3 lg:grid-cols-[1.2fr_1fr_1fr_auto]">
          <div><Label>Ramo</Label><Select value={niche} onChange={(e) => setNiche(e.target.value)}>{NICHES.map((x) => <option key={x.id} value={x.id}>{x.emoji} {x.label}</option>)}</Select></div>
          <div><Label hint="opcional">Termo de busca</Label><Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder={`ex.: ${n.label.toLowerCase()}`} /></div>
          <div><Label>Cidade</Label><Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="ex.: Curitiba PR" onKeyDown={(e) => e.key === "Enter" && city.trim() && scan()} /></div>
          <div className="flex items-end"><Button onClick={() => scan()} loading={busy === "scan"} disabled={!city.trim()}><Radar className="h-4 w-4" /> Varrer cidade</Button></div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-[#1FBF73]/40 bg-[#1FBF73]/5 p-2 text-xs"><span className="flex-1">🗺️ <b>Novo:</b> capture empresas direto do Google Maps com a extensão grátis (telefone, fotos e prévia do site automática).</span><MapsTutorialVideo /><a href="/prospeccao?captar=google" className="font-bold text-accent underline">Baixar extensão</a></div>
        <p className="mt-2 text-xs text-muted">O radar varre a cidade no Google e ordena os negócios do ramo pela <b>nota de oportunidade</b>: sem site, só Instagram/Facebook, boa avaliação e WhatsApp para contato.</p>
        {noKey && (
          <div className="mt-3 rounded-xl border border-ok/40 bg-ok/10 p-3 text-sm">
            <p className="font-semibold">✅ Sem chave do Google? Use a extensão grátis do Google Maps:</p>
            <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-xs">
              <li>Instale a extensão (menu <b>Prospecção Google → Baixar extensão</b>). Se já instalou antes, baixe de novo: a versão nova pega o telefone.</li>
              <li>Clique no botão abaixo: abre o Google Maps já pesquisando <b>{term.trim() || n.label} em {city}</b>.</li>
              <li>Clique em <b>Capturar</b> no painel verde da extensão. Quem não tem site ganha a prévia e aparece aqui em <b>Clientes de Sites</b>.</li>
            </ol>
            <a href={`https://www.google.com/maps/search/${encodeURIComponent(`${term.trim() || n.label} em ${city}`)}`} target="_blank" rel="noreferrer"><Button className="mt-2"><MapPin className="h-4 w-4" /> Abrir no Google Maps</Button></a>
          </div>
        )}
      </Card>

      {list.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,420px)_1fr]">
          <div className="space-y-3">
            <RadarMap list={list} sel={sel} onPick={(id) => setFocus(id)} focus={focus} />
            {f && (
              <Card>
                <div className="flex items-center gap-3">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full border-4 text-lg font-black" style={{ borderColor: heat(f.score), color: heat(f.score) }}>{f.score}</span>
                  <div className="min-w-0"><b className="block">{f.score >= 80 ? "Oportunidade quente" : f.score >= 60 ? "Boa oportunidade" : "Oportunidade fria"}</b><div className="truncate text-xs text-muted">{f.name} · {f.category}</div></div>
                </div>
                <ul className="mt-3 space-y-1.5 text-sm">{(f.reasons ?? []).map((r: string) => <li key={r} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{r}</li>)}</ul>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={() => create([f.placeId])} loading={busy === "create"}><Sparkles className="h-3.5 w-3.5" /> Criar site</Button>
                  <Button size="sm" variant="ghost" onClick={() => toggle(f.placeId)}>{sel.has(f.placeId) ? "Tirar da remessa" : "+ Adicionar à remessa"}</Button>
                </div>
              </Card>
            )}
          </div>
          <Card>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <b>{list.length} encontrados</b><span className="text-xs text-muted">· ordenados por oportunidade</span>
              <button className="ml-auto text-xs text-accent hover:underline" onClick={() => setSel(new Set(list.filter((p) => p.badge && p.whatsapp).slice(0, 10).map((p) => p.placeId)))}>marcar os 10 melhores</button>
              <button className="text-xs text-muted hover:underline" onClick={() => setSel(new Set())}>limpar</button>
            </div>
            <div className="max-h-[560px] space-y-1.5 overflow-y-auto pr-1">
              {list.map((p) => (
                <div key={p.placeId} onClick={() => setFocus(p.placeId)} className={cn("flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 transition", focus === p.placeId ? "border-accent bg-accent/8" : "border-line hover:border-accent/40")}>
                  <input type="checkbox" checked={sel.has(p.placeId)} onClick={(e) => e.stopPropagation()} onChange={() => toggle(p.placeId)} disabled={!p.whatsapp} />
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/12 text-xs font-black text-accent">{initials(p.name)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2"><b className="truncate text-sm">{p.name}</b>{p.badge && <span className="shrink-0 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-600">⚠ {p.badge}</span>}</div>
                    <div className="flex items-center gap-1 truncate text-[11px] text-muted"><MapPin className="h-3 w-3 shrink-0" />{p.address}</div>
                    <div className="flex items-center gap-2 text-[11px] text-muted">{p.rating ? <span className="flex items-center gap-0.5"><Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />{p.rating.toLocaleString("pt-BR")} ({p.ratingCount})</span> : null}{p.phone && <span>{p.phone}</span>}</div>
                  </div>
                  <div className="text-right"><span className="text-lg font-black" style={{ color: heat(p.score) }}>{p.score}</span><span className="text-[10px] text-muted">/100</span></div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
              {token && <Button variant="ghost" onClick={() => scan(true)} loading={busy === "more"}><Search className="h-4 w-4" /> Buscar mais</Button>}
              <Button className="ml-auto" onClick={() => create([...sel])} loading={busy === "create"} disabled={!sel.size}><Rocket className="h-4 w-4" /> Criar {sel.size} sites de uma vez</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

// ================= Remessas =================
export function SiteBatches({ sites, toast, reload, onEdit, initialBatch }: { sites: any[]; toast: Toast; reload: () => void; onEdit: (s: any) => void; initialBatch?: string }) {
  const batches = useMemo(() => {
    const m = new Map<string, any[]>();
    for (const s of sites) { const b = s.batch || "Criados manualmente"; m.set(b, [...(m.get(b) ?? []), s]); }
    return [...m.entries()].sort((a, b) => Date.parse(b[1][0].createdAt) - Date.parse(a[1][0].createdAt));
  }, [sites]);
  const [cur, setCur] = useState(initialBatch || "");
  const [msg, setMsg] = useState<any>(null);
  const [busy, setBusy] = useState("");
  const [disp, setDisp] = useState(false);
  const [showMap, setShowMap] = useState(true);
  const [priceEdit, setPriceEdit] = useState<{ id: string; v: string } | null>(null);
  const active = batches.find(([b]) => b === cur) ?? batches[0];
  if (!active) return <Card><Empty>Nenhuma remessa ainda. Use o Radar para criar vários sites de uma vez.</Empty></Card>;
  const [name, list] = active;
  const sent = list.filter((s) => s.contactedAt).length;
  const toSend = list.filter((s) => (/^55[1-9]{2}9\d{8}$/.test(String(s.whatsapp ?? "").replace(/\D/g, "")) || Boolean((s.content as { waOk?: boolean } | null)?.waOk && s.whatsapp)) && !s.contactedAt && s.status !== "active").length;
  const open = list.filter((s) => s.status !== "active");
  const plat = list.some((s) => s.funnel === "plataforma");
  const inPlay = open.reduce((t, s) => t + (s.setup || 0), 0);
  const monthly = open.reduce((t, s) => t + (s.price || 0), 0);
  const money = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: v % 1 ? 2 : 0 });
  async function savePrice() {
    if (!priceEdit) return;
    try { await apiFetch(`/api/sites/${priceEdit.id}`, { method: "PATCH", json: { setupPrice: Number(priceEdit.v.replace(/\D/g, "")) || 0 } }); toast("Preço atualizado. O link de pagamento já usa o novo valor."); setPriceEdit(null); reload(); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  function copyPay(s: any) {
    navigator.clipboard?.writeText(s.payUrl).then(() => toast("Link de pagamento copiado.")).catch(() => window.prompt("Copie o link de pagamento:", s.payUrl));
  }
  async function dispatchAll() {
    setBusy("dispatch");
    try {
      const r = await apiFetch<any>("/api/sites/dispatch", { method: "POST", json: { batch: name === "Criados manualmente" ? "" : name } });
      toast(`🚀 Disparo iniciado para ${r.total} empresas. Acompanhe em Disparo WhatsApp → Campanhas.`); setDisp(false); reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }

  async function openWa(s: any) {
    window.open(`https://wa.me/${s.whatsapp}?text=${encodeURIComponent(msg?.text ?? s.preview)}`, "_blank");
    await apiFetch(`/api/sites/${s.id}`, { method: "POST", json: { action: "mark_contacted" } }).catch(() => null);
    toast("Marcado como contatado e enviado ao CRM ✅"); setMsg(null); reload();
  }
  async function sendApi(s: any) {
    setBusy(s.id);
    try { await apiFetch(`/api/sites/${s.id}`, { method: "POST", json: { action: "preview_send", text: msg?.text } }); toast("Prévia enviada pelo WhatsApp conectado ✅ (lead no CRM)"); setMsg(null); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {batches.map(([b, l]) => (
          <button key={b} onClick={() => setCur(b)} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold transition", b === name ? "border-transparent bg-accent text-on-accent shadow" : "border-line hover:border-accent/40")}>{b} <span className="opacity-70">({l.length})</span></button>
        ))}
      </div>
      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-accent/12 px-2 py-1 text-xs font-bold text-accent">Remessa</span><b>{name}</b>
          <span className="ml-auto text-xs text-muted"><b className="text-ink">{list.length}</b> sites prontos · <b className="text-ink">{sent}</b> contatados</span>
          <Button size="sm" onClick={() => setDisp(true)} disabled={!toSend}><Rocket className="h-3.5 w-3.5" /> Disparar para a remessa ({toSend})</Button>
        </div>
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-bg/40 p-3"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Negócios sem site</div><div className="text-2xl font-black">{open.length}</div></div>
          <div className="rounded-2xl border border-accent/30 bg-accent/10 p-3"><div className="text-[11px] font-bold uppercase tracking-wider text-accent">Em jogo nesta busca</div><div className="text-2xl font-black text-accent">{money(inPlay)}</div><div className="text-[11px] text-muted">soma das criações sugeridas</div></div>
          <div className="rounded-2xl border border-line bg-bg/40 p-3"><div className="text-[11px] font-bold uppercase tracking-wider text-muted">Recorrente possível</div><div className="text-2xl font-black">{money(monthly)}<span className="text-sm font-semibold text-muted">/mês</span></div></div>
        </div>
        <div className="mb-4">
          <button onClick={() => setShowMap(!showMap)} className="mb-2 text-xs font-semibold text-accent">{showMap ? "Esconder mapa" : "🗺️ Ver no mapa"}</button>
          {showMap && <SitesMap sites={list} onPick={(x) => window.open(x.url, "_blank")} />}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => (
            <div key={s.id} className="overflow-hidden rounded-2xl border border-line bg-panel transition hover:-translate-y-0.5 hover:shadow-xl">
              <a href={s.url} target="_blank" rel="noreferrer" className="relative block aspect-[16/9] overflow-hidden" style={{ background: `linear-gradient(135deg, ${s.content?.palette?.primary ?? s.color}, ${s.content?.palette?.secondary ?? "#0f172a"})` }}>
                {s.cover && <div className="absolute inset-0 bg-cover bg-center transition duration-500 hover:scale-105" style={{ backgroundImage: `url("${s.cover}")` }} />}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                <div className="absolute inset-x-3 bottom-3 text-white"><div className="font-serif text-lg leading-tight drop-shadow">{s.content?.headline}</div><div className="mt-0.5 text-[10px] uppercase tracking-widest opacity-80">{s.name}</div></div>
                <span className={cn("absolute right-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold", s.status === "active" ? "bg-green-500 text-white" : s.contactedAt ? "bg-sky-500 text-white" : "bg-white/90 text-slate-800")}>{s.status === "active" ? "Ativo" : s.contactedAt ? "Contatado" : "● Novo"}</span>
              </a>
              {s.status !== "active" && (
                <div className="flex items-center gap-2 border-b border-line px-2.5 py-2 text-xs">
                  {priceEdit?.id === s.id ? (
                    <>
                      <span className="text-muted">Criação R$</span>
                      <input autoFocus value={priceEdit?.v ?? ""} onChange={(e) => setPriceEdit({ id: s.id, v: e.target.value })} onKeyDown={(e) => e.key === "Enter" && savePrice()} className="w-20 rounded-md border border-line bg-bg px-2 py-1" inputMode="numeric" />
                      <Button size="sm" onClick={savePrice}><Check className="h-3 w-3" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => setPriceEdit(null)}><X className="h-3 w-3" /></Button>
                    </>
                  ) : (
                    <>
                      <button title="Alterar o preço da criação" onClick={() => setPriceEdit({ id: s.id, v: String(s.setup || 0) })} className="rounded-lg bg-accent/12 px-2 py-1 font-bold text-accent hover:bg-accent/20">{s.setup ? `${money(s.setup)} + ${money(s.price)}/mês` : `${money(s.price)}/mês`} ✎</button>
                      <span className="truncate text-[10px] text-muted">faixa {money(s.setupRange?.[0] ?? 0)}–{money(s.setupRange?.[1] ?? 0)}</span>
                      <button onClick={() => copyPay(s)} className="ml-auto shrink-0 font-semibold text-accent hover:underline">Link de pagamento</button>
                    </>
                  )}
                </div>
              )}
              <div className="flex items-center gap-1.5 p-2.5">
                <b className="min-w-0 flex-1 truncate text-sm">{s.name}</b>
                <Button size="sm" onClick={() => setMsg({ site: s, text: s.preview })} disabled={!s.whatsapp}><WhatsAppLogo className="h-3.5 w-3.5" /> WhatsApp</Button>
                <Button size="sm" variant="ghost" onClick={() => onEdit(s)}><Pencil className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Modal open={disp} onClose={() => setDisp(false)} title={<span className="flex items-center gap-2"><Rocket className="h-4 w-4" /> Disparo estratégico · {name}</span>}>
        <div className="space-y-3 text-sm">
          <p>Vamos chamar <b>{toSend} empresas</b> desta remessa pelo seu WhatsApp conectado, uma de cada vez, com intervalo de 45 a 120 segundos (proteção contra bloqueio) e cada mensagem escrita de um jeito diferente pela IA.</p>
          <div className="rounded-xl border border-line bg-bg/50 p-3 text-xs">
            <p className="font-semibold">Como a abordagem funciona ({plat ? "Funil Plataforma – CNPJ/CNAE" : "Funil Site – Google"}):</p>
            {plat ? (
              <ol className="mt-1 list-decimal space-y-1 pl-5">
                <li><b>1ª mensagem:</b> a IA se apresenta pela Scala AI e pergunta pelo proprietário: <i>"Bom dia! Tudo bem? Eu sou a Ana e falo da Scala AI, empresa de tecnologia. Falo com o João, proprietário da Empresa X?"</i></li>
                <li>Confirmado o dono: pede 5 minutos, explica a dor do atendimento no WhatsApp e apresenta a IA humanizada.</li>
                <li>Qualifica com SPIN (tamanho da equipe comercial, espaço para melhorar, quanto perde) e manda o <b>vídeo de 7 minutinhos</b> da página de vendas.</li>
                <li>Depois que fechar a plataforma, oferece o <b>site</b>: "vi que vocês ainda não têm site" e manda a prévia.</li>
              </ol>
            ) : (
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li><b>1ª mensagem não fala de site.</b> Só confirma se é o dono: <i>"Bom dia! Tudo bem? Falo com o João, da Barbearia X?"</i> (com o nome do dono quando a gente sabe; se forem dois sócios, pergunta pelos dois).</li>
              <li>Quando a pessoa responde, a <b>IA do seu WhatsApp</b> confirma se é o responsável. Se não for, pede o contato de quem decide.</li>
              <li>Com o responsável, a IA diz que analisou a empresa no Google e viu que não tem site, mostra o que isso custa e manda a <b>prévia pronta</b>.</li>
              <li>Depois que ele paga o site, a IA pergunta se uma <b>inteligência artificial humanizada</b> que atende 50, 100 ou mais pessoas ao mesmo tempo seria interessante e manda o <b>vídeo da plataforma</b> (só na Matriz).</li>
            </ol>
            )}
          </div>
          <p className="text-xs text-muted">Precisa ter um agente de IA ligado ao WhatsApp (Configurações → WhatsApp). Todos entram no CRM com a etiqueta "Prévia de site".</p>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setDisp(false)}>Cancelar</Button><Button onClick={dispatchAll} loading={busy === "dispatch"}><Rocket className="h-4 w-4" /> Disparar agora</Button></div>
        </div>
      </Modal>

      <Modal open={!!msg} onClose={() => setMsg(null)} title={<span className="flex items-center gap-2"><WhatsAppLogo className="h-4 w-4" /> Mensagem para {msg?.site?.name}</span>}>
        {msg && (
          <div className="grid gap-4 sm:grid-cols-[230px_1fr]">
            <div className="mx-auto w-[230px] rounded-[2rem] border-[6px] border-slate-900 bg-[#efe7dd] p-2 shadow-2xl">
              <div className="mb-2 flex items-center gap-2 rounded-t-2xl bg-[#075e54] px-2 py-1.5 text-white"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-[9px] font-bold">{initials(msg.site.name)}</span><span className="truncate text-[11px] font-semibold">{msg.site.name}</span></div>
              <div className="ml-auto w-[92%] overflow-hidden rounded-lg bg-[#d9fdd3] text-[10px] shadow">
                <div className="aspect-[16/9] bg-cover bg-center" style={{ backgroundImage: msg.site.cover ? `url("${msg.site.cover}")` : undefined, backgroundColor: msg.site.color }} />
                <div className="bg-black/5 px-2 py-1"><b className="block truncate">{msg.site.name}</b><span className="truncate text-[9px] text-slate-500">{msg.site.url.replace(/^https?:\/\//, "")}</span></div>
                <p className="whitespace-pre-wrap px-2 py-1.5 leading-snug text-slate-800">{msg.text}</p>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Mensagem (pode editar)</Label>
              <textarea value={msg.text} onChange={(e) => setMsg({ ...msg, text: e.target.value })} rows={8} className="w-full rounded-xl border border-line bg-bg/60 p-2.5 text-sm outline-none focus:border-accent/60" />
              <div className="flex flex-wrap gap-2">
                <Button variant="success" onClick={() => sendApi(msg.site)} loading={busy === msg.site.id}><Send className="h-4 w-4" /> Enviar agora pelo WhatsApp do painel</Button>
                <Button variant="ghost" onClick={() => openWa(msg.site)}><WhatsAppLogo className="h-4 w-4" /> Abrir no WhatsApp Web</Button>
                <a href={msg.site.url} target="_blank" rel="noreferrer"><Button variant="ghost"><ExternalLink className="h-4 w-4" /> Ver site</Button></a>
              </div>
              <p className="text-[11px] text-muted">Ao enviar, o dono entra no CRM (Novo Lead, etiqueta “Prévia de site”). Quando ele responder, a IA e você continuam a conversa por lá.</p>
              <button className="text-xs text-muted" onClick={() => setMsg(null)}><X className="inline h-3 w-3" /> fechar</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
