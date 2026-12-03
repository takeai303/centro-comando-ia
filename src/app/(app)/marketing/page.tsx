"use client";
import { useState } from "react";
import Link from "next/link";
import { Sparkles, ImageIcon, Rocket, BarChart3, History, Instagram, Pause, RotateCcw } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, BarChart, Button, Card, Empty, ErrorBox, Input, Label, Loading, Select, Stat, Textarea, useApi, useToast } from "@/components/ui";
import { brl, num, dateTimeBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */

const CTAS = ["LEARN_MORE", "SHOP_NOW", "SIGN_UP", "CONTACT_US", "GET_QUOTE", "SUBSCRIBE", "DOWNLOAD"];

function Agent({ onPublished, toast }: { onPublished: () => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const [brief, setBrief] = useState({ product: "", goal: "Gerar vendas pelo site", offer: "", audienceHint: "", dailyBudget: 30, link: "" });
  const [plan, setPlan] = useState<any>(null);
  const [imageId, setImageId] = useState<string | null>(null);
  const [step, setStep] = useState<"plan" | "image" | "publish" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run<T>(s: typeof step, fn: () => Promise<T>) {
    setStep(s);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setStep(null);
    }
  }

  const genPlan = () => run("plan", async () => {
    const r = await apiFetch<{ plan: any }>("/api/marketing/plan", { method: "POST", json: brief });
    setPlan(r.plan);
    setImageId(null);
  });
  const genImage = () => run("image", async () => {
    const r = await apiFetch<{ imageId: string }>("/api/marketing/image", { method: "POST", json: { prompt: plan.imagePrompt } });
    setImageId(r.imageId);
  });
  const publish = () => run("publish", async () => {
    await apiFetch("/api/marketing/publish", { method: "POST", json: { plan, brief, imageId } });
    toast("Campanha criada PAUSADA na Meta e enviada para 'Para Aprovar'.");
    setPlan(null);
    setImageId(null);
    onPublished();
  });

  const setCopy = (k: string, v: string) => setPlan({ ...plan, copy: { ...plan.copy, [k]: v } });
  const setAud = (k: string, v: any) => setPlan({ ...plan, audience: { ...plan.audience, [k]: v } });

  return (
    <Card title="Agente de Tráfego Pago" icon={<Sparkles className="h-4 w-4" />}>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="md:col-span-2"><Label>Produto / serviço</Label><Textarea rows={2} value={brief.product} onChange={(e) => setBrief({ ...brief, product: e.target.value })} placeholder="Ex.: Curso online de confeitaria para iniciantes, R$ 197" /></div>
        <div><Label>Objetivo</Label><Input value={brief.goal} onChange={(e) => setBrief({ ...brief, goal: e.target.value })} /></div>
        <div><Label>Oferta (opcional)</Label><Input value={brief.offer} onChange={(e) => setBrief({ ...brief, offer: e.target.value })} placeholder="Ex.: 20% off até domingo" /></div>
        <div><Label>Público sugerido (opcional)</Label><Input value={brief.audienceHint} onChange={(e) => setBrief({ ...brief, audienceHint: e.target.value })} placeholder="Ex.: mulheres 25-45 em SP" /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><Label>Orçamento/dia (R$)</Label><Input type="number" min={6} value={brief.dailyBudget} onChange={(e) => setBrief({ ...brief, dailyBudget: Number(e.target.value) })} /></div>
          <div><Label>Link de destino</Label><Input value={brief.link} onChange={(e) => setBrief({ ...brief, link: e.target.value })} placeholder="https://" /></div>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button onClick={genPlan} loading={step === "plan"} disabled={!!step}><Sparkles className="h-4 w-4" /> {plan ? "Gerar nova estratégia" : "1. Gerar estratégia e copy"}</Button>
      </div>
      {error && <div className="mt-3"><ErrorBox error={error} /></div>}

      {plan && (
        <div className="mt-5 grid gap-4 border-t border-line pt-5 lg:grid-cols-[1fr_280px]">
          <div className="space-y-3">
            <div className="rounded-lg border border-accent-2/30 bg-accent-2/5 p-3 text-sm"><b className="text-accent-2">Estratégia:</b> {plan.rationale}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label>Nome da campanha</Label><Input value={plan.campaignName} onChange={(e) => setPlan({ ...plan, campaignName: e.target.value })} /></div>
              <div><Label>Objetivo Meta</Label>
                <Select value={plan.objective} onChange={(e) => setPlan({ ...plan, objective: e.target.value })}>
                  {["OUTCOME_TRAFFIC", "OUTCOME_ENGAGEMENT", "OUTCOME_LEADS", "OUTCOME_SALES", "OUTCOME_AWARENESS"].map((o) => <option key={o}>{o}</option>)}
                </Select>
              </div>
            </div>
            <div><Label>Público</Label><Textarea rows={2} value={plan.audience.description} onChange={(e) => setAud("description", e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div><Label>Idade mín.</Label><Input type="number" value={plan.audience.ageMin} onChange={(e) => setAud("ageMin", Number(e.target.value))} /></div>
              <div><Label>Idade máx.</Label><Input type="number" value={plan.audience.ageMax} onChange={(e) => setAud("ageMax", Number(e.target.value))} /></div>
              <div><Label>Gênero</Label>
                <Select value={JSON.stringify(plan.audience.genders ?? [])} onChange={(e) => setAud("genders", JSON.parse(e.target.value))}>
                  <option value="[]">Todos</option><option value="[1]">Homens</option><option value="[2]">Mulheres</option>
                </Select>
              </div>
              <div><Label>País</Label><Input value={plan.audience.country} onChange={(e) => setAud("country", e.target.value.toUpperCase())} /></div>
            </div>
            <div><Label hint="(separe por vírgula)">Interesses</Label><Input value={(plan.audience.interests ?? []).join(", ")} onChange={(e) => setAud("interests", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label>Título</Label><Input value={plan.copy.headline} onChange={(e) => setCopy("headline", e.target.value)} /></div>
              <div><Label>Descrição</Label><Input value={plan.copy.description} onChange={(e) => setCopy("description", e.target.value)} /></div>
            </div>
            <div><Label>Texto principal</Label><Textarea rows={5} value={plan.copy.primaryText} onChange={(e) => setCopy("primaryText", e.target.value)} /></div>
            <div><Label>Botão (CTA)</Label><Select value={plan.copy.cta} onChange={(e) => setCopy("cta", e.target.value)}>{CTAS.map((c) => <option key={c}>{c}</option>)}</Select></div>
          </div>
          <div className="space-y-3">
            <Label>Criativo</Label>
            <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-line bg-bg">
              {imageId ? <img src={`/api/images/${imageId}`} alt="Criativo" className="h-full w-full object-cover" /> : step === "image" ? <Loading label="Gerando imagem" /> : <ImageIcon className="h-10 w-10 text-line" />}
            </div>
            <Textarea rows={4} value={plan.imagePrompt} onChange={(e) => setPlan({ ...plan, imagePrompt: e.target.value })} className="text-xs" />
            <Button variant="ghost" className="w-full" onClick={genImage} loading={step === "image"} disabled={!!step}><ImageIcon className="h-4 w-4" /> {imageId ? "Gerar outra imagem" : "2. Gerar imagem"}</Button>
            <Button className="w-full" onClick={publish} loading={step === "publish"} disabled={!!step || !imageId}><Rocket className="h-4 w-4" /> 3. Criar na Meta (PAUSADA)</Button>
            <p className="text-[11px] text-muted">A campanha sobe com status PAUSED e só é ativada quando você clicar em “Aprovar e Ativar”.</p>
          </div>
        </div>
      )}
    </Card>
  );
}

function Insights() {
  const [preset, setPreset] = useState("last_7d");
  const { data, error, loading } = useApi<any>(`/api/marketing/insights?preset=${preset}`);
  return (
    <Card title="Métricas Meta Ads" icon={<BarChart3 className="h-4 w-4" />} actions={
      <Select value={preset} onChange={(e) => setPreset(e.target.value)} className="w-auto py-1 text-xs">
        <option value="today">Hoje</option><option value="yesterday">Ontem</option><option value="last_7d">7 dias</option><option value="last_14d">14 dias</option><option value="last_30d">30 dias</option><option value="this_month">Este mês</option>
      </Select>
    }>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
            <Stat label="Investido" value={brl(data.totals.spend)} tone="accent" />
            <Stat label="ROAS" value={`${num(data.totals.roas)}x`} tone={data.totals.roas >= 2 ? "ok" : "warn"} />
            <Stat label="CPA" value={brl(data.totals.cpa)} />
            <Stat label="CTR" value={`${num(data.totals.ctr)}%`} />
            <Stat label="Cliques" value={num(data.totals.clicks, 0)} sub={`CPC ${brl(data.totals.cpc)}`} />
            <Stat label="Conversões" value={num(data.totals.conversions, 0)} sub={`Receita ${brl(data.totals.revenue)}`} />
          </div>
          {data.daily.length > 0 && <BarChart data={data.daily.map((d: any) => ({ ...d, label: d.date.slice(8, 10) + "/" + d.date.slice(5, 7) }))} series={[{ key: "spend", name: "Investimento (R$)", color: "#22d3ee" }]} format={brl} height={140} />}
          {data.campaigns.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Campanha</th><th>Gasto</th><th>Cliques</th><th>CTR</th><th>Conv.</th><th>ROAS</th></tr></thead>
                <tbody>{data.campaigns.map((c: any) => (
                  <tr key={c.id} className="border-t border-line font-mono text-xs"><td className="py-2 font-sans text-sm">{c.name}</td><td>{brl(c.spend)}</td><td>{c.clicks}</td><td>{num(c.ctr)}%</td><td>{c.conversions}</td><td>{num(c.roas)}x</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function Campaigns({ version, toast }: { version: number; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const { data, error, loading, reload } = useApi<any[]>(`/api/marketing/campaigns?v=${version}`);
  const [busy, setBusy] = useState<string | null>(null);
  async function pause(id: string) {
    setBusy(id);
    try { await apiFetch("/api/marketing/campaigns", { method: "POST", json: { id, action: "pause" } }); toast("Campanha pausada."); reload(); }
    catch (e) { toast(String((e as Error).message), "bad"); }
    finally { setBusy(null); }
  }
  async function retry(c: any) {
    setBusy(c.id);
    try {
      const brief = c.strategy.brief;
      const plan = { campaignName: c.name, objective: c.objective, audience: c.strategy, copy: c.copy, rationale: c.strategy.rationale, imagePrompt: "" };
      await apiFetch("/api/marketing/publish", { method: "POST", json: { plan, brief, imageId: c.imageId, campaignId: c.id } });
      toast("Campanha criada PAUSADA e enviada para aprovação."); reload();
    } catch (e) { toast(String((e as Error).message), "bad"); reload(); }
    finally { setBusy(null); }
  }
  const tone = (s: string) => (s === "ACTIVE" ? "ok" : s === "PAUSED" ? "warn" : s === "ERROR" ? "bad" : "neutral");
  return (
    <Card title="Campanhas criadas pela IA" icon={<History className="h-4 w-4" />}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : !data?.length ? <Empty>Nenhuma campanha ainda.</Empty> : (
        <ul className="space-y-2">
          {data.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-md border border-line bg-panel-2/40 p-2">
              {c.imageId && <img src={`/api/images/${c.imageId}`} alt="" className="h-12 w-12 rounded object-cover" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2"><span className="truncate text-sm font-medium">{c.name}</span><Badge tone={tone(c.status)}>{c.status}</Badge></div>
                <div className="text-xs text-muted">{brl(c.dailyBudget / 100)}/dia • {dateTimeBR(c.createdAt)}</div>
                {c.error && <div className="text-xs text-bad">{c.error}</div>}
              </div>
              {c.status === "ACTIVE" && <Button size="sm" variant="ghost" loading={busy === c.id} onClick={() => pause(c.id)}><Pause className="h-3.5 w-3.5" /> Pausar</Button>}
              {c.status === "ERROR" && <Button size="sm" variant="ghost" loading={busy === c.id} onClick={() => retry(c)}><RotateCcw className="h-3.5 w-3.5" /> Tentar de novo</Button>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function Page() {
  const [v, setV] = useState(0);
  const { toast, node } = useToast();
  return (
    <>
      {node}
      <PageHeader title="Tráfego Pago & Instagram" subtitle="O agente cria público, copy e criativo; a campanha sobe PAUSADA na Meta e só ativa com sua aprovação." />
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <Agent onPublished={() => setV(v + 1)} toast={toast} />
          <Insights />
        </div>
        <div className="space-y-4">
          <Campaigns version={v} toast={toast} />
          <Card title="Instagram com IA" icon={<Instagram className="h-4 w-4" />}>
            <p className="text-sm text-muted">Comentários e Directs chegam pelo webhook <code className="rounded bg-bg px-1 font-mono text-xs text-accent">/api/webhooks/instagram</code>. A IA escreve a resposta e, conforme sua escolha em Configurações, responde sozinha ou manda para “Para Aprovar”.</p>
            <Link href="/configuracoes#meta" className="mt-3 inline-block text-xs text-accent hover:underline">Configurar webhook e modo de resposta →</Link>
          </Card>
        </div>
      </div>
    </>
  );
}
