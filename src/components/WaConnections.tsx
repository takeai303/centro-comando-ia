"use client";
// Conexões de WhatsApp (QR Codes) do cliente: mostra só os slots liberados no plano (1 a 4).
// Cada slot: Nome · Agente de IA · Gerar QR Code · ↻ status · selo Conectado/Desconectado.
// Servidor/chave da Evolution ficam só na Matriz (o cliente nunca vê URL, API Key ou instância).
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { QrCode, RefreshCw, Bot, Unplug, Sparkles, Lock } from "lucide-react";
import { apiFetch, Badge, Button, Card, Input, Label, Modal, Select } from "@/components/ui";
import { WhatsAppLogo } from "@/components/BrandLogos";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Toast = (t: string, tone?: "ok" | "bad") => void;
type St = { state: string; qr?: string; pairingCode?: string; number?: string };
const brl = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Slot({ slot, conn, main, agents, toast, reload, onState }: {
  slot: number; conn?: any; main?: { agentId: string | null; name: string; number: string }; agents: any[];
  toast: Toast; reload: () => void; onState: (slot: number, open: boolean) => void;
}) {
  const isMain = slot === 1;
  const [name, setName] = useState<string>(isMain ? main?.name || "" : conn?.name ?? "");
  const [agentId, setAgentId] = useState<string>((isMain ? main?.agentId : conn?.agentId) ?? "");
  const [st, setSt] = useState<St | null>(null);
  const [busy, setBusy] = useState("");
  const [polling, setPolling] = useState(false);
  const statusUrl = (qr: boolean) => isMain ? `/api/whatsapp/status${qr ? "?qr=1" : ""}` : conn ? `/api/whatsapp/connections/${conn.id}${qr ? "?qr=1" : ""}` : "";

  const refresh = useCallback(async (qr = false) => {
    const url = statusUrl(qr);
    if (!url) { setSt({ state: "none" }); return null; }
    try {
      const s = await apiFetch<St>(url);
      setSt((p) => ({ ...s, qr: s.qr ?? (s.state === "open" ? undefined : p?.qr) }));
      return s;
    } catch { setSt({ state: "none" }); return null; }
  }, [isMain, conn?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { refresh(false); }, [refresh]);
  useEffect(() => { onState(slot, st?.state === "open"); }, [st?.state, slot, onState]);
  const n = useRef(0);
  useEffect(() => {
    if (!polling) return;
    n.current = 0;
    const t = setInterval(async () => {
      n.current++;
      const s = await refresh(n.current % 6 === 0); // o QR do WhatsApp expira: renova a cada ~24s
      if (s?.state === "open") { setPolling(false); toast(`${name || `Conexão ${slot}`} conectada ✅`); }
      if (n.current > 90) setPolling(false);
    }, 4000);
    return () => clearInterval(t);
  }, [polling, refresh, toast, name, slot]);

  async function saveName() {
    try {
      if (isMain) await apiFetch("/api/whatsapp/connections", { method: "POST", json: { mainName: name } });
      else if (conn) await apiFetch(`/api/whatsapp/connections/${conn.id}`, { method: "PATCH", json: { name } });
    } catch (e) { toast((e as Error).message, "bad"); }
  }
  async function saveAgent(v: string) {
    setAgentId(v);
    try {
      if (isMain) await apiFetch("/api/whatsapp/connections", { method: "POST", json: { mainAgentId: v } });
      else if (conn) await apiFetch(`/api/whatsapp/connections/${conn.id}`, { method: "PATCH", json: { agentId: v } });
      else return;
      toast("Agente da conexão salvo.");
    } catch (e) { toast((e as Error).message, "bad"); }
  }
  async function generate() {
    setBusy("qr");
    try {
      let s: St;
      if (isMain) s = await apiFetch<St>("/api/whatsapp/connect", { method: "POST" });
      else {
        // Cria a conexão no servidor mestre (instância scala_<empresa>_<número>) e já pede o QR Code
        const c = conn ?? await apiFetch<any>("/api/whatsapp/connections", { method: "POST", json: { slot, name: name || `Conexão ${slot}`, agentId: agentId || null } });
        s = await apiFetch<St>(`/api/whatsapp/connections/${c.id}`, { method: "POST" });
        if (!conn) reload();
      }
      setSt(s);
      if (s.state !== "open") setPolling(true);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function disconnect() {
    if (!confirm(`Desconectar ${name || `Conexão ${slot}`}? O número deixa de ser atendido pela IA.`)) return;
    setBusy("off");
    try {
      if (isMain) await apiFetch("/api/whatsapp/disconnect", { method: "POST" });
      else if (conn) { await apiFetch(`/api/whatsapp/connections/${conn.id}`, { method: "DELETE" }); reload(); }
      toast("WhatsApp desconectado.");
      await refresh(false);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }

  const open = st?.state === "open";
  return (
    <div className={`rounded-2xl border p-3 ${open ? "border-ok/40 bg-ok/5" : "border-line"}`}>
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#25D366]/15"><WhatsAppLogo className="h-5 w-5" /></span>
        <b>Conexão {slot}{isMain ? " (principal)" : ""}</b>
        <span className="ml-auto"><Badge tone={open ? "ok" : "neutral"}>{!st ? "…" : open ? `● Conectado${st.number ? ` · +${st.number}` : isMain && main?.number ? ` · +${main.number}` : ""}` : "○ Desconectado"}</Badge></span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div><Label>Nome da Conexão</Label><Input value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} placeholder={isMain ? "Ex.: Atendimento" : "Ex.: Comercial"} /></div>
        <div><Label>Agente de IA que atende</Label>
          <Select value={agentId} onChange={(e) => saveAgent(e.target.value)}>
            <option value="">Prompt padrão (Treinamento)</option>
            {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {!open && <Button size="sm" onClick={generate} loading={busy === "qr"}><QrCode className="h-3.5 w-3.5" /> Gerar QR Code</Button>}
        <Button size="sm" variant="ghost" title="Atualizar status" onClick={() => refresh(false)}><RefreshCw className="h-3.5 w-3.5" /></Button>
        {open && <Button size="sm" variant="ghost" className="ml-auto text-xs text-muted" onClick={disconnect} loading={busy === "off"}><Unplug className="h-3.5 w-3.5" /> Desconectar</Button>}
        {polling && !open && <span className="text-xs text-muted">aguardando leitura do QR Code…</span>}
      </div>
      {st?.qr && !open && (
        <div className="mt-3 flex flex-col items-center gap-3 rounded-xl bg-white p-3 sm:flex-row sm:items-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={st.qr.startsWith("data:") ? st.qr : `data:image/png;base64,${st.qr}`} alt="QR Code WhatsApp" className="h-48 w-48" />
          <ol className="list-decimal space-y-1 pl-5 text-xs text-slate-600">
            <li>Abra o <b>WhatsApp</b> no celular da empresa.</li>
            <li>Toque em <b>Mais opções (⋮)</b> ou <b>Configurações</b> → <b>Aparelhos conectados</b>.</li>
            <li>Toque em <b>Conectar um aparelho</b> e aponte a câmera para este QR Code.</li>
            {st.pairingCode && <li>Ou use o código: <b className="font-mono">{st.pairingCode}</b></li>}
          </ol>
        </div>
      )}
    </div>
  );
}

function BuyModal({ open, onClose, price, toast }: { open: boolean; onClose: () => void; price: number; toast: Toast }) {
  const [f, setF] = useState({ cpfCnpj: "", email: "", metodo: "pix" });
  const [busy, setBusy] = useState(false);
  async function buy() {
    setBusy(true);
    const win = window.open("", "_blank"); // abre já no clique (evita bloqueio de pop-up)
    try {
      const init = { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include" as const, body: JSON.stringify(f) };
      let res = await fetch("/.netlify/functions/asaas-buy-addon-whatsapp", init);
      if (res.status === 404) res = await fetch("/api/whatsapp/addon", init); // ambiente local
      const r = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(r.error || "Não foi possível gerar a cobrança.");
      if (r.invoiceUrl) { if (win) win.location.href = r.invoiceUrl; else window.location.href = r.invoiceUrl; }
      else win?.close();
      toast(r.invoiceUrl ? "Fatura aberta em nova aba. Assim que o pagamento for confirmado, a nova conexão é liberada automaticamente." : "Assinatura criada! A fatura será enviada por e-mail; após o pagamento a conexão é liberada automaticamente.");
      onClose();
    } catch (e) { win?.close(); toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Liberar +1 Conexão WhatsApp">
      <div className="space-y-3">
        <p className="text-sm text-muted">Assinatura mensal de <b className="text-ink">R$ {brl(price)}/mês</b> por conexão adicional. Assim que o pagamento for confirmado (Pix Automático ou cartão de crédito), o novo QR Code é liberado aqui automaticamente.</p>
        <div className="grid grid-cols-2 gap-2">{(["pix", "cartao"] as const).map((m) => <button type="button" key={m} onClick={() => setF({ ...f, metodo: m })} className={`rounded-xl border-2 p-2 text-sm font-semibold ${f.metodo === m ? "border-accent bg-accent/10" : "border-line"}`}>{m === "pix" ? "Pix Automático" : "Cartão de crédito"}</button>)}</div>
        <div><Label>CPF ou CNPJ (para a cobrança)</Label><Input value={f.cpfCnpj} onChange={(e) => setF({ ...f, cpfCnpj: e.target.value })} placeholder="000.000.000-00" inputMode="numeric" /></div>
        <div><Label>E-mail para receber a fatura</Label><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="financeiro@empresa.com" /></div>
        <Button className="w-full py-3" onClick={buy} loading={busy}><Sparkles className="h-4 w-4" /> Ir para o pagamento (R$ {brl(price)}/mês)</Button>
      </div>
    </Modal>
  );
}

export function WaConnections({ toast, className = "lg:col-span-2" }: { toast: Toast; className?: string }) {
  const [d, setD] = useState<any>(null);
  const [agents, setAgents] = useState<any[]>([]);
  const [openSlots, setOpenSlots] = useState<Record<number, boolean>>({});
  const [buy, setBuy] = useState(false);
  const reload = useCallback(() => { apiFetch<any>("/api/whatsapp/connections").then(setD).catch(() => setD(false)); }, []);
  useEffect(() => { reload(); apiFetch<any[]>("/api/agents").then(setAgents).catch(() => {}); }, [reload]);
  const onState = useCallback((slot: number, open: boolean) => setOpenSlots((p) => (p[slot] === open ? p : { ...p, [slot]: open })), []);
  if (d === false) return null;
  const limit: number = d?.limit ?? 1;
  const used = Object.entries(openSlots).filter(([s, o]) => o && Number(s) <= limit).length;
  return (
    <Card className={className} title={<span className="flex items-center gap-2"><WhatsAppLogo className="h-4 w-4" /> Conexões de WhatsApp</span>}
      actions={<Link href="/agentes" className="flex items-center gap-1 text-xs text-accent"><Bot className="h-3.5 w-3.5" /> Agentes de IA</Link>}>
      {!d ? <p className="text-sm text-muted">Carregando…</p> : (
        <div className="space-y-3">
          {limit < 4 && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-accent/30 bg-gradient-to-r from-accent/10 to-[#25D366]/10 p-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#25D366]/20"><WhatsAppLogo className="h-5 w-5" /></span>
              <p className="min-w-[220px] flex-1 text-sm">Você está usando <b>{used}</b> de <b>{limit}</b> {limit === 1 ? "conexão" : "conexões"} de WhatsApp. Precisa conectar mais um número para sua equipe?</p>
              {d.canBuy
                ? <Button onClick={() => setBuy(true)}><Sparkles className="h-4 w-4" /> Liberar +1 Conexão WhatsApp (R$ {brl(d.price)}/mês)</Button>
                : <span className="flex items-center gap-1 text-xs text-muted"><Lock className="h-3.5 w-3.5" /> Fale com o suporte para liberar mais conexões</span>}
            </div>
          )}
          <div className="grid gap-3 xl:grid-cols-2">
            {Array.from({ length: limit }, (_, i) => i + 1).map((slot) => (
              <Slot key={slot === 1 ? "main" : (d.connections.find((c: any) => c.slot === slot)?.id ?? `s${slot}`)} slot={slot}
                conn={d.connections.find((c: any) => c.slot === slot)} main={d.main} agents={agents} toast={toast} reload={reload} onState={onState} />
            ))}
          </div>
          <p className="text-[11px] text-muted">Para conectar é só clicar em “Gerar QR Code” e ler com o WhatsApp do número. As conversas mostram no CRM por qual conexão o cliente entrou, e a IA responde pelo mesmo número.</p>
        </div>
      )}
      <BuyModal open={buy} onClose={() => setBuy(false)} price={d?.price ?? 49.9} toast={toast} />
    </Card>
  );
}
