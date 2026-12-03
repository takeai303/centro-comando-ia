"use client";
import { useState } from "react";
import { Megaphone, Mail, Wallet, Instagram, Check, X, ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import { apiFetch, Badge, Button, Empty, ErrorBox, Loading, Textarea, Input, useApi, useToast } from "./ui";
import { brl, dateTimeBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Approval = {
  id: string;
  type: "CAMPAIGN" | "EMAIL" | "CHARGE" | "IG_REPLY";
  status: string;
  title: string;
  summary: string;
  payload: any;
  error?: string | null;
  createdAt: string;
  campaign?: any;
};

const META: Record<Approval["type"], { icon: React.ElementType; label: string; action: string; tone: "accent" | "violet" | "ok" | "warn" }> = {
  CAMPAIGN: { icon: Megaphone, label: "Campanha", action: "Aprovar e Ativar", tone: "accent" },
  EMAIL: { icon: Mail, label: "E-mail", action: "Aprovar e Enviar", tone: "violet" },
  CHARGE: { icon: Wallet, label: "Cobrança", action: "Aprovar e Gerar Cobrança", tone: "ok" },
  IG_REPLY: { icon: Instagram, label: "Instagram", action: "Aprovar e Responder", tone: "warn" },
};

function Item({ a, onDone, toast }: { a: Approval; onDone: () => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [edit, setEdit] = useState<any>(a.payload);
  const m = META[a.type];
  const Icon = m.icon;

  async function act(action: "approve" | "reject") {
    setBusy(action);
    try {
      const override = a.type === "EMAIL" ? { subject: edit.subject, text: edit.text, to: edit.to } : a.type === "IG_REPLY" ? { text: edit.text } : a.type === "CHARGE" ? { value: Number(edit.value), dueDate: edit.dueDate, description: edit.description } : undefined;
      await apiFetch(`/api/approvals/${a.id}`, { method: "POST", json: { action, override } });
      toast(action === "approve" ? `✓ ${m.action.replace("Aprovar e ", "")}: concluído` : "Item rejeitado");
      onDone();
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "bad");
      onDone();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-lg border border-line bg-panel-2/50 p-3">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-md border border-line bg-bg p-1.5">
          <Icon className="h-4 w-4 text-accent" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={m.tone}>{m.label}</Badge>
            {a.status === "FAILED" && <Badge tone="bad">Falhou</Badge>}
            {a.type === "CAMPAIGN" && <Badge tone="warn">PAUSED na Meta</Badge>}
            <span className="text-[11px] text-muted">{dateTimeBR(a.createdAt)}</span>
          </div>
          <div className="mt-1 truncate text-sm font-medium">{a.title}</div>
          <div className="truncate text-xs text-muted">{a.summary}</div>
          {a.error && <div className="mt-1 text-xs text-bad">{a.error}</div>}
        </div>
        <button onClick={() => setOpen(!open)} className="text-muted hover:text-ink">{open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</button>
      </div>

      {open && (
        <div className="mt-3 space-y-2 border-t border-line pt-3 text-sm">
          {a.type === "CAMPAIGN" && a.campaign && (
            <div className="flex gap-3">
              {a.campaign.imageId && <img src={`/api/images/${a.campaign.imageId}`} alt="Criativo" className="h-28 w-28 rounded-md border border-line object-cover" />}
              <div className="min-w-0 space-y-1 text-xs">
                <div><span className="text-muted">Título:</span> {a.campaign.copy?.headline}</div>
                <div className="whitespace-pre-wrap"><span className="text-muted">Texto:</span> {a.campaign.copy?.primaryText}</div>
                <div><span className="text-muted">CTA:</span> {a.campaign.copy?.cta} • <span className="text-muted">Orçamento:</span> {brl(a.campaign.dailyBudget / 100)}/dia</div>
                <div><span className="text-muted">Público:</span> {a.campaign.strategy?.description} ({a.campaign.strategy?.ageMin}-{a.campaign.strategy?.ageMax})</div>
                <div className="font-mono text-[10px] text-muted">Meta ID: {a.campaign.metaCampaignId}</div>
              </div>
            </div>
          )}
          {a.type === "EMAIL" && (
            <>
              {edit.originalSnippet && <div className="rounded-md border border-line bg-bg/60 p-2 text-xs text-muted">De {edit.originalFrom}: “{edit.originalSnippet}”</div>}
              <Input value={edit.to} onChange={(e) => setEdit({ ...edit, to: e.target.value })} />
              <Input value={edit.subject} onChange={(e) => setEdit({ ...edit, subject: e.target.value })} />
              <Textarea rows={7} value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} />
            </>
          )}
          {a.type === "CHARGE" && (
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <div><span className="text-muted">Cliente:</span> {edit.customer?.name} ({edit.customer?.cpfCnpj})</div>
              <div><span className="text-muted">E-mail:</span> {edit.customer?.email || "-"} {edit.sendEmail && <Badge tone="violet">enviar link</Badge>}</div>
              <div><span className="text-muted">Forma:</span> {edit.billingType}</div>
              <label className="flex items-center gap-2"><span className="text-muted">Valor:</span><Input type="number" step="0.01" value={edit.value} onChange={(e) => setEdit({ ...edit, value: e.target.value })} className="py-1" /></label>
              <label className="flex items-center gap-2"><span className="text-muted">Vencimento:</span><Input type="date" value={edit.dueDate} onChange={(e) => setEdit({ ...edit, dueDate: e.target.value })} className="py-1" /></label>
              <label className="flex items-center gap-2"><span className="text-muted">Descrição:</span><Input value={edit.description ?? ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} className="py-1" /></label>
            </div>
          )}
          {a.type === "IG_REPLY" && (
            <>
              <div className="rounded-md border border-line bg-bg/60 p-2 text-xs text-muted">“{edit.original}”</div>
              <Textarea rows={3} value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} />
            </>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="success" loading={busy === "approve"} disabled={!!busy} onClick={() => act("approve")}>
          {a.status === "FAILED" ? <RotateCcw className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />} {a.status === "FAILED" ? "Tentar novamente" : m.action}
        </Button>
        <Button size="sm" variant="danger" loading={busy === "reject"} disabled={!!busy} onClick={() => act("reject")}>
          <X className="h-3.5 w-3.5" /> Rejeitar
        </Button>
      </div>
    </div>
  );
}

export function ApprovalQueue({ compact }: { compact?: boolean }) {
  const { data, error, loading, reload } = useApi<Approval[]>("/api/approvals?status=PENDING");
  const { toast, node } = useToast();
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  const items = compact ? (data ?? []).slice(0, 8) : data ?? [];
  return (
    <div className="space-y-2">
      {node}
      {items.length === 0 ? <Empty>Nada aguardando aprovação. 🎯</Empty> : items.map((a) => <Item key={a.id} a={a} onDone={reload} toast={toast} />)}
    </div>
  );
}
