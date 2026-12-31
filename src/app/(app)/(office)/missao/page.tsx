"use client";
/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
// Missão do Time: você dá o objetivo, o Atlas (Gerente do Time) escala os especialistas e o Thiago dá nota em cada etapa
import { useEffect, useState } from "react";
import { Rocket, Check, Loader2, AlertTriangle, ExternalLink, Trash2, RotateCcw, Copy, ClipboardList, ThumbsUp, ThumbsDown } from "lucide-react";
import { AdCard, ProductRefCard } from "@/components/AdCard";
import { PageHeader } from "@/components/PageHeader";
import { AgentFace } from "@/components/AgentFace";
import { IgPostModal } from "@/components/IgPostModal";
import { apiFetch, Button, Card, Textarea } from "@/components/ui";
import { cn } from "@/lib/format";

const FACE: Record<string, string> = { radar: "estrategista", produto: "dev", vitrine: "contabil", copy: "copywriter", pagina: "dev", funil: "estrategista", criativos: "socialmedia", campanha: "trafego", final: "estrategista" };
const NAME: Record<string, string> = { estrategista: "Thiago", dev: "Pedro", contabil: "Marcos", copywriter: "Lucas", socialmedia: "Bia", trafego: "Rafael" };
const IDEAS = ["Quero vender um produto digital barato (até R$ 47) do zero", "Quero um produto para donos de pet vender no Instagram", "Quero um mini curso para quem quer começar a vender pelo WhatsApp"];

// Ficha do Negócio: as 5 perguntas do Thiago, respondidas uma vez só. O time inteiro usa as respostas.
function Ficha({ onReady }: { onReady: (ok: boolean) => void }) {
  const [qs, setQs] = useState<any[]>([]); const [v, setV] = useState<Record<string, string>>({});
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  useEffect(() => { apiFetch<any>("/api/ficha").then((r) => { setQs(r.questions); setV({ ...(r.profile ?? {}), phone: r.phone ?? "" }); const ok = (r.profile?.vende ?? "").length >= 5; setOpen(!ok); onReady(ok); }).catch(() => {}); }, [onReady]);
  const save = async () => { setBusy(true); setMsg(""); try { await apiFetch("/api/ficha", { method: "POST", json: v }); setOpen(false); onReady(true); setMsg("Ficha salva. O time inteiro já usa essas respostas."); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); } };
  const ok = (v.vende ?? "").length >= 5;
  return (
    <Card title="Ficha do Negócio · 5 perguntas do Thiago" icon={<ClipboardList className="h-4 w-4" />} actions={ok && !open ? <button onClick={() => setOpen(true)} className="text-xs text-accent underline">Editar</button> : null}>
      {!open ? (
        <div className="text-sm"><p className="text-muted">Respondida uma vez só. Lucas, Bia, Pedro, Rafael, Nando, Carla e Vitor usam estas respostas em tudo que fazem.</p><p className="mt-1"><b>Você vende:</b> {v.vende}</p><p className="mt-1"><b>WhatsApp das aprovações:</b> {v.phone || <span className="text-bad">falta informar (clique em Editar)</span>}</p>{msg && <p className="mt-1 text-xs text-ok">{msg}</p>}</div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-3"><AgentFace name="Thiago" avatarUrl="face:4" realSrc="/api/public/face/spec-estrategista" size={40} badge={false} /><p className="text-sm">Antes de o time começar, eu preciso conhecer o seu negócio. Responda uma vez só e todo mundo trabalha em cima disso.</p></div>
          {qs.map((q, i) => (
            <label key={q.key} className="block text-sm"><b>{i + 1}. {q.label}</b>
              <Textarea rows={2} value={v[q.key] ?? ""} onChange={(e) => setV({ ...v, [q.key]: e.target.value })} placeholder={q.hint} className="mt-1" />
            </label>
          ))}
          <label className="block text-sm"><b>WhatsApp que recebe o trabalho do time</b> <span className="text-xs text-muted">com 55 e DDD. É por ele que você aprova (responda SIM) e recebe tudo pronto.</span>
            <input value={v.phone ?? ""} onChange={(e) => setV({ ...v, phone: e.target.value })} placeholder="5571999999999" className="mt-1 w-full rounded-xl border border-line bg-panel px-3 py-2" />
          </label>
          <div className="flex items-center gap-3"><Button onClick={save} loading={busy} disabled={(v.vende ?? "").trim().length < 5}>Salvar a ficha</Button>{msg && <span className="text-xs text-bad">{msg}</span>}</div>
        </div>
      )}
    </Card>
  );
}

