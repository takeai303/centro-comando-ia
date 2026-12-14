"use client";
// Gestor de Tráfego IA: comando → plano da campanha (editável) → cria na Meta PAUSADA → "Pode publicar".
import { useEffect, useRef, useState } from "react";
import { BetaNotice, useMetaBeta } from "./BetaNotice";
import { Rocket, Sparkles, Send, PauseCircle, PlayCircle, ExternalLink, Trash2, ImagePlus, Wand2, Video, Loader2 } from "lucide-react";
import { apiFetch, Badge, Button, Card, ErrorBox, Input, Label, Select, Textarea } from "@/components/ui";
import { brl } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
const EXAMPLES = [
  "Campanha de mensagens no WhatsApp para a minha clínica de estética em Campinas, mulheres de 25 a 55 anos, R$ 30 por dia, divulgando avaliação gratuita de harmonização facial",
  "Campanha de cadastros (formulário) para curso de inglês online, Brasil todo, 18 a 40 anos, R$ 50 por dia",
  "Campanha de tráfego para o meu site de delivery de marmitas em Salvador, raio de 10 km, R$ 20 por dia",
];
const OBJ: Record<string, string> = { mensagens: "Mensagens (WhatsApp / Direct / Messenger)", trafego: "Tráfego para site ou link", leads: "Cadastros (formulário na Meta)" };

