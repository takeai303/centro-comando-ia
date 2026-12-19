"use client";
import { useEffect, useRef, useState } from "react";
import { Plus, RefreshCw, ExternalLink, Pencil, Wallet, Send, Search, Trash2, Copy, Globe, Star, Sparkles, ImagePlus, Wand2, X, MessageSquareText, Rocket, Smartphone, LayoutTemplate, ShoppingCart } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Switch, Textarea, useApi, useToast } from "@/components/ui";
import { GooglePlacesSearch } from "@/components/GooglePlacesSearch";
import { SiteRadar, SiteBatches } from "@/components/SiteRadar";
import { WhatsAppLogo } from "@/components/BrandLogos";
import { NICHES, NICHE_BY_ID, SITE_FORMATS, guessNiche } from "@/lib/site-niches";
import { brl, cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
const STATUS: Record<string, { label: string; cls: string }> = {
  preview: { label: "Site no Ar - Prévia", cls: "bg-sky-500/15 text-sky-600" },
  pending: { label: "Aguardando Pagamento", cls: "bg-amber-500/15 text-amber-600" },
  active: { label: "Ativo", cls: "bg-green-500/15 text-green-600" },
  overdue: { label: "Inadimplente", cls: "bg-red-500/15 text-red-600" },
};
const FORMAT_ICON: Record<string, React.ElementType> = { site: LayoutTemplate, bio: Smartphone, vendas: ShoppingCart };

// Reduz a foto no navegador (máx. 1600px, JPEG) antes de enviar
async function fileToJpeg(file: File, max = 1600): Promise<string> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = url; });
  const r = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c.toDataURL("image/jpeg", 0.85);
}

function NichePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [q, setQ] = useState("");
  const list = NICHES.filter((n) => !q || n.label.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Buscar entre ${NICHES.length} ramos…`} className="mb-2" />
      <div className="grid max-h-56 grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((n) => (
          <button key={n.id} type="button" onClick={() => onChange(n.id)} className={cn("flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition", value === n.id ? "border-transparent text-white shadow-lg" : "border-line hover:border-accent/50")} style={value === n.id ? { background: `linear-gradient(135deg, ${n.palette.primary}, ${n.palette.secondary})` } : undefined}>
            <span className="text-lg">{n.emoji}</span><span className="leading-tight">{n.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function FormatPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {SITE_FORMATS.map((f) => {
        const I = FORMAT_ICON[f.id];
        return (
          <button key={f.id} type="button" onClick={() => onChange(f.id)} className={cn("rounded-2xl border p-3 text-left transition", value === f.id ? "border-accent bg-accent/10 ring-2 ring-accent/30" : "border-line hover:border-accent/40")}>
            <div className="flex items-center gap-2 font-bold"><I className="h-4 w-4 text-accent" />{f.label}</div>
            <p className="mt-1 text-[11px] leading-snug text-muted">{f.desc}</p>
            <span className={cn("mt-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-black", f.id === "site" ? "bg-accent/15 text-accent" : "bg-ok/15 text-ok")}>{f.priceLabel}</span>
          </button>
        );
      })}
    </div>
  );
}

const EMPTY_NEW = { name: "", niche: "barbearia", format: "site", contactName: "", phone: "", city: "", address: "", instagram: "", email: "", info: "", paymentLink: "", useAi: true };

// Prévia ao vivo do site: computador (1280 px) ou celular (390 px), em escala para caber no quadro
function SitePreview({ src, frame }: { src: string; frame: number }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(340);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const vw = device === "desktop" ? 1280 : 390, vh = device === "desktop" ? 800 : 844;
  const scale = Math.min(1, (w - (device === "mobile" ? 60 : 0)) / vw);
  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      <div className="flex items-center gap-2 border-b border-line px-3 py-1.5 text-xs">
        <b>Prévia ao vivo</b>
        <div className="ml-auto flex overflow-hidden rounded-lg border border-line">
          {(["desktop", "mobile"] as const).map((d) => <button key={d} onClick={() => setDevice(d)} className={`px-2 py-0.5 ${device === d ? "bg-accent/20 text-accent" : "text-muted"}`}>{d === "desktop" ? "Computador" : "Celular"}</button>)}
        </div>
        <a href={src} target="_blank" rel="noreferrer" className="text-accent">abrir ↗</a>
      </div>
      <div ref={box} className="relative flex justify-center overflow-hidden bg-black" style={{ height: Math.round(vh * scale) + (device === "mobile" ? 16 : 0) }}>
        <div className={device === "mobile" ? "mt-2 overflow-hidden rounded-[18px] ring-4 ring-black/80" : ""} style={{ width: vw * scale, height: vh * scale }}>
          <iframe key={`${frame}-${device}`} src={src} title="Prévia" style={{ width: vw, height: vh, maxWidth: "none", transform: `scale(${scale})`, transformOrigin: "top left", border: 0 }} />
        </div>
      </div>
    </div>
  );
}

export default function Page() {
  const [v, setV] = useState(0);
  const { data, loading, error } = useApi<any[]>(`/api/sites?v=${v}`);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"radar" | "remessas" | "clientes">("radar");
  const [batch, setBatch] = useState("");
  const [st, setSt] = useState("");
  const [google, setGoogle] = useState(false);
  const [create, setCreate] = useState<any>(null);
  const [edit, setEdit] = useState<any>(null);
  const [pay, setPay] = useState<any>(null);
  const [mass, setMass] = useState(false);
  const [aiText, setAiText] = useState("");
  const [busy, setBusy] = useState("");
  const [frame, setFrame] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadKind, setUploadKind] = useState<"hero" | "gallery" | "logo">("gallery");
  const { toast, node } = useToast();
  const reload = () => setV((x) => x + 1);
  const list = (data ?? []).filter((s) => (!st || s.status === st) && (!q || `${s.name} ${s.phone} ${s.email} ${s.city}`.toLowerCase().includes(q.toLowerCase())));
  const count = (k: string) => (data ?? []).filter((s) => s.status === k).length;
  const mrr = (data ?? []).filter((s) => s.status === "active").reduce((t, s) => t + (Number(s.price) || 0), 0);

  const toEdit = (s: any) => ({ ...s, hoursText: (s.hours ?? []).join("\n") });
  async function post(id: string, json: any) { return apiFetch<any>(`/api/sites/${id}`, { method: "POST", json }); }

  const massList = list.filter((s) => (/^55[1-9]{2}9\d{8}$/.test(String(s.whatsapp ?? "").replace(/\D/g, "")) || Boolean((s.content as { waOk?: boolean } | null)?.waOk && s.whatsapp)) && !s.contactedAt && s.status !== "active");
  async function massSend() {
    setBusy("mass");
    try {
      const r = await apiFetch<any>("/api/sites/dispatch", { method: "POST", json: { siteIds: massList.map((s) => s.id), withPreview: true } });
      toast(`🚀 Disparo iniciado para ${r.total} empresas. Acompanhe em Disparo WhatsApp → Campanhas.`); setMass(false); reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function act(s: any, action: string, msg: string) {
    setBusy(`${action}:${s.id}`);
    try { await post(s.id, { action }); toast(msg); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function copyStep2(s: any) {
    setBusy(`copy2:${s.id}`);
    try { const r = await post(s.id, { action: "step2_text" }); await navigator.clipboard.writeText(r.text); toast("Mensagem do Passo 2 copiada (site + link Asaas) ✅"); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function doCreate() {
    setBusy("create");
    try {
      const r = await apiFetch<any>("/api/sites", { method: "POST", json: create });
      toast(r.ai ? "Site criado com IA e publicado ✅" : "Site criado e publicado ✅ (modelo do nicho – cadastre a OpenAI para textos por IA)");
      setCreate(null); reload();
      setEdit(toEdit({ ...r, content: r.content }));
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function saveEdit(silent = false) {
    setBusy("edit");
    try {
      const r = await apiFetch<any>(`/api/sites/${edit.id}`, { method: "PATCH", json: { ...edit, hours: String(edit.hoursText ?? "").split("\n") } });
      if (!silent) toast("Site atualizado e publicado ✅");
      setEdit((e: any) => ({ ...e, ...r, content: e.content })); setFrame((x) => x + 1); reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  const [video, setVideo] = useState<{ status: string; progress?: number; url?: string }>({ status: "none" });
  useEffect(() => {
    if (video.status !== "pending" || !edit?.id) return;
    const t = setInterval(async () => {
      try { const r = await apiFetch<any>(`/api/sites/${edit.id}`, { method: "POST", json: { action: "ai_video_status" } }); setVideo(r); if (r.status === "ready") { toast("Vídeo 3D pronto e já no topo do site ✅"); setFrame((x) => x + 1); reload(); } }
      catch (e) { setVideo({ status: "none" }); toast((e as Error).message, "bad"); }
    }, 8000);
    return () => clearInterval(t);
  }, [video.status, edit?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setVideo({ status: edit?.content?.videoJob ? "pending" : "none" }); }, [edit?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  async function startVideo() {
    try { setVideo(await apiFetch<any>(`/api/sites/${edit.id}`, { method: "POST", json: { action: "ai_video" } })); toast("A IA começou a gerar o vídeo. Pode continuar usando o painel."); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  async function removeVideo() {
    try { await apiFetch<any>(`/api/sites/${edit.id}`, { method: "POST", json: { action: "ai_video_remove" } }); setVideo({ status: "none" }); setEdit({ ...edit, content: { ...edit.content, heroVideo: "" } }); setFrame((x) => x + 1); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  async function sendTo(mode: "preview" | "ai") {
    setBusy(`send_to:${mode}`);
    try {
      await apiFetch<any>(`/api/sites/${edit.id}`, { method: "POST", json: { action: "send_to", phone: edit.whatsapp, mode } });
      toast(mode === "preview" ? "Link da prévia enviado no WhatsApp ✅" : "A IA já começou a conversa no WhatsApp ✅");
      reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function aiEdit() {
    setBusy("ai");
    try {
      const r = await post(edit.id, { action: "ai_edit", instruction: aiText });
      toast("Alteração aplicada pela IA e já publicada ✅"); setAiText("");
      await refreshEdit(r.id);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function refreshEdit(id: string) {
    const all = await apiFetch<any[]>(`/api/sites?v=${Date.now()}`);
    const s = all.find((x) => x.id === id);
    if (s) setEdit(toEdit(s));
    setFrame((x) => x + 1); reload();
  }
  async function aiAction(action: string, extra: any = {}, msg = "Pronto ✅") {
    setBusy(action);
    try { await post(edit.id, { action, ...extra }); toast(msg); await refreshEdit(edit.id); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy("upload");
    try {
      for (const f of Array.from(files).slice(0, 8)) {
        const data = await fileToJpeg(f, uploadKind === "logo" ? 512 : 1600);
        await post(edit.id, { action: "upload", kind: uploadKind, data, mime: "image/jpeg" });
      }
      toast("Foto(s) adicionada(s) ✅"); await refreshEdit(edit.id);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); if (fileRef.current) fileRef.current.value = ""; }
  }
  async function genLink() {
    setBusy("pay");
    try {
      const payload = { siteId: pay.id, cpfCnpj: pay.document, email: pay.email };
      let r: any;
      const f = await fetch("/.netlify/functions/asaas-create-subscription", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), credentials: "include" }).catch(() => null);
      if (f && f.status !== 404) { r = await f.json().catch(() => ({})); if (!f.ok) throw new Error(r.error ?? `Erro ${f.status}`); }
      else r = await apiFetch("/api/sites/subscribe", { method: "POST", json: payload });
      setPay({ ...pay, invoiceUrl: r.invoiceUrl }); toast("Assinatura Asaas criada ✅"); reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function remove(s: any) {
    if (!confirm(`Excluir o site de "${s.name}"? O link deixa de funcionar.`)) return;
    await apiFetch(`/api/sites/${s.id}`, { method: "DELETE" }).catch((e) => toast((e as Error).message, "bad"));
    reload();
  }

  const c = edit?.content;
  const setC = (patch: any) => setEdit((e: any) => ({ ...e, content: { ...e.content, ...patch } }));
  const setSvc = (i: number, patch: any) => setC({ services: c.services.map((x: any, j: number) => (j === i ? { ...x, ...patch } : x)) });

  return (
    <>
      {node}
      <PageHeader title="Clientes de Sites" subtitle="Gerador de sites com IA (Site Completo, Link na Bio ou Página de Vendas). Crie manualmente ou importe do Google, envie em 2 passos e cobre pelo Asaas: Site Completo R$ 79,90/mês (sem taxa de criação), Página de Vendas R$ 47,00/mês ou Link na Bio R$ 27,00/mês."
        actions={<><Button variant="ghost" onClick={reload}><RefreshCw className="h-4 w-4" /></Button><Button variant="ghost" onClick={() => setGoogle(true)}><Search className="h-4 w-4" /> Buscar no Google</Button><Button onClick={() => setCreate({ ...EMPTY_NEW })}><Plus className="h-4 w-4" /> Criar Novo Site Manualmente</Button></>} />

      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="kpi-vivid kpi-green"><div className="text-sm font-medium opacity-90">Receita recorrente</div><div className="mt-1 text-3xl font-extrabold">{brl(mrr)}</div><div className="text-xs font-semibold opacity-90">{count("active")} sites ativos</div></div>
        <div className="kpi-vivid kpi-blue"><div className="text-sm font-medium opacity-90">Prévias no ar</div><div className="mt-1 text-3xl font-extrabold">{count("preview")}</div><div className="text-xs font-semibold opacity-90">prontas para oferecer</div></div>
        <div className="kpi-vivid kpi-orange"><div className="text-sm font-medium opacity-90">Aguardando pagamento</div><div className="mt-1 text-3xl font-extrabold">{count("pending")}</div><div className="text-xs font-semibold opacity-90">link Asaas enviado</div></div>
        <div className="kpi-vivid kpi-purple"><div className="text-sm font-medium opacity-90">Inadimplentes</div><div className="mt-1 text-3xl font-extrabold">{count("overdue")}</div><div className="text-xs font-semibold opacity-90">cobrança vencida</div></div>
      </div>

      <div className="mb-4 flex flex-wrap gap-1 rounded-2xl border border-line bg-panel p-1">
        {([["radar", "📡 Radar – achar quem não tem site"], ["remessas", "🗂️ Remessas – mandar para cada dono"], ["clientes", "👥 Todos os clientes & cobrança"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold transition", tab === k ? "bg-accent text-on-accent shadow" : "text-muted hover:text-ink")}>{l}</button>
        ))}
      </div>

      {tab === "radar" && <SiteRadar toast={toast} onCreated={(b) => { setBatch(b); reload(); setTab("remessas"); }} />}
      {tab === "remessas" && (data ? <SiteBatches key={batch} sites={data} toast={toast} reload={reload} onEdit={(x) => setEdit(toEdit(x))} initialBatch={batch} /> : <Loading />)}

      {tab === "clientes" && <Card>
        <div className="mb-3 flex flex-wrap gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome, telefone, e-mail, cidade…" className="max-w-sm" />
          <Select value={st} onChange={(e) => setSt(e.target.value)} className="w-56"><option value="">Todos os status</option>{Object.entries(STATUS).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</Select>
          <span className="ml-auto self-center text-xs text-muted">{list.length} clientes</span>
          <Button size="sm" variant="success" onClick={() => setMass(true)} disabled={!massList.length}><Rocket className="h-3.5 w-3.5" /> Disparar prévia em massa ({massList.length})</Button>
        </div>
        {mass && <div className="mb-3 space-y-2 rounded-2xl border border-ok/40 bg-ok/5 p-3 text-sm">
          <b>Disparar a prévia para {massList.length} empresa(s) desta lista</b>
          <p className="text-xs text-muted">Só vai para quem tem WhatsApp de celular (telefone fixo fica de fora), ainda não foi contatado e não está ativo. Cada uma recebe, com intervalo de 45 a 120 segundos (para o WhatsApp não bloquear):</p>
          <p className="whitespace-pre-line rounded-xl border border-line bg-bg/60 p-2 text-xs italic">{`Bom dia! Falo com o proprietário da ${massList[0]?.name ?? "Barbearia X"}? Vi a ${massList[0]?.name ?? "Barbearia X"} no Google e reparei que vocês ainda não têm site, então montei uma prévia exclusiva para vocês verem:\n${massList[0]?.url ?? "link da prévia"}\n\nJá funciona no celular, com botão de WhatsApp e mapa. Fiz sem compromisso: o que achou?`}</p>
          <p className="text-xs text-muted">Quando o dono responder, a IA do seu WhatsApp continua a conversa e todos entram no CRM com a etiqueta "Prévia de site". Acompanhe em Disparo WhatsApp → Campanhas.</p>
          <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => setMass(false)}>Cancelar</Button><Button size="sm" onClick={massSend} loading={busy === "mass"}><Rocket className="h-3.5 w-3.5" /> Disparar agora</Button></div>
        </div>}
        {loading && !data ? <Loading /> : error ? <ErrorBox error={error} /> : !list.length ? <Empty>Nenhum cliente ainda. Clique em “Criar Novo Site Manualmente” ou “Buscar no Google”.</Empty> : (
          <div className="space-y-3">
            {list.map((s) => {
              const n = NICHE_BY_ID[s.niche] ?? guessNiche(s.category ?? "");
              const F = FORMAT_ICON[s.format] ?? LayoutTemplate;
              return (
                <div key={s.id} className="rounded-2xl border border-line bg-panel p-3 transition hover:shadow-md">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl" style={{ background: `linear-gradient(135deg, ${s.content?.palette?.primary ?? s.color}, ${s.content?.palette?.secondary ?? "#0f172a"})` }}>
                      {s.images?.[0] ? <img src={s.images[0]} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-3xl">{n?.emoji ?? "⭐"}</span>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><b className="text-base">{s.name}</b><span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-bold", STATUS[s.status]?.cls)}>{s.status === "active" ? `Ativo - ${brl(s.price)}/mês` : STATUS[s.status]?.label ?? s.status}</span></div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                        <span className="flex items-center gap-1"><F className="h-3 w-3" />{SITE_FORMATS.find((f) => f.id === s.format)?.label}</span>·<span>{s.category || n?.label}</span>
                        {s.rating ? <>·<span className="flex items-center gap-0.5"><Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />{Number(s.rating).toLocaleString("pt-BR")}</span></> : null}
                        {s.phone && <>·<span>{s.phone}</span></>}{s.email && <>·<span>{s.email}</span></>}
                      </div>
                      <a href={s.url} target="_blank" rel="noreferrer" className="mt-0.5 flex items-center gap-1 text-xs text-accent hover:underline"><Globe className="h-3 w-3" />{s.url.replace(/^https?:\/\//, "")}</a>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <a href={s.url} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><ExternalLink className="h-3.5 w-3.5" /> Abrir Site</Button></a>
                      <Button size="sm" variant="ghost" onClick={() => setEdit(toEdit(s))}><Pencil className="h-3.5 w-3.5" /> Editar Site</Button>
                      <Button size="sm" variant="ghost" title="Assinatura com CPF/CNPJ" onClick={() => setPay({ id: s.id, name: s.name, document: s.document ?? "", email: s.email ?? "", invoiceUrl: s.invoiceUrl, price: s.price })}><Wallet className="h-3.5 w-3.5" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => remove(s)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2 border-t border-line pt-3 md:grid-cols-2">
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-sky-500/8 p-2">
                      <span className="mr-1 flex h-6 w-6 items-center justify-center rounded-full bg-sky-500 text-xs font-black text-white">1</span>
                      <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(s.step1); toast("Mensagem do Passo 1 copiada ✅"); }}><Copy className="h-3.5 w-3.5" /> Copiar Mensagem Passo 1 (Pedir Permissão)</Button>
                      <Button size="sm" variant="ghost" onClick={() => act(s, "step1", "Passo 1 enviado no WhatsApp ✅")} loading={busy === `step1:${s.id}`} disabled={!s.whatsapp}><WhatsAppLogo className="h-3.5 w-3.5" /> Enviar</Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-green-500/8 p-2">
                      <span className="mr-1 flex h-6 w-6 items-center justify-center rounded-full bg-green-600 text-xs font-black text-white">2</span>
                      <Button size="sm" onClick={() => act(s, "step2", "Site + link de ativação Asaas enviados no WhatsApp ✅")} loading={busy === `step2:${s.id}`} disabled={!s.whatsapp}><Rocket className="h-3.5 w-3.5" /> Enviar Link do Site + Ativação Asaas ({brl(s.price)}/mês)</Button>
                      <Button size="sm" variant="ghost" onClick={() => copyStep2(s)} loading={busy === `copy2:${s.id}`} title="Copiar mensagem do Passo 2"><Copy className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>}

      {/* ===== Criar novo site manualmente ===== */}
      <Modal open={!!create} onClose={() => setCreate(null)} title="+ Criar Novo Site Manualmente" wide>
        {create && (
          <div className="space-y-4">
            <div><Label>1. Ramo do negócio ({NICHES.length} nichos com design inteligente)</Label><NichePicker value={create.niche} onChange={(niche) => setCreate({ ...create, niche })} /></div>
            <div><Label>2. Formato de entrega</Label><FormatPicker value={create.format} onChange={(format) => setCreate({ ...create, format })} /></div>
            <div>
              <Label>3. Dados da empresa</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input value={create.name} onChange={(e) => setCreate({ ...create, name: e.target.value })} placeholder="Nome da empresa *" />
                <Input value={create.contactName} onChange={(e) => setCreate({ ...create, contactName: e.target.value })} placeholder="Nome do responsável (para a mensagem)" />
                <Input value={create.phone} onChange={(e) => setCreate({ ...create, phone: e.target.value })} placeholder="WhatsApp com DDD" />
                <Input value={create.city} onChange={(e) => setCreate({ ...create, city: e.target.value })} placeholder="Cidade" />
                <Input value={create.address} onChange={(e) => setCreate({ ...create, address: e.target.value })} placeholder="Endereço" className="sm:col-span-2" />
                <Input value={create.instagram} onChange={(e) => setCreate({ ...create, instagram: e.target.value })} placeholder="@instagram" />
                <Input value={create.paymentLink} onChange={(e) => setCreate({ ...create, paymentLink: e.target.value })} placeholder={create.format === "vendas" ? "Link do checkout do cliente *" : "Link de pagamento (opcional)"} />
              </div>
            </div>
            <div><Label hint="serviços, preços, diferenciais, público… quanto mais, melhor">4. Informações para a IA</Label><Textarea rows={3} value={create.info} onChange={(e) => setCreate({ ...create, info: e.target.value })} placeholder="Ex.: Barbearia premium com cerveja artesanal, corte R$ 50, barba R$ 40, atende com hora marcada, público jovem, estacionamento." /></div>
            <label className="flex items-start gap-3 rounded-xl border border-accent/30 bg-accent/5 p-3 text-sm"><Switch checked={create.useAi} onChange={(useAi) => setCreate({ ...create, useAi })} /><span><b className="flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-accent" /> Gerar textos com IA (gpt-4o-mini)</b><span className="text-xs text-muted">Headline, subtítulo, serviços com preço, depoimentos, FAQ, horários e paleta do nicho. Sem chave OpenAI, usa o modelo pronto do nicho.</span></span></label>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setCreate(null)}>Cancelar</Button><Button onClick={doCreate} loading={busy === "create"} disabled={!create.name.trim()}><Wand2 className="h-4 w-4" /> Gerar e publicar site</Button></div>
          </div>
        )}
      </Modal>

      {/* ===== Editar site ===== */}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={<span className="flex items-center gap-2"><Pencil className="h-4 w-4" /> Editar Site – {edit?.name}</span>} full>
        {edit && c && (
          <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
            <div className="space-y-4">
              <div className="rounded-2xl border-2 border-accent/40 bg-gradient-to-br from-accent/10 to-transparent p-3">
                <Label>✨ Pedir alteração por IA</Label>
                <Textarea rows={2} value={aiText} onChange={(e) => setAiText(e.target.value)} placeholder="Ex.: Mude a cor principal para dourado e adicione o serviço de harmonização facial por R$ 1.200" />
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" onClick={aiEdit} loading={busy === "ai"} disabled={!aiText.trim()}><Wand2 className="h-4 w-4" /> Aplicar e publicar</Button>
                  <Button size="sm" variant="ghost" onClick={() => aiAction("ai_regen", {}, "Textos regerados pela IA ✅")} loading={busy === "ai_regen"}><Sparkles className="h-4 w-4" /> Regerar todos os textos</Button>
                </div>
              </div>

              <div><Label>Formato</Label><FormatPicker value={edit.format} onChange={(format) => setEdit({ ...edit, format })} /></div>
              <div><Label>Ramo</Label><Select value={edit.niche || "outro"} onChange={(e) => setEdit({ ...edit, niche: e.target.value })}>{NICHES.map((n) => <option key={n.id} value={n.id}>{n.emoji} {n.label}</option>)}</Select></div>

              <div className="grid gap-2 sm:grid-cols-2">
                {[["name", "Nome"], ["whatsapp", "WhatsApp (com DDD)"], ["phone", "Telefone exibido"], ["instagram", "@instagram"], ["address", "Endereço"], ["city", "Cidade"], ["email", "E-mail"], ["document", "CPF/CNPJ"]].map(([k, l]) => (
                  <div key={k}><Label>{l}</Label><Input value={edit[k] ?? ""} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></div>
                ))}
                <div><Label>Responsável</Label><Input value={c.contactName} onChange={(e) => setC({ contactName: e.target.value })} /></div>
                <div><Label>Link de pagamento / checkout</Label><Input value={c.offer.checkoutUrl || edit.paymentLink || ""} onChange={(e) => setEdit({ ...edit, paymentLink: e.target.value, content: { ...c, offer: { ...c.offer, checkoutUrl: e.target.value } } })} /></div>
              </div>

              <div className="grid gap-2">
                <div><Label>Headline</Label><Input value={c.headline} onChange={(e) => setC({ headline: e.target.value })} /></div>
                <div><Label>Subtítulo</Label><Input value={c.subtitle} onChange={(e) => setC({ subtitle: e.target.value })} /></div>
                <div><Label>Sobre a empresa</Label><Textarea rows={3} value={c.about} onChange={(e) => setC({ about: e.target.value })} /></div>
                <div><Label>Texto do botão</Label><Input value={c.cta} onChange={(e) => setC({ cta: e.target.value })} /></div>
              </div>

              <div>
                <Label>Serviços / Tratamentos</Label>
                <div className="space-y-2">
                  {c.services.map((sv: any, i: number) => (
                    <div key={i} className="grid gap-1.5 rounded-xl border border-line p-2 sm:grid-cols-[1fr_1.4fr_110px_auto]">
                      <Input value={sv.name} onChange={(e) => setSvc(i, { name: e.target.value })} placeholder="Serviço" />
                      <Input value={sv.description} onChange={(e) => setSvc(i, { description: e.target.value })} placeholder="Descrição" />
                      <Input value={sv.price} onChange={(e) => setSvc(i, { price: e.target.value })} placeholder="R$ / Agendar" />
                      <Button size="sm" variant="ghost" onClick={() => setC({ services: c.services.filter((_: any, j: number) => j !== i) })}><X className="h-3.5 w-3.5" /></Button>
                    </div>
                  ))}
                  {c.services.length < 8 && <Button size="sm" variant="ghost" onClick={() => setC({ services: [...c.services, { name: "", description: "", price: "" }] })}><Plus className="h-3.5 w-3.5" /> Serviço</Button>}
                </div>
              </div>

              <div>
                <Label>Depoimentos</Label>
                <label className="mb-2 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-2 text-xs"><Switch checked={!!c.showTestimonials} onChange={(v) => setC({ showTestimonials: v })} /><span><b>Exibir depoimentos no site</b> — ative só com depoimentos reais de clientes (os gerados pela IA são apenas um rascunho para você substituir). A nota real do Google aparece automaticamente.</span></label>
                {c.testimonials.map((t: any, i: number) => (
                  <div key={i} className="mb-1.5 grid gap-1.5 sm:grid-cols-[160px_1fr]">
                    <Input value={t.name} onChange={(e) => setC({ testimonials: c.testimonials.map((x: any, j: number) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                    <Input value={t.text} onChange={(e) => setC({ testimonials: c.testimonials.map((x: any, j: number) => (j === i ? { ...x, text: e.target.value } : x)) })} />
                  </div>
                ))}
              </div>

              {edit.format === "vendas" && (
                <div className="rounded-2xl border border-line p-3">
                  <Label>Oferta (Página de Vendas)</Label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input value={c.offer.title} onChange={(e) => setC({ offer: { ...c.offer, title: e.target.value } })} placeholder="Título da oferta" className="sm:col-span-3" />
                    <Input value={c.offer.oldPrice} onChange={(e) => setC({ offer: { ...c.offer, oldPrice: e.target.value } })} placeholder="De (R$)" />
                    <Input value={c.offer.price} onChange={(e) => setC({ offer: { ...c.offer, price: e.target.value } })} placeholder="Por (R$)" />
                    <Input value={c.offer.cta} onChange={(e) => setC({ offer: { ...c.offer, cta: e.target.value } })} placeholder="Botão" />
                  </div>
                  <Label hint="um por linha">Benefícios</Label>
                  <Textarea rows={4} value={c.offer.benefits.join("\n")} onChange={(e) => setC({ offer: { ...c.offer, benefits: e.target.value.split("\n") } })} />
                  <Label>Garantia</Label><Input value={c.offer.guarantee} onChange={(e) => setC({ offer: { ...c.offer, guarantee: e.target.value } })} />
                </div>
              )}

              <div className="grid gap-2 sm:grid-cols-2">
                <div><Label hint="um dia por linha">Horário de funcionamento</Label><Textarea rows={4} value={edit.hoursText} onChange={(e) => setEdit({ ...edit, hoursText: e.target.value })} /></div>
                <div>
                  <Label>Paleta de cores</Label>
                  <div className="space-y-1.5">
                    {([["primary", "Principal"], ["secondary", "Fundo escuro"], ["accent", "Destaque"]] as const).map(([k, l]) => (
                      <label key={k} className="flex items-center gap-2 text-xs"><input type="color" value={c.palette[k]} onChange={(e) => { setC({ palette: { ...c.palette, [k]: e.target.value } }); if (k === "primary") setEdit((x: any) => ({ ...x, color: e.target.value, content: { ...x.content, palette: { ...x.content.palette, primary: e.target.value } } })); }} className="h-8 w-12 cursor-pointer rounded border border-line bg-transparent" />{l} <span className="font-mono text-muted">{c.palette[k]}</span></label>
                    ))}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <div><Label>Mensalidade</Label><Input type="number" step="0.01" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} /></div>
                    <div><Label>Status</Label><Select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>{Object.entries(STATUS).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</Select></div>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <div><Label>Visual do site</Label><Select value={edit.layout ?? ""} onChange={(e) => setEdit({ ...edit, layout: e.target.value })}><option value="">Premium (padrão)</option><option value="premium">Premium (fixo)</option><option value="classico">Clássico</option></Select></div>
                    <div><Label>Criação (R$, único)</Label><Input type="number" step="1" value={edit.setupPrice ?? edit.setup ?? 0} onChange={(e) => setEdit({ ...edit, setupPrice: e.target.value })} /></div>
                  </div>
                </div>
              </div>
            </div>

            {/* coluna direita: fotos + prévia */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-line p-3">
                <Label>Fotos do site</Label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(edit.images ?? []).map((u: string, i: number) => (
                    <div key={u} className="group relative aspect-square overflow-hidden rounded-lg">
                      <img src={u} alt="" className="h-full w-full object-cover" />
                      {i === 0 && <span className="absolute left-1 top-1 rounded bg-black/60 px-1 text-[9px] font-bold text-white">CAPA</span>}
                      <div className="absolute inset-0 flex items-center justify-center gap-1 bg-black/50 opacity-0 transition group-hover:opacity-100">
                        {i > 0 && <button title="Usar como capa" className="rounded bg-white/90 px-1.5 text-[10px] font-bold" onClick={() => setEdit({ ...edit, images: [u, ...edit.images.filter((x: string) => x !== u)] })}>Capa</button>}
                        <button title="Remover" className="rounded bg-red-500 px-1.5 text-[10px] font-bold text-white" onClick={() => setEdit({ ...edit, images: edit.images.filter((x: string) => x !== u) })}>✕</button>
                      </div>
                    </div>
                  ))}
                  {!edit.images?.length && <div className="col-span-3 rounded-lg border border-dashed border-line p-4 text-center text-xs text-muted">Sem fotos: o site usa o visual do nicho.</div>}
                </div>
                {edit.logoUrl && <div className="mt-2 flex items-center gap-2 text-xs"><img src={edit.logoUrl} alt="" className="h-9 w-9 rounded-lg object-cover" /> Logo <button className="text-bad" onClick={() => setEdit({ ...edit, logoUrl: "" })}>remover</button></div>}
                <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Button size="sm" variant="ghost" loading={busy === "upload" && uploadKind !== "logo"} onClick={() => { setUploadKind(edit.images?.length ? "gallery" : "hero"); fileRef.current?.click(); }}><ImagePlus className="h-3.5 w-3.5" /> Enviar fotos</Button>
                  <Button size="sm" variant="ghost" loading={busy === "upload" && uploadKind === "logo"} onClick={() => { setUploadKind("logo"); fileRef.current?.click(); }}><ImagePlus className="h-3.5 w-3.5" /> Logo</Button>
                  <Button size="sm" onClick={() => aiAction("ai_photo", {}, "Foto profissional gerada pela IA ✅")} loading={busy === "ai_photo"}><Sparkles className="h-3.5 w-3.5" /> Gerar foto com IA</Button>
                </div>
                <p className="mt-1 text-[10px] text-muted">A foto com IA leva ~15 s. Clique em Salvar depois de mudar capa/remover.</p>
                <div className="mt-3 rounded-xl border border-accent/30 bg-accent/5 p-2.5">
                  <Label>Vídeo 3D do topo (IA)</Label>
                  <p className="text-[11px] text-muted">A IA cria um vídeo de 8 s do produto em movimento (ex.: pizza com queijo derretendo, hambúrguer com ingredientes voando) e coloca no topo do site.</p>
                  {(edit.content?.heroVideo || video.url) && <video src={video.url || edit.content?.heroVideo} autoPlay loop muted playsInline className="mt-2 aspect-video w-full rounded-lg bg-black object-cover" />}
                  {video.status === "pending" && <p className="mt-1 flex items-center gap-1 text-[11px] text-accent"><Sparkles className="h-3 w-3 animate-pulse" /> Gerando o vídeo… {video.progress ? `${video.progress}%` : ""} (leva de 1 a 4 minutos)</p>}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Button size="sm" onClick={startVideo} loading={video.status === "pending"}><Sparkles className="h-3.5 w-3.5" /> {edit.content?.heroVideo || video.url ? "Gerar outro vídeo" : "Gerar vídeo 3D com IA"}</Button>
                    {(edit.content?.heroVideo || video.url) && <Button size="sm" variant="ghost" onClick={removeVideo}><X className="h-3.5 w-3.5" /> Tirar vídeo</Button>}
                  </div>
                </div>
              </div>

              <SitePreview src={`/s/${edit.slug}`} frame={frame} />
              <Button className="w-full" onClick={() => saveEdit()} loading={busy === "edit"}><Send className="h-4 w-4" /> Salvar e publicar</Button>
              <div className="rounded-2xl border border-ok/40 bg-ok/5 p-3">
                <Label>Enviar para o WhatsApp do cliente</Label>
                <Input value={edit.whatsapp ?? ""} onChange={(e) => setEdit({ ...edit, whatsapp: e.target.value })} placeholder="71 99999-9999" />
                <div className="mt-2 grid gap-1.5">
                  <Button size="sm" variant="success" loading={busy === "send_to:preview"} onClick={() => sendTo("preview")}><Send className="h-3.5 w-3.5" /> Mandar o link da prévia agora</Button>
                  <Button size="sm" variant="ghost" loading={busy === "send_to:ai"} onClick={() => sendTo("ai")}><Sparkles className="h-3.5 w-3.5" /> IA aborda primeiro (pergunta pelo dono)</Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={google} onClose={() => setGoogle(false)} title="Google Meu Negócio – empresas sem site" wide>
        <GooglePlacesSearch toast={toast} onImported={() => { reload(); }} />
      </Modal>

      <Modal open={!!pay} onClose={() => setPay(null)} title={`Assinatura Asaas ${brl(pay?.price ?? 79.9)}/mês – ${pay?.name ?? ""}`}>
        {pay && (
          <div className="space-y-3">
            <p className="text-sm text-muted">Opcional: cria a assinatura já no nome do cliente (precisa de CPF/CNPJ e e-mail). Sem esses dados, use o botão do Passo 2, que gera um link recorrente onde o próprio cliente preenche tudo.</p>
            <div><Label>CPF ou CNPJ do cliente</Label><Input value={pay.document} onChange={(e) => setPay({ ...pay, document: e.target.value })} /></div>
            <div><Label>E-mail do cliente</Label><Input type="email" value={pay.email} onChange={(e) => setPay({ ...pay, email: e.target.value })} /></div>
            {pay.invoiceUrl && (
              <div className="rounded-xl border border-accent/40 bg-accent/8 p-3 text-sm">
                <a href={pay.invoiceUrl} target="_blank" rel="noreferrer" className="break-all text-accent">{pay.invoiceUrl}</a>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(pay.invoiceUrl); toast("Link copiado."); }}><Copy className="h-3.5 w-3.5" /> Copiar</Button>
                  <Button size="sm" onClick={() => act({ id: pay.id }, "send_invoice", "Link enviado no WhatsApp ✅")} loading={busy === `send_invoice:${pay.id}`}><MessageSquareText className="h-3.5 w-3.5" /> Enviar no WhatsApp</Button>
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setPay(null)}>Fechar</Button><Button onClick={genLink} loading={busy === "pay"} disabled={!pay.document.trim() || !pay.email.trim()}><Wallet className="h-4 w-4" /> Gerar assinatura</Button></div>
          </div>
        )}
      </Modal>
    </>
  );
}
