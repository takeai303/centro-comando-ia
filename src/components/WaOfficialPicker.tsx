"use client";
// Disparo pela API Oficial do WhatsApp: escolhe um modelo aprovado pela Meta (ou cria um novo para aprovação)
import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, Copy, Plus, RefreshCw, ShieldCheck } from "lucide-react";
import { apiFetch, Badge, Button, Input, Label, Select, Textarea, useApi } from "./ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type OfficialPick = { name: string; lang: string; body: string } | null;
const ST: Record<string, { l: string; t: "ok" | "warn" | "bad" | "neutral" }> = { APPROVED: { l: "aprovado", t: "ok" }, PENDING: { l: "em análise", t: "warn" }, REJECTED: { l: "recusado", t: "bad" }, PAUSED: { l: "pausado", t: "bad" } };

export function WaOfficialPicker({ value, onChange, toast }: { value: OfficialPick; onChange: (v: OfficialPick) => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const { data, loading, reload } = useApi<any>("/api/wa-cloud");
  const [nt, setNt] = useState({ name: "", category: "MARKETING", text: "Olá {nome}! " });
  const [busy, setBusy] = useState("");
  if (loading && !data) return <div className="rounded-xl border border-line p-3 text-sm text-muted">Carregando a API Oficial…</div>;
  if (!data?.ready) return (
    <div className="space-y-2 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm">
      <b className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" /> Falta conectar a API Oficial ({(data?.missing ?? []).join(", ")})</b>
      <ol className="list-decimal space-y-1 pl-5 text-xs">
        <li>Em <b>developers.facebook.com</b> → seu app → <b>Adicionar produto → WhatsApp</b> e escolha o número.</li>
        <li>Copie o <b>Phone number ID</b> e o <b>WABA ID</b> (WhatsApp → Configuração da API).</li>
        <li>Em <b>Configurações do Negócio → Usuários do sistema</b>, gere um <b>token permanente</b> com whatsapp_business_messaging e whatsapp_business_management.</li>
        <li>Cole os 3 em <Link href="/configuracoes" className="text-accent underline">Configurações → WhatsApp API Oficial</Link>.</li>
        <li>No app da Meta → WhatsApp → Configuração → <b>Webhook</b>, cole:
          <div className="mt-1 flex items-center gap-1"><code className="truncate rounded bg-panel px-1.5 py-0.5">{data?.webhook?.url}</code><button onClick={() => { navigator.clipboard.writeText(data?.webhook?.url ?? ""); toast("Copiado."); }}><Copy className="h-3.5 w-3.5" /></button></div>
          <div className="mt-1 flex items-center gap-1">Verify token: <code className="rounded bg-panel px-1.5 py-0.5">{data?.webhook?.verify}</code><button onClick={() => { navigator.clipboard.writeText(data?.webhook?.verify ?? ""); toast("Copiado."); }}><Copy className="h-3.5 w-3.5" /></button></div>
          e marque o campo <b>messages</b>.</li>
      </ol>
      <Button size="sm" variant="ghost" onClick={reload}><RefreshCw className="h-3.5 w-3.5" /> Já configurei</Button>
    </div>
  );
  const list: any[] = Array.isArray(data.templates) ? data.templates : [];
  const approved = list.filter((t) => t.status === "APPROVED");
  const create = async () => {
    setBusy("create");
    try { await apiFetch("/api/wa-cloud", { method: "POST", json: { action: "create_template", ...nt } }); toast("Modelo enviado para a Meta aprovar (costuma levar de minutos a algumas horas)."); setNt({ name: "", category: "MARKETING", text: "Olá {nome}! " }); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  };
  return (
    <div className="space-y-3 rounded-xl border border-ok/40 bg-ok/5 p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <BadgeCheck className="h-4 w-4 text-ok" /> <b>API Oficial conectada</b>
        {data.phone?.display_phone_number && <span className="text-muted">{data.phone.verified_name} · {data.phone.display_phone_number}</span>}
        {data.phone?.quality_rating && <Badge tone={data.phone.quality_rating === "GREEN" ? "ok" : data.phone.quality_rating === "YELLOW" ? "warn" : "bad"}>qualidade {data.phone.quality_rating === "GREEN" ? "alta" : data.phone.quality_rating === "YELLOW" ? "média" : "baixa"}</Badge>}
        <Button size="sm" variant="ghost" className="ml-auto" onClick={async () => { setBusy("sub"); try { await apiFetch("/api/wa-cloud", { method: "POST", json: { action: "subscribe" } }); toast("Webhook ligado: as respostas dos clientes entram no CRM."); } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); } }} loading={busy === "sub"}>Ligar respostas no CRM</Button>
      </div>
      {data.templates?.error && <p className="text-xs text-bad">{data.templates.error}</p>}
      <div>
        <Label>Modelo aprovado para este disparo</Label>
        <Select value={value?.name ?? ""} onChange={(e) => { const t = approved.find((x) => x.name === e.target.value); onChange(t ? { name: t.name, lang: t.language, body: t.body } : null); }}>
          <option value="">Escolha um modelo aprovado…</option>
          {approved.map((t) => <option key={`${t.name}_${t.language}`} value={t.name}>{t.name} ({t.category === "MARKETING" ? "marketing" : "utilidade"})</option>)}
        </Select>
        {value && <p className="mt-1 whitespace-pre-wrap rounded-lg bg-panel p-2 text-xs">{value.body.replace("{{1}}", "{nome}")}</p>}
        <p className="mt-1 text-[11px] text-muted">Na API Oficial a primeira mensagem precisa ser um modelo aprovado pela Meta. O {"{{1}}"} recebe o primeiro nome do contato. A Meta cobra por conversa de marketing.</p>
      </div>
      {!!list.length && <div className="flex flex-wrap gap-1">{list.map((t) => <span key={`${t.name}${t.language}`} className="flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[11px]">{t.name} <Badge tone={ST[t.status]?.t ?? "neutral"}>{ST[t.status]?.l ?? t.status}</Badge></span>)}</div>}
      <details className="rounded-lg border border-line p-2">
        <summary className="cursor-pointer text-sm font-semibold"><Plus className="mr-1 inline h-4 w-4" />Criar modelo novo para aprovação</summary>
        <div className="mt-2 grid gap-2">
          <div className="grid gap-2 sm:grid-cols-[1fr_160px]">
            <Input placeholder="Nome (ex.: oferta_site_dezembro)" value={nt.name} onChange={(e) => setNt({ ...nt, name: e.target.value })} />
            <Select value={nt.category} onChange={(e) => setNt({ ...nt, category: e.target.value })}><option value="MARKETING">Marketing</option><option value="UTILITY">Utilidade</option></Select>
          </div>
          <Textarea rows={4} value={nt.text} onChange={(e) => setNt({ ...nt, text: e.target.value })} placeholder="Olá {nome}! ..." />
          <p className="text-[11px] text-muted">Use {"{nome}"} para o primeiro nome. Evite promessas exageradas e encurtadores de link para ser aprovado mais rápido.</p>
          <Button size="sm" onClick={create} loading={busy === "create"} disabled={!nt.name.trim() || !nt.text.trim()}>Enviar para aprovação</Button>
        </div>
      </details>
    </div>
  );
}
