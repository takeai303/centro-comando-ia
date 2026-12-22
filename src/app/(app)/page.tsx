"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { Wallet, KanbanSquare, CalendarDays, Mail, Activity, RefreshCw, Globe } from "lucide-react";
import { Card, Loading, ErrorBox, Empty, BarChart, useApi, Button } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";
import { startPanelTour } from "@/components/PanelTour";
import { brl, dateTimeBR } from "@/lib/format";
import { useHasModule, useSession } from "@/components/SessionProvider";
import { EyeToggle, Money } from "@/components/Money";
import { RevenueGrowth } from "@/components/RevenueGrowth";
import { CommandMap } from "@/components/CommandMap";

/* eslint-disable @typescript-eslint/no-explicit-any */

// Cartão no estilo do Kanban, sem cores: número em branco e etiqueta verde neon
function Tile({ label, value, sub, big }: { label: string; value: ReactNode; sub?: ReactNode; big?: boolean }) {
  return (
    <div className={`cc-tile ${big ? "cc-big" : ""}`}>
      <div className="cc-label"><span className="cc-dot" />{label}</div>
      <div className="cc-value">{value}</div>
      {sub !== undefined && <div className="cc-sub">{sub}</div>}
    </div>
  );
}
const open = (href: string) => <Link href={href} className="text-xs font-semibold text-neon hover:underline">abrir</Link>;

// Mensagens técnicas de servidores de e-mail viram um aviso que o cliente entende
function friendlyMail(e: string) {
  if (/command failed|auth|invalid credentials|login/i.test(e)) return "Não foi possível ler a caixa de e-mail. Confira o e-mail e a senha de app em Configurações → E-mail.";
  return e;
}

function FinanceWidget({ q }: { q: ReturnType<typeof useApi<any>> }) {
  const { data, error, loading } = q;
  return (
    <Card title="Financeiro (Asaas)" icon={<Wallet className="h-4 w-4" />} actions={<><EyeToggle />{open("/financeiro")}</>}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Tile label="Saldo" value={<Money value={data.balance} />} sub="disponível na conta" />
            <Tile label="Recebido no mês" value={<Money value={data.receivedMonth} />} sub={`${data.receivedCount} pagamentos`} />
            <Tile label="Pendentes" value={<Money value={data.pendingTotal} />} sub={`${data.pendingCount} cobranças`} />
            <Tile label="Vencidas" value={<Money value={data.overdueTotal} />} sub={`${data.overdueCount} cobranças`} />
          </div>
          <BarChart data={data.cashflow} height={110} format={brl} series={[{ key: "received", name: "Recebido", color: "#2bff88" }, { key: "expected", name: "A receber", color: "rgba(255,255,255,0.45)" }]} />
        </div>
      )}
    </Card>
  );
}

