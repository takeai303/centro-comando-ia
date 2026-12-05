"use client";
import { useMemo, useState } from "react";
import { MessageSquare, Send, TrendingUp, Users, RefreshCw, CalendarCheck, UserPlus, Hand, Filter } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button, Card, ErrorBox, Input, Loading, Select, useApi } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
const PERIODS = [
  { id: "today", label: "Hoje" }, { id: "yesterday", label: "Ontem" }, { id: "7d", label: "Últimos 7 dias" },
  { id: "30d", label: "Últimos 30 dias" }, { id: "all", label: "Sempre" }, { id: "custom", label: "Personalizado" },
];

function range(p: string, cf: string, ct: string) {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  if (p === "today") return { from: d0, to: new Date() };
  if (p === "yesterday") { const y = new Date(d0.getTime() - 86400_000); return { from: y, to: new Date(d0.getTime() - 1) }; }
  if (p === "7d") return { from: new Date(d0.getTime() - 6 * 86400_000), to: new Date() };
  if (p === "30d") return { from: new Date(d0.getTime() - 29 * 86400_000), to: new Date() };
  if (p === "custom" && cf) return { from: new Date(cf + "T00:00:00"), to: ct ? new Date(ct + "T23:59:59") : new Date() };
  return { from: null, to: new Date() };
}

const KPI: Record<string, string> = { sky: "kpi-blue", emerald: "kpi-green", violet: "kpi-purple", amber: "kpi-orange", pink: "kpi-pink", cyan: "kpi-cyan", orange: "kpi-orange" };
function Metric({ label, value, sub, icon, tint }: { label: string; value: any; sub: string; icon: React.ReactNode; tint: string }) {
  const key = Object.keys(KPI).find((k) => tint.includes(`from-${k}-`)) ?? "sky";
  return (
    <div className={`kpi-vivid ${KPI[key]}`}>
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div>
          <div className="text-sm font-medium opacity-90">{label}</div>
          <div className="mt-1 text-3xl font-extrabold">{value}</div>
          <div className="mt-1 text-xs font-semibold opacity-90">{sub}</div>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur">{icon}</span>
      </div>
    </div>
  );
}

export default function Page() {
  const [period, setPeriod] = useState("today");
  const [cf, setCf] = useState("");
  const [ct, setCt] = useState("");
  const [v, setV] = useState(0);
  const r = useMemo(() => range(period, cf, ct), [period, cf, ct]);
  const q = new URLSearchParams({ ...(r.from ? { from: r.from.toISOString() } : {}), to: r.to.toISOString(), v: String(v) }).toString();
  const { data, error, loading } = useApi<any>(`/api/metrics?${q}`);
  const label = PERIODS.find((p) => p.id === period)?.label.toLowerCase();
  return (
    <>
      <PageHeader title="Métricas do Sistema" subtitle="Desempenho do atendimento com IA em tempo real."
        actions={<>
          <div className="flex items-center gap-2 rounded-lg border border-line bg-panel px-2 py-1"><Filter className="h-4 w-4 text-accent" />
            <Select value={period} onChange={(e) => setPeriod(e.target.value)} className="border-0 bg-transparent py-1">{PERIODS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</Select>
          </div>
          {period === "custom" && <><Input type="date" value={cf} onChange={(e) => setCf(e.target.value)} className="w-auto py-1.5" /><Input type="date" value={ct} onChange={(e) => setCt(e.target.value)} className="w-auto py-1.5" /></>}
          <Button variant="ghost" onClick={() => setV(v + 1)}><RefreshCw className="h-4 w-4" /> Atualizar</Button>
        </>} />
      {error ? <ErrorBox error={error} /> : loading && !data ? <Loading /> : data && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Mensagens Recebidas" value={data.received} sub={`Total processado ${label}`} icon={<MessageSquare className="h-5 w-5" />} tint="bg-gradient-to-br from-sky-500 to-transparent" />
            <Metric label="Mensagens Enviadas" value={data.aiSent} sub={`Respostas geradas pela IA ${label}`} icon={<Send className="h-5 w-5" />} tint="bg-gradient-to-br from-emerald-500 to-transparent" />
            <Metric label="Follow-ups Enviados" value={data.followups} sub={`Mensagens de reengajamento ${label}`} icon={<TrendingUp className="h-5 w-5" />} tint="bg-gradient-to-br from-violet-500 to-transparent" />
            <Metric label="Instâncias Ativas" value={data.instances} sub="Conexões de WhatsApp" icon={<Users className="h-5 w-5" />} tint="bg-gradient-to-br from-amber-500 to-transparent" />
            <Metric label="Novos Leads" value={data.leads} sub={`Contatos que entraram ${label}`} icon={<UserPlus className="h-5 w-5" />} tint="bg-gradient-to-br from-pink-500 to-transparent" />
            <Metric label="Agendamentos" value={data.scheduled} sub="Pacientes com horário marcado" icon={<CalendarCheck className="h-5 w-5" />} tint="bg-gradient-to-br from-cyan-500 to-transparent" />
            <Metric label="Respostas Humanas" value={data.humanSent} sub="Mensagens de atendentes" icon={<Hand className="h-5 w-5" />} tint="bg-gradient-to-br from-orange-500 to-transparent" />
          </div>
          <Card title="Leads por origem">
            {!data.origins.length ? <p className="text-sm text-muted">Sem leads no período.</p> : (
              <div className="space-y-2">
                {data.origins.sort((a: any, b: any) => b.count - a.count).map((o: any) => {
                  const max = Math.max(...data.origins.map((x: any) => x.count));
                  return (
                    <div key={o.origin} className="flex items-center gap-3 text-sm">
                      <span className="w-36 shrink-0 truncate">{o.origin}</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-panel-2"><div className="h-full rounded-full bg-accent" style={{ width: `${(o.count / max) * 100}%` }} /></div>
                      <span className="w-10 text-right font-mono">{o.count}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
          <div className="flex items-center justify-between rounded-xl border border-line bg-panel p-4">
            <div><b>Sistema Operacional</b><div className="text-sm text-muted">Métricas coletadas automaticamente a cada mensagem.</div></div>
            <span className="flex items-center gap-1.5 text-sm text-accent"><span className="pulse-dot h-2 w-2 rounded-full bg-accent" /> Online</span>
          </div>
        </div>
      )}
    </>
  );
}
