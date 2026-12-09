"use client";
// Analista de Tráfego IA: o usuário escreve o pedido, a IA lê a conta inteira e devolve
// diagnóstico, veredito por campanha, melhores/piores anúncios, próximos passos e o relatório em PDF.
import { useEffect, useState } from "react";
import { Bot, Sparkles, FileDown, TrendingUp, AlertTriangle, CheckCircle2, ListChecks, Lightbulb, Trophy, ThumbsDown } from "lucide-react";
import { apiFetch, Button, Card, ErrorBox, Textarea } from "@/components/ui";
import { brl, cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
const QUICK = [
  "Gere uma análise completa de todas as campanhas desde o início, com CPA, CPC, CTR, CPM, frequência e ROAS, e me diga o que fazer em cada uma.",
  "Quais campanhas e anúncios eu devo pausar porque estão queimando dinheiro?",
  "Onde vale a pena colocar mais verba para vender mais?",
  "Por que minhas vendas estão caras e como baixar o custo por compra?",
];
export const VERDICT: Record<string, { label: string; cls: string }> = {
  escalar: { label: "🚀 Escalar", cls: "bg-ok/15 text-ok" },
  manter: { label: "✅ Manter", cls: "bg-accent/15 text-accent" },
  otimizar: { label: "🛠️ Otimizar", cls: "bg-warn/15 text-warn" },
  pausar: { label: "⛔ Pausar", cls: "bg-bad/15 text-bad" },
  reativar: { label: "♻️ Reativar", cls: "bg-violet-500/15 text-violet-500" },
  "sem dados": { label: "Sem dados", cls: "bg-black/10 text-muted dark:bg-white/10" },
};

export function AdsAnalyst({ period, periodLabel }: { period: string; periodLabel: string }) {
  const [cmd, setCmd] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [report, setReport] = useState<any>(null);

  useEffect(() => { apiFetch<{ report: any }>("/api/meta-ads/analyze").then((r) => setReport(r.report)).catch(() => {}); }, []);

  async function run(text = cmd) {
    setBusy(true); setErr("");
    try { setReport((await apiFetch<{ report: any }>("/api/meta-ads/analyze", { method: "POST", json: { command: text, periodo: period } })).report); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  const a = report?.analysis;
  return (
    <Card title="Analista de Tráfego IA" icon={<Bot className="h-4 w-4" />} actions={report && <a href="/relatorio/trafego" target="_blank" className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-bold hover:border-accent/50"><FileDown className="h-3.5 w-3.5" /> Relatório em PDF</a>}>
      <p className="mb-2 text-xs text-muted">Escreva o que você quer saber. A IA lê a conta inteira (campanhas, conjuntos, anúncios e a evolução mês a mês) no período <b>{periodLabel}</b> e responde com recomendações.</p>
      <Textarea rows={3} value={cmd} onChange={(e) => setCmd(e.target.value)} placeholder="Ex.: Gere uma análise completa de todas as campanhas desde o início com CPA, CPC, CTR e recomendações do que fazer em cada uma." />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button onClick={() => run()} loading={busy}><Sparkles className="h-4 w-4" /> {busy ? "Analisando a conta..." : "Gerar análise"}</Button>
        {QUICK.map((q) => (
          <button key={q} disabled={busy} onClick={() => { setCmd(q); run(q); }} className="rounded-full border border-line px-3 py-1 text-[11px] font-semibold hover:border-accent/50 disabled:opacity-50">{q.length > 58 ? q.slice(0, 56) + "…" : q}</button>
        ))}
      </div>
      {busy && <p className="mt-2 text-xs text-muted">Isso leva de 20 a 60 segundos: a IA está lendo todas as campanhas, conjuntos e anúncios.</p>}
      {err && <div className="mt-3"><ErrorBox error={err} /></div>}

      {a && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-start gap-4 rounded-2xl border border-line p-4">
            <div className={cn("grid h-20 w-20 shrink-0 place-items-center rounded-2xl text-3xl font-black", a.nota >= 7 ? "bg-ok/15 text-ok" : a.nota >= 4 ? "bg-warn/15 text-warn" : "bg-bad/15 text-bad")}>{a.nota}<span className="-mt-3 text-[10px] font-bold">/10</span></div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] uppercase tracking-wide text-muted">Saúde da conta · {new Date(report.at).toLocaleString("pt-BR")} · pedido: “{report.command.slice(0, 90)}{report.command.length > 90 ? "…" : ""}”</p>
              <p className="mt-1 font-semibold">{a.resumo}</p>
            </div>
          </div>

          {a.resposta && <div className="whitespace-pre-line rounded-2xl bg-accent/5 p-4 text-sm leading-relaxed">{a.resposta}</div>}

          <div className="grid gap-3 md:grid-cols-2">
            <List icon={<CheckCircle2 className="h-4 w-4 text-ok" />} title="Destaques" items={a.destaques} />
            <List icon={<AlertTriangle className="h-4 w-4 text-bad" />} title="Alertas" items={a.alertas} />
          </div>

          {!!a.campanhas?.length && (
            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-black"><TrendingUp className="h-4 w-4" /> O que fazer em cada campanha</h3>
              <div className="space-y-2">
                {a.campanhas.map((c: any, i: number) => {
                  const d = report.data.campanhas.find((x: any) => x.id === c.id || x.nome === c.nome);
                  return (
                    <div key={i} className="rounded-2xl border border-line p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <b className="min-w-0 flex-1">{c.nome}</b>
                        <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-black", VERDICT[c.veredito]?.cls ?? VERDICT["sem dados"].cls)}>{VERDICT[c.veredito]?.label ?? c.veredito}</span>
                      </div>
                      {d && <p className="mt-1 text-[11px] text-muted">Gasto {brl(d.gasto)} · CPA {d.cpa != null ? brl(d.cpa) : "—"} · CPC {brl(d.cpc)} · CTR {d.ctr}% · CPM {brl(d.cpm)} · Freq. {d.frequencia}{d.roas != null ? ` · ROAS ${d.roas}x` : ""}</p>}
                      <p className="mt-1 text-sm">{c.motivo}</p>
                      {!!c.acoes?.length && <ul className="mt-1 list-disc pl-5 text-sm">{c.acoes.map((x: string, j: number) => <li key={j}>{x}</li>)}</ul>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            <List icon={<Trophy className="h-4 w-4 text-ok" />} title="Melhores anúncios" items={(a.melhores_anuncios ?? []).map((x: any) => `${x.nome}: ${x.motivo}`)} />
            <List icon={<ThumbsDown className="h-4 w-4 text-bad" />} title="Piores anúncios" items={(a.piores_anuncios ?? []).map((x: any) => `${x.nome}: ${x.motivo}`)} />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <List icon={<ListChecks className="h-4 w-4 text-accent" />} title="Próximos passos (em ordem)" items={a.proximos_passos} ordered />
            <List icon={<Lightbulb className="h-4 w-4 text-warn" />} title="Ideias de criativos novos" items={a.ideias_criativos} />
          </div>
        </div>
      )}
    </Card>
  );
}

function List({ icon, title, items, ordered }: { icon: React.ReactNode; title: string; items?: string[]; ordered?: boolean }) {
  if (!items?.length) return null;
  const L = ordered ? "ol" : "ul";
  return (
    <div className="rounded-2xl border border-line p-3">
      <h4 className="mb-1 flex items-center gap-2 text-sm font-black">{icon}{title}</h4>
      <L className={cn("space-y-1 pl-5 text-sm", ordered ? "list-decimal" : "list-disc")}>{items.map((x, i) => <li key={i}>{x}</li>)}</L>
    </div>
  );
}