// Referências reais que o Nando garimpou: tudo aqui mesmo (vídeo/imagem, copy inteira, sinais de anúncio quente e vendas)
function Refs({ refs, used }: { refs: any[]; used?: number[] }) {
  const [all, setAll] = useState(false);
  if (!refs?.length) return null;
  const ads = refs.map((r, i) => ({ r, n: i + 1 })).filter((x) => x.r.fonte?.includes("Meta"));
  const prods = refs.map((r, i) => ({ r, n: i + 1 })).filter((x) => !x.r.fonte?.includes("Meta"));
  const sortU = (l: { r: any; n: number }[]) => [...l].sort((a, b) => Number(used?.includes(b.n) ?? 0) - Number(used?.includes(a.n) ?? 0));
  const show = (l: { r: any; n: number }[]) => (all ? sortU(l) : sortU(l).slice(0, 6));
  return (
    <div className="mt-3 space-y-3">
      {ads.length > 0 && <div><p className="mb-2 text-xs font-bold">📣 {ads.length} anúncios ativos que o Nando espionou {used?.length ? <span className="font-normal text-muted">(os destacados embasam a escolha do Thiago)</span> : null}</p>
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{show(ads).map(({ r, n }) => <div key={n}><span className="mb-1 block text-[10px] font-bold text-muted">[{n}]</span><AdCard r={r} searchId={r.sid} index={r.idx} highlight={used?.includes(n)} /></div>)}</div></div>}
      {prods.length > 0 && <div><p className="mb-2 text-xs font-bold">🛒 {prods.length} produtos que mais vendem</p>
        <div className="grid gap-2 md:grid-cols-2">{show(prods).map(({ r, n }) => <div key={n}><span className="mb-1 block text-[10px] font-bold text-muted">[{n}]</span><ProductRefCard r={r} highlight={used?.includes(n)} /></div>)}</div></div>}
      {(ads.length > 6 || prods.length > 6) && <button onClick={() => setAll((x) => !x)} className="text-xs text-accent underline">{all ? "Mostrar menos" : "Mostrar todas as referências"}</button>}
    </div>
  );
}

// Por que esta oportunidade é a campeã: provas tiradas das referências reais
function Why({ op }: { op: any }) {
  return (
    <div className="mt-2 space-y-1 text-xs">
      <p><b>Para:</b> {op.publico}</p>
      {op.dor && <p><b>Dor:</b> {op.dor}</p>}
      <p><b>Promessa:</b> {op.promessa}</p>
      <p><b>Por que é campeã:</b> {op.por_que}</p>
      {op.provas?.length > 0 && <ul className="mt-1 space-y-0.5 rounded-lg bg-ok/10 p-2">{op.provas.map((x: string, i: number) => <li key={i}>✅ {x}</li>)}</ul>}
      {op.como_vender && <p className="rounded-lg bg-accent/10 p-2"><b>Como vender:</b> {op.como_vender}</p>}
    </div>
  );
}

