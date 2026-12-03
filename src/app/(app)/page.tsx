"use client";
import Link from "next/link";
import { Wallet, Megaphone, CalendarDays, Mail, CheckCircle2, Activity, RefreshCw } from "lucide-react";
import { Card, Stat, Loading, ErrorBox, Empty, Badge, BarChart, useApi, Button } from "@/components/ui";
import { ApprovalQueue } from "@/components/ApprovalQueue";
import { PageHeader } from "@/components/PageHeader";
import { brl, num, dateTimeBR } from "@/lib/format";
import { useHasModule, useSession } from "@/components/SessionProvider";

/* eslint-disable @typescript-eslint/no-explicit-any */

function FinanceWidget() {
  const { data, error, loading } = useApi<any>("/api/finance/summary");
  return (
    <Card title="Financeiro (Asaas)" icon={<Wallet className="h-4 w-4" />} actions={<Link href="/financeiro" className="text-xs text-accent hover:underline">abrir</Link>}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Saldo" value={brl(data.balance)} tone="accent" />
            <Stat label="Recebido no mês" value={brl(data.receivedMonth)} sub={`${data.receivedCount} pagamentos`} tone="ok" />
            <Stat label="Pendentes" value={brl(data.pendingTotal)} sub={`${data.pendingCount} cobranças`} tone="warn" />
            <Stat label="Vencidas" value={brl(data.overdueTotal)} sub={`${data.overdueCount} cobranças`} tone="bad" />
          </div>
          <BarChart data={data.cashflow} height={110} format={brl} series={[{ key: "received", name: "Recebido", color: "#34d399" }, { key: "expected", name: "A receber", color: "#fbbf24" }]} />
        </div>
      )}
    </Card>
  );
}

function AdsWidget() {
  const { data, error, loading } = useApi<any>("/api/marketing/insights?preset=last_7d");
  return (
    <Card title="Meta Ads – 7 dias" icon={<Megaphone className="h-4 w-4" />} actions={<Link href="/marketing" className="text-xs text-accent hover:underline">abrir</Link>}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Investido" value={brl(data.totals.spend)} tone="accent" />
          <Stat label="ROAS" value={`${num(data.totals.roas)}x`} tone={data.totals.roas >= 2 ? "ok" : data.totals.roas >= 1 ? "warn" : "bad"} />
          <Stat label="CPA" value={brl(data.totals.cpa)} sub={`${num(data.totals.conversions, 0)} conversões`} />
          <Stat label="CTR" value={`${num(data.totals.ctr)}%`} sub={`${num(data.totals.clicks, 0)} cliques`} />
        </div>
      )}
    </Card>
  );
}

function AgendaWidget() {
  const { data, error, loading } = useApi<any[]>("/api/calendar/events");
  return (
    <Card title="Próximos compromissos" icon={<CalendarDays className="h-4 w-4" />} actions={<Link href="/agenda" className="text-xs text-accent hover:underline">abrir</Link>}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : !data?.length ? <Empty>Sem eventos nos próximos 7 dias.</Empty> : (
        <ul className="space-y-2">
          {data.slice(0, 6).map((e) => (
            <li key={e.id} className="flex items-start gap-3 rounded-md border border-line bg-panel-2/40 p-2">
              <div className="w-20 shrink-0 font-mono text-[11px] text-accent">{e.allDay ? "dia todo" : dateTimeBR(e.start)}</div>
              <div className="min-w-0 truncate text-sm">{e.title}</div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function EmailWidget() {
  const { data, error, loading } = useApi<any>("/api/email/list?folder=inbox");
  return (
    <Card title="Últimos e-mails" icon={<Mail className="h-4 w-4" />} actions={<Link href="/emails" className="text-xs text-accent hover:underline">abrir</Link>}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : !data?.accounts?.length ? <ErrorBox error="E-mail: configure Gmail ou Outlook em Configurações." /> : (
        <ul className="space-y-1.5">
          {data.errors?.map((er: string) => <ErrorBox key={er} error={er} />)}
          {(data.items ?? []).slice(0, 6).map((m: any) => (
            <li key={m.id} className="rounded-md border border-line bg-panel-2/40 p-2">
              <div className="flex items-center gap-2 text-xs">
                {m.unread && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                <span className="truncate font-medium">{m.from}</span>
                <Badge>{m.account}</Badge>
              </div>
              <div className="truncate text-xs text-muted">{m.subject}</div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function ActivityWidget() {
  const { data, loading } = useApi<any[]>("/api/activity");
  return (
    <Card title="Atividade dos agentes" icon={<Activity className="h-4 w-4" />}>
      {loading ? <Loading /> : !data?.length ? <Empty>Nenhuma atividade ainda.</Empty> : (
        <ul className="space-y-1.5 text-xs">
          {data.map((l) => (
            <li key={l.id} className="flex gap-2">
              <span className="shrink-0 font-mono text-muted">{dateTimeBR(l.createdAt)}</span>
              <span className={l.level === "error" ? "text-bad" : l.level === "warn" ? "text-warn" : "text-ink/90"}>{l.message}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function Dashboard() {
  const has = useHasModule();
  const session = useSession();
  return (
    <>
      <PageHeader
        title={session.isSuperAdmin && !session.impersonating ? "Centro de Comando" : `Centro de Comando · ${session.orgName}`}
        subtitle="Visão geral de finanças, anúncios, agenda, e-mails e ações da IA aguardando você."
        actions={<Button variant="ghost" onClick={() => window.location.reload()}><RefreshCw className="h-4 w-4" /> Atualizar</Button>}
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_1.15fr_1fr]">
        <div className="space-y-4">
          {has("financeiro") && <FinanceWidget />}
          {has("trafego") && <AdsWidget />}
        </div>
        <Card title="Ações da IA – Para Aprovar" icon={<CheckCircle2 className="h-4 w-4" />} className="border-accent/30 shadow-[0_0_40px_rgba(34,211,238,0.06)]" actions={<Link href="/aprovacoes" className="text-xs text-accent hover:underline">ver tudo</Link>}>
          <ApprovalQueue compact />
        </Card>
        <div className="space-y-4">
          {has("agenda") && <AgendaWidget />}
          {has("emails") && <EmailWidget />}
        </div>
      </div>
      <div className="mt-4">
        <ActivityWidget />
      </div>
    </>
  );
}