export function AdsCreator({ accountName }: { accountName?: string }) {
  const [cmd, setCmd] = useState("");
  const [plan, setPlan] = useState<any>(null);
  const [busy, setBusy] = useState<"" | "plan" | "create" | string>("");
  const [err, setErr] = useState("");
  const [drafts, setDrafts] = useState<any[]>([]);
  const [ok, setOk] = useState("");
  const msgRef = useRef<HTMLDivElement>(null);
  const showMsg = () => setTimeout(() => msgRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  const [pages, setPages] = useState<{ id: string; name: string; ig: string; atual: boolean }[]>([]);
  useEffect(() => { if (plan && !pages.length) apiFetch<{ pages: any[] }>("/api/meta-ads/create", { method: "POST", json: { action: "pages" } }).then((r) => setPages(r.pages)).catch(() => {}); }, [plan, pages.length]);
  const load = () => apiFetch<{ drafts: any[] }>("/api/meta-ads/create").then((r) => setDrafts(r.drafts)).catch(() => {});
  useEffect(() => { load(); }, []);

  async function makePlan(text = cmd) {
    setBusy("plan"); setErr("");
    try { setPlan((await apiFetch<{ plan: any }>("/api/meta-ads/create", { method: "POST", json: { action: "plan", command: text } })).plan); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  }
  async function create() {
    setBusy("create"); setErr("");
    setOk("");
    try { const r = await apiFetch<{ draft: any }>("/api/meta-ads/create", { method: "POST", json: { action: "create", plan } }); setPlan(null); setCmd(""); setOk(`Campanha "${r.draft?.name}" criada na Meta, PAUSADA (não gasta nada). Ela aparece logo abaixo em "Campanhas criadas pela IA". Para ir ao ar, clique em "Pode publicar".`); await load(); showMsg(); }
    catch (e) { setErr((e as Error).message); showMsg(); } finally { setBusy(""); }
  }
  async function publish(id: string, active: boolean) {
    if (active && !confirm("Publicar esta campanha? Ela começa a rodar e a gastar a verba diária na Meta.")) return;
    setBusy(id); setErr("");
    try { await apiFetch("/api/meta-ads/publish", { method: "POST", json: { campaignId: id, active } }); load(); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  }
  async function remove(id: string, name: string) {
    if (!confirm(`Apagar a campanha "${name}" na Meta? Não dá para desfazer.`)) return;
    setBusy(id); setErr("");
    try { await apiFetch("/api/meta-ads/delete", { method: "POST", json: { scope: "one", campaignId: id } }); load(); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  }
  async function removeAll() {
    if (!confirm("Apagar TODAS as campanhas criadas pelo painel na Meta? Não dá para desfazer.")) return;
    setBusy("all"); setErr("");
    try { await apiFetch("/api/meta-ads/delete", { method: "POST", json: { scope: "created" } }); load(); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  }
  // Imagem do anúncio: gerar com a IA (para ver antes) ou enviar uma imagem própria
  async function genImage(i: number) {
    setBusy(`img${i}`); setErr("");
    try { const r = await apiFetch<{ image: string; note?: string }>("/api/meta-ads/create", { method: "POST", json: { action: "image", prompt: plan.anuncios[i].prompt_imagem } }); set(`anuncios.${i}.imagem`, r.image); if (r.note) setOk(r.note); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  }
  // Vídeo do anúncio: enviar um vídeo próprio (em partes) ou usar um Reel da biblioteca
  const [reels, setReels] = useState<{ id: string; title: string; videoUrl: string }[]>([]);
  const beta = useMetaBeta();
  useEffect(() => { apiFetch<{ reels: any[] }>("/api/meta-ads/video").then((r) => setReels(r.reels)).catch(() => {}); }, []);
  async function uploadVideo(i: number, f?: File) {
    if (!f) return;
    if (f.size > 100 * 1024 * 1024) { setErr("Vídeo muito grande (máximo 100 MB)."); return; }
    setBusy(`vid${i}`); setErr("");
    try {
      const CH = 2 * 1024 * 1024; const parts = Math.max(1, Math.ceil(f.size / CH));
      const { mid } = await apiFetch<{ mid: string }>("/api/meta-ads/video", { method: "POST", json: { name: f.name, mime: f.type || "video/mp4", size: f.size } });
      for (let k = 0; k < parts; k++) {
        const data = await new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = bad; r.readAsDataURL(f.slice(k * CH, (k + 1) * CH)); });
        await apiFetch("/api/meta-ads/video", { method: "PUT", json: { mid, idx: k, data } });
        setOk(`Enviando vídeo do anúncio ${i + 1}: ${Math.round(((k + 1) / parts) * 100)}%`);
      }
      const r = await apiFetch<{ url: string }>("/api/meta-ads/video", { method: "PATCH", json: { mid, chunks: parts } });
      set(`anuncios.${i}.video_url`, r.url); set(`anuncios.${i}.imagem`, undefined); setOk(`Vídeo do anúncio ${i + 1} pronto.`);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  }
  function upload(i: number, f?: File) {
    if (!f) return;
    const img = new Image(); const url = URL.createObjectURL(f);
    img.onload = () => {
      const k = Math.min(1, 1080 / Math.max(img.width, img.height)); const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      set(`anuncios.${i}.imagem`, c.toDataURL("image/jpeg", 0.9)); URL.revokeObjectURL(url);
    };
    img.src = url;
  }
  const set = (path: string, v: any) => setPlan((p: any) => { const n = structuredClone(p); const ks = path.split("."); let o = n; ks.slice(0, -1).forEach((k) => (o = o[k])); o[ks[ks.length - 1]] = v; return n; });

  return (
    <Card title="Gestor de Tráfego IA · criar campanha por comando" icon={<Rocket className="h-4 w-4" />}>
      <p className="mb-2 text-xs text-muted">Diga o que quer anunciar. A IA monta a campanha completa (objetivo, público, verba, textos e imagens) e cria na conta <b>{accountName || "selecionada"}</b> <b>pausada</b>. Ela só começa a rodar quando você clicar em <b>Pode publicar</b>.</p>
      <Textarea rows={3} value={cmd} onChange={(e) => setCmd(e.target.value)} placeholder={EXAMPLES[0]} />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button onClick={() => makePlan()} loading={busy === "plan"}><Sparkles className="h-4 w-4" /> Montar a campanha</Button>
        {EXAMPLES.slice(1).map((x) => <button key={x} onClick={() => { setCmd(x); makePlan(x); }} disabled={!!busy} className="rounded-full border border-line px-3 py-1 text-[11px] hover:border-accent/50">{x.slice(0, 60)}…</button>)}
      </div>
      {err && !plan && <div className="mt-3"><ErrorBox error={err} /></div>}

      {plan && (
        <div className="mt-4 space-y-3 rounded-2xl border border-accent/40 bg-accent/5 p-4">
          <div className="flex flex-wrap items-center gap-2"><b className="flex-1">Plano da campanha</b><Badge tone="warn">Revise antes de criar</Badge></div>
          <div className="grid gap-2 md:grid-cols-3">
            <div><Label>Nome</Label><Input value={plan.nome_campanha} onChange={(e) => set("nome_campanha", e.target.value)} /></div>
            <div><Label>Objetivo</Label><Select value={plan.objetivo} onChange={(e) => set("objetivo", e.target.value)}>{Object.entries(OBJ).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></div>
            {pages.length > 0 && <div className="md:col-span-3"><Label>Página que vai anunciar</Label><Select value={plan.pagina_id ?? pages.find((x) => x.atual)?.id ?? pages[0].id} onChange={(e) => set("pagina_id", e.target.value)}>{pages.map((x) => <option key={x.id} value={x.id}>{x.name}{x.ig ? ` · Instagram @${x.ig}` : ""}</option>)}</Select></div>}
            <div><Label>Verba por dia (R$)</Label><Input type="number" value={plan.orcamento_diario} onChange={(e) => set("orcamento_diario", Number(e.target.value))} /></div>
            {plan.objetivo === "mensagens" && <div><Label>Onde a conversa acontece</Label><Select value={plan.destino_mensagens ?? "whatsapp"} onChange={(e) => set("destino_mensagens", e.target.value)}><option value="whatsapp">WhatsApp</option><option value="instagram">Instagram Direct</option><option value="messenger">Messenger</option></Select></div>}
            {plan.objetivo === "mensagens" && (plan.destino_mensagens ?? "whatsapp") === "whatsapp" && <div><Label>WhatsApp (com DDD)</Label><Input value={plan.whatsapp ?? ""} onChange={(e) => set("whatsapp", e.target.value)} placeholder="Usa o número conectado se ficar vazio" /></div>}
            {plan.objetivo === "trafego" && <div className="md:col-span-2"><Label>Link de destino</Label><Input value={plan.link ?? ""} onChange={(e) => set("link", e.target.value)} placeholder="https://seusite.com.br" /></div>}
          </div>
          <div className="grid gap-2 md:grid-cols-4">
            <div className="md:col-span-2"><Label>Cidades</Label><Input value={plan.publico.cidades.join(", ")} onChange={(e) => set("publico.cidades", e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} placeholder="Vazio = Brasil todo" /></div>
            <div><Label>Raio (km)</Label><Input type="number" value={plan.publico.raio_km} onChange={(e) => set("publico.raio_km", Number(e.target.value))} /></div>
            <div><Label>Gênero</Label><Select value={plan.publico.generos} onChange={(e) => set("publico.generos", e.target.value)}><option value="todos">Todos</option><option value="mulheres">Mulheres</option><option value="homens">Homens</option></Select></div>
            <div><Label>Idade mínima</Label><Input type="number" value={plan.publico.idade_min} onChange={(e) => set("publico.idade_min", Number(e.target.value))} /></div>
            <div><Label>Idade máxima</Label><Input type="number" value={plan.publico.idade_max} onChange={(e) => set("publico.idade_max", Number(e.target.value))} /></div>
            <div className="md:col-span-2"><Label>Interesses</Label><Input value={plan.publico.interesses.join(", ")} onChange={(e) => set("publico.interesses", e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} /></div>
          </div>
          <div className="space-y-2">
            {plan.anuncios.map((a: any, i: number) => (
              <div key={i} className="rounded-xl border border-line bg-panel p-3">
                <div className="grid gap-2 md:grid-cols-3">
                  <div><Label>Anúncio {i + 1} · título</Label><Input value={a.titulo} onChange={(e) => set(`anuncios.${i}.titulo`, e.target.value)} /></div>
                  <div><Label>Descrição</Label><Input value={a.descricao} onChange={(e) => set(`anuncios.${i}.descricao`, e.target.value)} /></div>
                  <div className="flex items-end justify-end"><button onClick={() => setPlan((p: any) => ({ ...p, anuncios: p.anuncios.filter((_: any, j: number) => j !== i) }))} className="p-2 text-muted hover:text-bad" title="Remover anúncio"><Trash2 className="h-4 w-4" /></button></div>
                  <div className="md:col-span-3"><Label>Texto principal</Label><Textarea rows={3} value={a.texto_principal} onChange={(e) => set(`anuncios.${i}.texto_principal`, e.target.value)} /></div>
                  <div className="md:col-span-3"><Label>{a.video_url ? "Vídeo do anúncio" : "Imagem ou vídeo do anúncio"}</Label>
                    <div className="flex flex-wrap items-start gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {a.video_url ? <video src={`${a.video_url}#t=1`} muted playsInline className="h-24 w-24 rounded-xl border border-line bg-black object-cover" /> : a.imagem ? <img src={a.imagem} alt="" className="h-24 w-24 rounded-xl border border-line object-cover" /> : <div className="flex h-24 w-24 items-center justify-center rounded-xl border border-dashed border-line text-center text-[10px] text-muted">a IA cria ao gerar</div>}
                      <div className="min-w-0 flex-1 space-y-2">
                        <Input value={a.prompt_imagem} onChange={(e) => set(`anuncios.${i}.prompt_imagem`, e.target.value)} placeholder="Descreva a foto que a IA vai criar" />
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="ghost" onClick={() => genImage(i)} loading={busy === `img${i}`}><Wand2 className="h-3.5 w-3.5" /> {a.imagem ? "Gerar outra" : "Gerar imagem agora"}</Button>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold hover:border-accent/50"><ImagePlus className="h-3.5 w-3.5" /> Enviar minha imagem<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => upload(i, e.target.files?.[0])} /></label>
                          {a.imagem && <button onClick={() => set(`anuncios.${i}.imagem`, undefined)} className="text-xs text-muted hover:text-bad">remover imagem</button>}
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold hover:border-accent/50">{busy === `vid${i}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Video className="h-3.5 w-3.5" />} Enviar meu vídeo<input type="file" accept="video/mp4,video/quicktime" className="hidden" disabled={busy === `vid${i}`} onChange={(e) => uploadVideo(i, e.target.files?.[0])} /></label>
                          {reels.length > 0 && <select value="" onChange={(e) => { const r = reels.find((x) => x.id === e.target.value); if (r) { set(`anuncios.${i}.video_url`, r.videoUrl); set(`anuncios.${i}.imagem`, undefined); } }} className="rounded-lg border border-line bg-panel px-2 py-1.5 text-xs"><option value="">Usar um Reel da biblioteca…</option>{reels.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select>}
                          {a.video_url && <button onClick={() => set(`anuncios.${i}.video_url`, undefined)} className="text-xs text-muted hover:text-bad">remover vídeo</button>}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {plan.observacoes && <p className="whitespace-pre-line rounded-xl bg-panel-2 p-3 text-xs"><b>Dicas do gestor: </b>{plan.observacoes}</p>}
          {err && <div ref={msgRef} className="rounded-xl ring-2 ring-bad/40"><ErrorBox error={`Não criou: ${err}`} /></div>}
          <div className="flex flex-wrap items-center gap-2">
            <BetaNotice beta={beta} what="Criar campanhas na Meta pelo painel" />
            <Button onClick={create} loading={busy === "create"} disabled={beta.meta}><Send className="h-4 w-4" /> {beta.meta ? "Beta · em liberação pela Meta" : busy === "create" ? "Criando na Meta (gerando as imagens)..." : "Criar na Meta (pausada)"}</Button>
            <Button variant="ghost" onClick={() => setPlan(null)}>Descartar</Button>
            <span className="text-[11px] text-muted">Leva de 1 a 3 minutos. Nada roda e nada é cobrado até você publicar.</span>
          </div>
        </div>
      )}

      {ok && <div ref={plan ? undefined : msgRef} className="mt-4 rounded-xl border border-ok/40 bg-ok/10 p-3 text-sm font-semibold text-ok">✅ {ok}</div>}
      {drafts.length > 0 && (
        <div className="mt-5">
          <div className="flex items-center justify-between gap-2"><b className="text-sm">Campanhas criadas pela IA</b><Button size="sm" variant="ghost" loading={busy === "all"} onClick={removeAll} className="text-bad"><Trash2 className="h-3.5 w-3.5" /> Apagar todas</Button></div>
          <div className="mt-2 divide-y divide-line rounded-xl border border-line">
            {drafts.map((d) => (
              <div key={d.campaignId} className="flex flex-wrap items-center gap-2 p-3 text-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {d.preview ? <img src={d.preview} alt="" className="h-10 w-10 rounded-lg object-cover" /> : null}
                <span className="min-w-0 flex-1"><b className="block truncate">{d.name}</b><span className="text-[11px] text-muted">{OBJ[d.objective]} · {brl(d.budget)}/dia · {d.adIds.length} anúncio(s) · {new Date(d.at).toLocaleString("pt-BR")}</span></span>
                <Badge tone={d.status === "ACTIVE" ? "ok" : "warn"}>{d.status === "ACTIVE" ? "No ar" : "Pausada, aguardando você"}</Badge>
                <a href={`https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${String(d.account).replace("act_", "")}&selected_campaign_ids=${d.campaignId}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs"><ExternalLink className="h-3 w-3" /> Ver na Meta</a>
                {d.status === "ACTIVE"
                  ? <Button size="sm" variant="ghost" onClick={() => publish(d.campaignId, false)} loading={busy === d.campaignId}><PauseCircle className="h-3.5 w-3.5" /> Pausar</Button>
                  : <Button size="sm" onClick={() => publish(d.campaignId, true)} loading={busy === d.campaignId}><PlayCircle className="h-3.5 w-3.5" /> Pode publicar</Button>}
                <Button size="sm" variant="ghost" onClick={() => remove(d.campaignId, d.name)} loading={busy === d.campaignId} className="text-bad"><Trash2 className="h-3.5 w-3.5" /> Apagar</Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