// Ver o produto / a página aqui mesmo, sem sair do painel
function Preview({ url }: { url: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2">
      <button onClick={() => setOpen((x) => !x)} className="inline-flex items-center gap-1 rounded-lg border border-accent/50 bg-accent/5 px-2.5 py-1 text-xs font-bold text-accent">{open ? "Fechar a visualização" : "👀 Ver aqui no painel"}</button>
      {open && <div className="mt-2 overflow-hidden rounded-2xl border border-line bg-white"><iframe src={url.includes("/f/") ? `${url}${url.includes("?") ? "&" : "?"}preview=1` : url} title="Visualização" className="h-[680px] w-full" /></div>}
    </div>
  );
}

// Rejeitar e comentar qualquer etapa (o time refaz ela e as seguintes)
function Redo({ onRedo, radar }: { onRedo: (t: string) => void; radar?: boolean }) {
  const [open, setOpen] = useState(false); const [t, setT] = useState("");
  if (!open) return <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1 rounded-lg border border-bad/40 px-2.5 py-1 text-xs text-bad"><ThumbsDown className="h-3.5 w-3.5" /> {radar ? "Nenhuma serve" : "Rejeitar e comentar"}</button>;
  return (
    <div className="mt-2 w-full rounded-xl border border-bad/30 bg-bad/5 p-3 text-xs">
      <b>{radar ? "O que você quer no lugar?" : "O que ficou ruim?"}</b>
      <p className="text-muted">{radar ? "O Nando garimpa de novo seguindo o seu comentário." : "O especialista refaz esta etapa seguindo o seu comentário. As etapas seguintes são refeitas também, porque dependem desta."}</p>
      <div className="mt-2 flex gap-2"><input value={t} onChange={(e) => setT(e.target.value)} placeholder={radar ? "Ex.: quero algo para mulheres acima de 40, com receitas" : "Ex.: a página está feia, quero mais moderna, com mockup do e-book e prova"} className="min-w-0 flex-1 rounded-lg border border-line bg-panel px-2 py-1.5" /><Button size="sm" onClick={() => { onRedo(t); setOpen(false); setT(""); }} disabled={t.trim().length < 3}>Refazer</Button></div>
    </div>
  );
}

function Review({ onApprove, onAdjust }: { onApprove: () => void; onAdjust: (t: string) => void }) {
  const [t, setT] = useState(""); const [adj, setAdj] = useState(false);
  return (
    <div className="mt-3 rounded-xl border border-accent/40 bg-accent/5 p-3 text-xs">
      <b className="text-sm">A aprovação é sua</b>
      <p className="mt-0.5 text-muted">Abra e veja a entrega abaixo. Aprovando, o time segue. Rejeitando, o especialista refaz seguindo o seu comentário.</p>
      <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" onClick={onApprove}><ThumbsUp className="h-3.5 w-3.5" /> Aprovar</Button><Button size="sm" variant="ghost" onClick={() => setAdj((x) => !x)}><ThumbsDown className="h-3.5 w-3.5" /> Rejeitar e comentar</Button></div>
      {adj && <div className="mt-2 flex gap-2"><input value={t} onChange={(e) => setT(e.target.value)} placeholder="O que ficou ruim? Ex.: a página está feia, quero mais moderna e com mockup do produto" className="min-w-0 flex-1 rounded-lg border border-line bg-panel px-2 py-1.5" /><Button size="sm" onClick={() => onAdjust(t)} disabled={t.trim().length < 3}>Refazer</Button></div>}
    </div>
  );
}

