"use client";
import Link from "next/link";
import { Wallet, KanbanSquare, CalendarDays, Mail, CheckCircle2, Activity, RefreshCw } from "lucide-react";
import { Card, Stat, Loading, ErrorBox, Empty, Badge, BarChart, useApi, Button } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";
import { brl, num, dateTimeBR } from "@/lib/format";
import { useHasModule, useSession } from "@/components/SessionProvider";
import { EyeToggle, Money } from "@/components/Money";

/* eslint-disable @typescript-eslint/no-explicit-any */

function FinanceWidget() {
  const { data, error, loading } = useApi<any>("/api/finance/summary");
  return (
    <Card title="Financeiro (Asaas)" icon={<Wallet className="h-4 w-4" />} actions={<><EyeToggle /><Link href="/financeiro" className="text-xs text-accent hover:underline">abrir</Link></>}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Saldo" value={<Money value={data.balance} />} tone="accent" />
            <Stat label="Recebido no mês" value={<Money value={data.receivedMonth} />} sub={`${data.receivedCount} pagamentos`} tone="ok" />
            <Stat label="Pendentes" value={<Money value={data.pendingTotal} />} sub={`${data.pendingCount} cobranças`} tone="warn" />
            <Stat label="Vencidas" value={<Money value={data.overdueTotal} />} sub={`${data.overdueCount} cobranças`} tone="bad" />
          </div>
          <BarChart data={data.cashflow} height={110} format={brl} series={[{ key: "received", name: "Recebido", color: "#34d399" }, { key: "expected", name: "A receber", color: "#fbbf24" }]} />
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

function CrmWidget() {
  const { data, error, loading } = useApi<any>("/api/crm/board");
  return (
    <Card title="CRM – Atendimento" icon={<KanbanSquare className="h-4 w-4" />} actions={<Link href="/crm" className="text-xs text-accent hover:underline">abrir</Link>}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {data.stages.slice(0, 4).map((s: any) => (
              <div key={s.id} className="rounded-lg border border-line bg-panel-2/60 p-2.5">
                <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted"><span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}</div>
                <div className="mt-1 font-mono text-xl font-semibold">{data.contacts.filter((c: any) => c.stageId === s.id).length}</div>
              </div>
            ))}
          </div>
          <ul className="space-y-1.5">
            {data.contacts.slice(0, 4).map((c: any) => (
              <li key={c.id} className="flex items-center gap-2 rounded-md border border-line bg-panel-2/40 px-2 py-1.5 text-xs">
                <span className="truncate font-medium">{c.name || c.phone}</span>
                <span className="truncate text-muted">{c.procedure}</span>
                {c.unread > 0 && <span className="ml-auto rounded-full bg-accent px-1.5 text-[10px] font-bold text-on-accent">{c.unread}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function SitesWidget() {
  const { data, loading, error } = useApi<any[]>("/api/sites");
  const n = (st: string) => (data ?? []).filter((s) => s.status === st).length;
  const mrr = (data ?? []).filter((s) => s.status === "active").reduce((t, s) => t + (Number(s.price) || 0), 0);
  return (
    <Card title="Clientes de Sites (Asaas)" icon={<Wallet className="h-4 w-4" />} actions={<Link href="/sites" className="text-xs text-accent hover:underline">abrir</Link>}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Receita mensal" value={<Money value={mrr} />} sub={`${n("active")} ativos`} tone="ok" />
          <Stat label="Prévias no ar" value={n("preview")} sub={`${n("pending")} aguardando · ${n("overdue")} inadimplentes`} />
        </div>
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
        subtitle="Visão geral do atendimento, vendas, agenda, finanças e e-mails."
        actions={<Button variant="ghost" onClick={() => window.location.reload()}><RefreshCw className="h-4 w-4" /> Atualizar</Button>}
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_1.15fr_1fr]">
        <div className="space-y-4">
          {has("crm") && <CrmWidget />}
          {has("financeiro") && <FinanceWidget />}
        </div>
        <div className="space-y-4">
          {has("sites") && <SitesWidget />}
          {has("agenda") && <AgendaWidget />}
        </div>
        <div className="space-y-4">
          {has("emails") && <EmailWidget />}
        </div>
      </div>
      <div className="mt-4">
        <ActivityWidget />
      </div>
    </>
  );
}