function AgendaWidget({ q }: { q: ReturnType<typeof useApi<any[]>> }) {
  const { data, error, loading } = q;
  return (
    <Card title="Próximos compromissos" icon={<CalendarDays className="h-4 w-4" />} actions={open("/agenda")}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : !data?.length ? <Empty>Sem eventos nos próximos 7 dias.</Empty> : (
        <ul className="space-y-2">
          {data.slice(0, 6).map((e) => (
            <li key={e.id} className="cc-row flex items-start gap-3 p-2.5">
              <div className="w-24 shrink-0 font-mono text-[11px] font-semibold text-neon">{e.allDay ? "dia todo" : dateTimeBR(e.start)}</div>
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
    <Card title="Últimos e-mails" icon={<Mail className="h-4 w-4" />} actions={open("/emails")}>
      {loading ? <Loading /> : error ? <ErrorBox error={friendlyMail(error)} /> : !data?.accounts?.length ? <Empty>Conecte seu Gmail ou Outlook em Configurações para ver os e-mails aqui.</Empty> : (
        <ul className="space-y-1.5">
          {data.errors?.map((er: string) => <ErrorBox key={er} error={friendlyMail(er)} />)}
          {(data.items ?? []).slice(0, 6).map((m: any) => (
            <li key={m.id} className="cc-row p-2.5">
              <div className="flex items-center gap-2 text-xs">
                {m.unread && <span className="cc-dot" />}
                <span className="truncate font-semibold">{m.from}</span>
                <span className="ml-auto shrink-0 rounded-full border border-[color:var(--neon)]/40 px-2 text-[10px] text-neon">{m.account}</span>
              </div>
              <div className="truncate text-xs text-muted">{m.subject}</div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function CrmWidget({ q }: { q: ReturnType<typeof useApi<any>> }) {
  const { data, error, loading } = q;
  return (
    <Card title="CRM – Atendimento" icon={<KanbanSquare className="h-4 w-4" />} actions={open("/crm")}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {data.stages.slice(0, 4).map((s: any, i: number) => (
              <Tile key={s.id} label={s.name} value={data.contacts.filter((c: any) => c.stageId === s.id).length} sub={`Etapa ${i + 1} de ${data.stages.length}`} />
            ))}
          </div>
          {!!data.contacts.length && (
            <ul className="space-y-1.5">
              {data.contacts.slice(0, 4).map((c: any) => (
                <li key={c.id} className="cc-row flex items-center gap-2 px-2.5 py-2 text-xs">
                  <span className="truncate font-semibold">{c.name || c.phone}</span>
                  <span className="truncate text-muted">{c.procedure}</span>
                  {c.unread > 0 && <span className="ml-auto rounded-full bg-[color:var(--neon)] px-1.5 text-[10px] font-bold text-black">{c.unread}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}

function SitesWidget({ q }: { q: ReturnType<typeof useApi<any[]>> }) {
  const { data, loading, error } = q;
  const n = (st: string) => (data ?? []).filter((s) => s.status === st).length;
  const mrr = (data ?? []).filter((s) => s.status === "active").reduce((t, s) => t + (Number(s.price) || 0), 0);
  return (
    <Card title="Clientes de Sites (Asaas)" icon={<Globe className="h-4 w-4" />} actions={open("/sites")}>
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="grid grid-cols-2 gap-2">
          <Tile label="Receita mensal" value={<Money value={mrr} />} sub={`${n("active")} ativos`} />
          <Tile label="Prévias no ar" value={n("preview")} sub={`${n("pending")} aguardando · ${n("overdue")} inadimplentes`} />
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
              <span className="shrink-0 font-mono text-neon/80">{dateTimeBR(l.createdAt)}</span>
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
  // Cada fonte é consultada uma vez e alimenta os cartões do topo e os painéis
  const crm = useApi<any>(has("crm") ? "/api/crm/board" : null);
  const fin = useApi<any>(has("financeiro") ? "/api/finance/summary" : null);
  const sites = useApi<any[]>(has("sites") ? "/api/sites" : null);
  const agenda = useApi<any[]>(has("agenda") ? "/api/calendar/events" : null);
  const week = Date.now() - 7 * 86400_000;
  const mrr = (sites.data ?? []).filter((s) => s.status === "active").reduce((t, s) => t + (Number(s.price) || 0), 0);
  const tiles: ReactNode[] = [];
  if (has("crm")) tiles.push(<Tile key="l" big label="Leads no funil" value={crm.data ? crm.data.contacts.length : crm.error ? "—" : "…"} sub={crm.data ? `${crm.data.contacts.filter((c: any) => new Date(c.createdAt).getTime() > week).length} novos nos últimos 7 dias` : " "} />);
  if (has("financeiro")) tiles.push(<Tile key="r" big label="Recebido no mês" value={fin.data ? <Money value={fin.data.receivedMonth} /> : fin.error ? "—" : "…"} sub={fin.data ? `${fin.data.receivedCount} pagamentos` : " "} />);
  if (has("sites")) tiles.push(<Tile key="s" big label="Receita recorrente (sites)" value={sites.data ? <Money value={mrr} /> : sites.error ? "—" : "…"} sub={sites.data ? `${sites.data.filter((s) => s.status === "active").length} clientes ativos` : " "} />);
  if (has("agenda")) tiles.push(<Tile key="a" big label="Compromissos (7 dias)" value={agenda.data ? agenda.data.length : agenda.error ? "—" : "…"} sub="Google Agenda" />);
  if (has("crm") && tiles.length < 4) tiles.push(<Tile key="h" big label="Atendimento" value={crm.data ? `${crm.data.contacts.filter((c: any) => !c.aiPaused).length} IA` : "…"} sub={crm.data ? `${crm.data.contacts.filter((c: any) => c.aiPaused).length} com atendente humano` : " "} />);

  return (
    <>
      <PageHeader
        title={session.isSuperAdmin && !session.impersonating ? "Centro de Comando" : `Centro de Comando · ${session.orgName}`}
        subtitle="Visão geral do atendimento, vendas, agenda, finanças e e-mails."
        actions={<><Button variant="ghost" onClick={startPanelTour}>🧭 Tour do painel</Button><Button variant="ghost" onClick={() => window.location.reload()}><RefreshCw className="h-4 w-4" /> Atualizar</Button></>}
      />
      {has("crm") && <div className="mb-4"><CommandMap /></div>}
      {!!tiles.length && <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{tiles}</div>}
      {has("financeiro") && fin.data?.growth && <div className="mb-4"><RevenueGrowth data={fin.data.growth} compact /></div>}
      <div className="grid gap-4 xl:grid-cols-[1fr_1.15fr_1fr]">
        <div className="space-y-4">
          {has("crm") && <CrmWidget q={crm} />}
          {has("financeiro") && <FinanceWidget q={fin} />}
        </div>
        <div className="space-y-4">
          {has("sites") && <SitesWidget q={sites} />}
          {has("agenda") && <AgendaWidget q={agenda} />}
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