export default function Page() {
  const [steps, setSteps] = useState<any[]>([]);
  const [list, setList] = useState<any[]>([]);
  const [sel, setSel] = useState<string>("");
  const [ficha, setFicha] = useState(false);
  const [mode, setMode] = useState<"existente" | "novo">("existente");
  const [prods, setProds] = useState<any[]>([]);
  const [own, setOwn] = useState<any>({ productId: "", nome: "", preco: "", descricao: "", link: "", checkout: "" });
  useEffect(() => { apiFetch<any>("/api/products").then((r) => setProds(Array.isArray(r) ? r : r.products ?? r.list ?? [])).catch(() => {}); }, []);
  const [goal, setGoal] = useState(""); const [ck, setCk] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [igItem, setIgItem] = useState<{ imageId: string; image: string; brief: string } | null>(null); const [okMsg, setOkMsg] = useState("");
  const igToast = (t: string, tone?: "ok" | "bad") => { if (tone === "bad") { setErr(t); setOkMsg(""); } else { setOkMsg(t); setErr(""); } };
  const load = () => apiFetch<any>("/api/missions").then((r) => { setSteps(r.steps); setList(r.missions); setSel((s) => s || r.missions[0]?.id || ""); }).catch((e) => setErr(e.message));
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, []);
  const m = list.find((x) => x.id === sel);
  const start = async () => { setBusy(true); setErr(""); try { const r = await apiFetch<any>("/api/missions", { method: "POST", json: mode === "existente" ? { goal, own } : { goal } }); setGoal(""); setSel(r.id); load(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const act = async (json: any) => { try { await apiFetch(`/api/missions/${m.id}`, { method: "POST", json }); load(); } catch (e) { setErr((e as Error).message); } };
  const del = async (id: string) => { await apiFetch(`/api/missions/${id}`, { method: "DELETE" }).catch(() => {}); setSel(""); load(); };

  return (
    <div className="space-y-4">
      <PageHeader title="Missão do Time" subtitle="Você responde a ficha uma vez só e diz o objetivo. O time trabalha ligado, um usando o trabalho do outro: Nando garimpa as oportunidades, Pedro cria o produto, o produto entra na vitrine com o checkout da sua plataforma, Lucas escreve a copy, Pedro monta a página, Thiago monta o funil (vendas, checkout, oferta extra e mais barata), Bia faz os criativos e Rafael monta a campanha. Você só aprova." />
      <Ficha onReady={setFicha} />
      <Card title="Nova missão" icon={<Rocket className="h-4 w-4" />}>
        <div className="mb-3 flex gap-2">
          <button onClick={() => setMode("existente")} className={cn("flex-1 rounded-xl border px-3 py-2 text-sm font-bold", mode === "existente" ? "border-accent bg-accent/10 text-accent" : "border-line")}>Já tenho o produto</button>
          <button onClick={() => setMode("novo")} className={cn("flex-1 rounded-xl border px-3 py-2 text-sm font-bold", mode === "novo" ? "border-accent bg-accent/10 text-accent" : "border-line")}>Criar um produto novo</button>
        </div>
        {mode === "existente" ? (
          <div className="space-y-2 text-sm">
            {prods.length > 0 && <label className="block"><b>Escolha o produto da sua Vitrine</b>
              <select value={own.productId} onChange={(e) => setOwn({ ...own, productId: e.target.value })} className="mt-1 w-full rounded-xl border border-line bg-panel px-3 py-2"><option value="">Não está na Vitrine (vou descrever abaixo)</option>{prods.map((p: any) => <option key={p.id} value={p.id}>{p.name} · R$ {Number(p.price).toFixed(2).replace(".", ",")}</option>)}</select></label>}
            {!own.productId && <>
              <div className="grid gap-2 md:grid-cols-[1fr_140px]"><input value={own.nome} onChange={(e) => setOwn({ ...own, nome: e.target.value })} placeholder="Nome do produto" className="rounded-xl border border-line bg-panel px-3 py-2" /><input value={own.preco} onChange={(e) => setOwn({ ...own, preco: e.target.value })} placeholder="Preço (R$)" className="rounded-xl border border-line bg-panel px-3 py-2" /></div>
              <Textarea rows={3} value={own.descricao} onChange={(e) => setOwn({ ...own, descricao: e.target.value })} placeholder="O que o produto entrega, para quem é, diferenciais, bônus, garantia..." />
              <div className="grid gap-2 md:grid-cols-2"><input value={own.link} onChange={(e) => setOwn({ ...own, link: e.target.value })} placeholder="Link do produto ou da página atual (opcional)" className="rounded-xl border border-line bg-panel px-3 py-2" /><input value={own.checkout} onChange={(e) => setOwn({ ...own, checkout: e.target.value })} placeholder="Link do checkout (Kiwify, Hotmart...)" className="rounded-xl border border-line bg-panel px-3 py-2" /></div>
            </>}
            <Textarea rows={2} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="O que você quer que o time faça? Ex.: Quero vender mais pelo Instagram para donos de pequenas empresas, com página nova, funil e campanha" />
          </div>
        ) : (<>
          <Textarea rows={2} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Ex.: Quero vender um e-book de R$ 27 para mães que querem organizar a rotina dos filhos" />
          <div className="mt-2 flex flex-wrap gap-1.5">{IDEAS.map((x) => <button key={x} onClick={() => setGoal(x)} className="rounded-full border border-line px-2.5 py-1 text-xs hover:border-accent/50">{x}</button>)}</div>
        </>)}
        <div className="mt-3 flex items-center gap-3"><Button onClick={start} loading={busy} disabled={goal.trim().length < 8 || !ficha}><Rocket className="h-4 w-4" /> Começar a missão</Button><span className="text-xs text-muted">Cada etapa leva alguns minutos. O time te manda tudo no WhatsApp: você escolhe (1, 2 ou 3), aprova (SIM), pede ajuste (AJUSTE: ...) e liga a campanha (LIGAR) por lá mesmo.</span></div>
        {err && <p className="mt-2 text-sm text-bad">{err}</p>}
        {okMsg && <p className="mt-2 text-sm text-ok">{okMsg}</p>}
        <IgPostModal item={igItem} onClose={() => setIgItem(null)} toast={igToast} />
      </Card>

      {list.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <div className="space-y-2">
            {list.map((x) => (
              <button key={x.id} onClick={() => setSel(x.id)} className={cn("w-full rounded-2xl border p-3 text-left text-sm", sel === x.id ? "border-accent bg-accent/10" : "border-line bg-panel")}>
                <b className="line-clamp-2">{x.goal}</b>
                <span className="mt-1 block text-xs text-muted">{{ queued: "Na fila", running: "Trabalhando...", awaiting: x.data?.waitCheckout ? "Esperando o link do checkout" : x.data?.review ? "Esperando sua aprovação" : "Esperando você escolher", done: "Concluída ✅", error: "Parou com erro" }[x.status as string]} · etapa {Math.min(x.step + 1, steps.length)}/{steps.length}</span>
              </button>
            ))}
          </div>
          {m && (
            <Card title={m.goal} actions={<button onClick={() => del(m.id)} title="Apagar" className="text-muted hover:text-bad"><Trash2 className="h-4 w-4" /></button>}>
              <div className="mb-4 h-2 overflow-hidden rounded-full bg-panel-2"><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(Object.keys(m.data?.steps ?? {}).length / steps.length) * 100}%` }} /></div>
              <div className="space-y-3">
                {steps.map((s, i) => {
                  const o = m.data?.steps?.[s.key];
                  const active = i === m.step && ["queued", "running"].includes(m.status);
                  const sp = FACE[s.key];
                  return (
                    <div key={s.key} className={cn("rounded-2xl border p-3", o?.status === "done" ? "border-ok/30" : o?.status === "error" ? "border-bad/40" : active ? "border-accent/50 bg-accent/5" : "border-line opacity-60")}>
                      <div className="flex items-center gap-3">
                        <AgentFace name={NAME[sp] ?? s.agent} avatarUrl="face:4" realSrc={`/api/public/face/spec-${sp}`} size={40} badge={false} />
                        <div className="min-w-0 flex-1"><b className="text-sm">{m.data?.mode === "existente" ? ({ radar: "Espiona os concorrentes e faz o raio-x do seu produto", produto: "Usa o seu produto (não cria outro)" } as Record<string, string>)[s.key] ?? s.title : s.title}</b><span className="block text-xs text-muted">{s.agent}</span></div>
                        {o?.nota != null && <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", o.nota >= 7 ? "bg-ok/15 text-ok" : "bg-amber-500/15 text-amber-600")}>Thiago: {o.nota}/10</span>}
                        {o?.status === "done" ? <Check className="h-5 w-5 text-ok" /> : o?.status === "error" ? <AlertTriangle className="h-5 w-5 text-bad" /> : active ? <Loader2 className="h-5 w-5 animate-spin text-accent" /> : null}
                      </div>
                      {active && m.data?.doing && <p className="mt-2 flex items-center gap-2 text-xs text-accent"><Loader2 className="h-3.5 w-3.5 animate-spin" /> {m.data.doing}</p>}
                      {s.key === "radar" && m.data?.mode === "existente" && m.data?.opps?.[0] && <div className="mt-2 rounded-xl border border-line p-3"><b className="text-sm">Raio-x do {m.data.opps[0].nome}</b><Why op={m.data.opps[0]} /></div>}
                      {s.key === "radar" && m.data?.mode !== "existente" && m.data?.chosen != null && m.data?.opps?.[m.data.chosen] && m.status !== "awaiting" && <div className="mt-2 rounded-xl border border-accent/40 p-3"><b className="text-sm">Escolhida: {m.data.opps[m.data.chosen].nome} · R$ {m.data.opps[m.data.chosen].preco}</b><Why op={m.data.opps[m.data.chosen]} /></div>}
                      {s.key === "radar" && o?.status === "done" && !m.data?.refs?.length && <p className="mt-2 rounded-lg bg-amber-500/10 p-2 text-xs text-amber-700">⚠️ O Nando não encontrou anúncios ativos nem produtos com esses termos agora. A sugestão acima foi feita sem referências reais: use "Rejeitar e comentar" e diga outros termos do seu nicho para ele pesquisar de novo.</p>}
                      {s.key === "radar" && <Refs refs={m.data?.refs} used={m.data?.chosen != null ? m.data?.opps?.[m.data.chosen]?.refs : m.data?.opps?.flatMap((x: any) => x.refs ?? [])} />}
                      {s.key === "radar" && m.status === "awaiting" && m.data?.opps && m.data?.mode !== "existente" && (
                        <div className="mt-3 grid gap-2 xl:grid-cols-3">
                          {m.data.opps.map((op: any, k: number) => (
                            <div key={k} className="rounded-xl border border-line p-3 text-xs">
                              <div className="flex items-center justify-between"><b className="text-sm">{op.nome}</b><span className="rounded bg-accent px-1.5 font-bold text-white">{op.nota}/10</span></div>
                              <p className="mt-1 text-muted">{op.formato} · R$ {op.preco}</p>
                              <Why op={op} />
                              {op.refs?.length > 0 && <p className="mt-1 text-[10px] text-accent">Baseada nas referências {op.refs.map((n: number) => `[${n}]`).join(" ")}</p>}
                              <Button size="sm" className="mt-2 w-full" onClick={() => act({ index: k })}>Aprovar esta</Button>
                            </div>
                          ))}
                        </div>
                      )}
                      {s.key === "vitrine" && m.status === "awaiting" && m.data?.waitCheckout && (
                        <div className="mt-3 rounded-xl border border-accent/40 bg-accent/5 p-3 text-xs">
                          <p>O produto está pronto. Cadastre ele na sua plataforma de vendas (Kiwify, Hotmart, Ticto, Eduzz, Monetizze ou a que você usa) e cole aqui o link do checkout:</p>
                          <div className="mt-2 flex gap-2"><input value={ck} onChange={(e) => setCk(e.target.value)} placeholder="https://pay.kiwify.com.br/..." className="min-w-0 flex-1 rounded-lg border border-line bg-panel px-2 py-1.5" /><Button size="sm" onClick={() => act({ checkout: ck })} disabled={!ck.trim()}>Usar este link</Button></div>
                          <button onClick={() => act({ internal: true })} className="mt-2 text-accent underline">Prefiro usar o checkout do painel</button>
                        </div>
                      )}
                      {m.status === "awaiting" && m.data?.review === s.key && <>{o?.nota != null && o.nota < 7 && <p className="mt-2 rounded-lg bg-amber-500/10 p-2 text-xs text-amber-700">⚠️ O Thiago não aprovou esta entrega ({o.nota}/10). Veja o motivo abaixo e peça um ajuste se concordar.</p>}<Review onApprove={() => act({ approve: true })} onAdjust={(t) => act({ adjust: t })} /></>}
                      {o?.text && s.key !== "radar" && <details className="mt-2 text-sm"><summary className="cursor-pointer text-xs text-accent">Ver a entrega</summary><div className="group relative mt-2 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl bg-panel-2 p-3 text-xs">{o.text}<button onClick={() => navigator.clipboard.writeText(o.text)} className="absolute right-2 top-2 rounded-full border border-line bg-panel p-1"><Copy className="h-3 w-3" /></button></div></details>}
                      {s.key === "radar" && o?.text && !m.data?.opps?.length && <p className="mt-2 whitespace-pre-wrap text-xs text-muted">{o.text}</p>}
                      {o?.motivo && <p className="mt-1 text-xs text-muted">🧭 {o.motivo}</p>}
                      {o?.preview && <Preview url={o.preview} />}
                      {o?.images?.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{o.images.map((u: string, ix: number) => (
                        <div key={u} className="flex flex-col items-center gap-1">
                          <a href={u} target="_blank" rel="noreferrer"><img src={u} alt="" className="h-28 w-28 rounded-xl object-cover" /></a>
                          {/* criativos: as imagens vêm em pares (feed 4:5, story 9:16); o feed pode ir direto para o Instagram */}
                          {s.key === "criativos" && ix % 2 === 0 && <button onClick={() => { const ad = m.data?.ads?.[ix / 2]; setIgItem({ imageId: u.split("/").pop()!, image: u, brief: ad ? `${ad.titulo}\n${ad.texto}` : (m.goal || "") }); }} className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-fuchsia-500 to-orange-400 px-2 py-1 text-[11px] font-bold text-white">📸 Postar no Instagram</button>}
                          {s.key === "criativos" && ix % 2 === 1 && <span className="text-[10px] text-muted">Stories</span>}
                        </div>
                      ))}</div>}
                      {o?.video && <div className="mt-3"><div className="mb-1 text-xs font-semibold text-slate-500">🎬 Anúncio em vídeo (Reels/Stories)</div><video src={o.video} controls playsInline preload="metadata" className="h-[420px] w-auto max-w-full rounded-xl bg-black" /><a href={o.video} download className="mt-1 block text-xs text-violet-600 underline">Baixar o vídeo</a></div>}
                      <div className="mt-2 flex flex-wrap gap-2">
                        {o?.link && <a href={o.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-xs font-bold text-white"><ExternalLink className="h-3.5 w-3.5" /> Abrir</a>}
                        {(o?.links ?? []).filter((l: any) => l.url !== o?.link).map((l: any) => <a key={l.url} href={l.url} target={l.url.startsWith("/") ? undefined : "_blank"} rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs">{l.label}</a>)}
                      </div>
                      {o?.status === "error" && <Button size="sm" variant="ghost" className="mt-2" onClick={() => act({ retry: true })}><RotateCcw className="h-3.5 w-3.5" /> Tentar de novo</Button>}
                      {s.key !== "final" && !["queued", "running"].includes(m.status) && (o?.status === "done" || (s.key === "radar" && m.data?.opps)) && !(m.status === "awaiting" && m.data?.review === s.key) && <div className="mt-2"><Redo radar={s.key === "radar" && m.status === "awaiting"} onRedo={(t) => act({ redo: s.key, note: t })} /></div>}
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
