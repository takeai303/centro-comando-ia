"use client";
// Até 4 conexões de WhatsApp simultâneas (Evolution API), cada uma atendida por um Agente de IA
import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, QrCode, Trash2, Save, RefreshCw, Bot } from "lucide-react";
import { apiFetch, Badge, Button, Card, Input, Label, Select } from "@/components/ui";
import { WhatsAppLogo } from "@/components/BrandLogos";
import { useSession } from "@/components/SessionProvider";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Toast = (t: string, tone?: "ok" | "bad") => void;

function ConnRow({ c, agents, toast, reload }: { c: any; agents: any[]; toast: Toast; reload: () => void }) {
  const session = useSession();
  const admin = session.isSuperAdmin; // servidor Evolution próprio: só o administrador da plataforma configura
  const [f, setF] = useState({ name: c.name, url: c.url, apiKey: c.apiKey, agentId: c.agentId ?? "" });
  const [st, setSt] = useState<any>(null);
  const [busy, setBusy] = useState("");
  useEffect(() => { apiFetch<any>(`/api/whatsapp/connections/${c.id}`).then(setSt).catch(() => setSt({ state: "none" })); }, [c.id]);
  useEffect(() => {
    if (!st?.qr) return;
    const t = setInterval(() => apiFetch<any>(`/api/whatsapp/connections/${c.id}`).then((s) => { if (s.state === "open") { setSt(s); toast(`${c.name} conectada ✅`); reload(); } }).catch(() => {}), 5000);
    return () => clearInterval(t);
  }, [st?.qr, c.id, c.name, toast, reload]);
  async function save() {
    setBusy("save");
    try { await apiFetch(`/api/whatsapp/connections/${c.id}`, { method: "PATCH", json: f }); toast("Conexão salva."); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function connect() {
    setBusy("qr");
    try { await apiFetch(`/api/whatsapp/connections/${c.id}`, { method: "PATCH", json: f }); setSt(await apiFetch<any>(`/api/whatsapp/connections/${c.id}`, { method: "POST" })); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function remove() {
    if (!confirm(`Remover ${c.name}? O número será desconectado.`)) return;
    await apiFetch(`/api/whatsapp/connections/${c.id}`, { method: "DELETE" }).catch((e) => toast((e as Error).message, "bad"));
    reload();
  }
  const open = st?.state === "open";
  return (
    <div className="rounded-2xl border border-line p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#25D366]/15"><WhatsAppLogo className="h-5 w-5" /></span>
        <b>Conexão {c.slot}</b>
        <Badge tone={open ? "ok" : "neutral"}>{open ? `● Conectado ${st?.number ? `· +${st.number}` : ""}` : st ? "Desconectado" : "…"}</Badge>
        <Button size="sm" variant="ghost" className="ml-auto text-bad" onClick={remove}><Trash2 className="h-3.5 w-3.5" /></Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div><Label>Nome da conexão</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex.: Comercial" /></div>
        <div><Label>Agente de IA que atende</Label><Select value={f.agentId} onChange={(e) => setF({ ...f, agentId: e.target.value })}><option value="">Prompt padrão (Treinamento)</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></div>
        {admin && <>
          <div><Label hint="vazio = servidor da plataforma">URL da Evolution API</Label><Input value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://evolution.seudominio.com" /></div>
          <div><Label>API Key</Label><Input type="password" value={f.apiKey} onChange={(e) => setF({ ...f, apiKey: e.target.value })} /></div>
          <div className="sm:col-span-2"><Label>Instância</Label><Input value={c.instance} readOnly className="font-mono text-xs opacity-70" /></div>
        </>}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" onClick={save} loading={busy === "save"}><Save className="h-3.5 w-3.5" /> Salvar</Button>
        {!open && <Button size="sm" variant="ghost" onClick={connect} loading={busy === "qr"}><QrCode className="h-3.5 w-3.5" /> Gerar QR Code</Button>}
        <Button size="sm" variant="ghost" onClick={() => apiFetch<any>(`/api/whatsapp/connections/${c.id}`).then(setSt).catch(() => {})}><RefreshCw className="h-3.5 w-3.5" /></Button>
      </div>
      {st?.qr && !open && (
        <div className="mt-3 flex items-center gap-3 rounded-xl bg-white p-3">
          <img src={st.qr.startsWith("data:") ? st.qr : `data:image/png;base64,${st.qr}`} alt="QR Code" className="h-44 w-44" />
          <p className="text-xs text-slate-600">No celular: WhatsApp → Aparelhos conectados → Conectar aparelho e aponte para o QR Code.{st.pairingCode ? <><br />Código: <b>{st.pairingCode}</b></> : null}</p>
        </div>
      )}
    </div>
  );
}

export function WaConnections({ toast }: { toast: Toast }) {
  const [d, setD] = useState<any>(null);
  const [agents, setAgents] = useState<any[]>([]);
  const [mainAgent, setMainAgent] = useState("");
  const reload = () => apiFetch<any>("/api/whatsapp/connections").then((r) => { setD(r); setMainAgent(r.main.agentId ?? ""); }).catch(() => setD(false));
  useEffect(() => { reload(); apiFetch<any[]>("/api/agents").then(setAgents).catch(() => {}); }, []);
  if (d === false) return null;
  async function add() {
    try { await apiFetch("/api/whatsapp/connections", { method: "POST", json: {} }); reload(); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  async function saveMain(v: string) {
    setMainAgent(v);
    await apiFetch("/api/whatsapp/connections", { method: "POST", json: { mainAgentId: v } }).then(() => toast("Agente da conexão principal salvo.")).catch((e) => toast((e as Error).message, "bad"));
  }
  return (
    <Card className="lg:col-span-2" title={<span className="flex items-center gap-2"><WhatsAppLogo className="h-4 w-4" /> Conexões de WhatsApp (até 4 números)</span>}
      actions={<Link href="/agentes" className="flex items-center gap-1 text-xs text-accent"><Bot className="h-3.5 w-3.5" /> Agentes de IA</Link>}>
      {!d ? <p className="text-sm text-muted">Carregando…</p> : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-accent/30 bg-accent/5 p-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#25D366]/15"><WhatsAppLogo className="h-5 w-5" /></span>
            <div><b>Conexão 1 (principal)</b><div className="text-xs text-muted">{d.main.number ? `+${d.main.number}` : "Conecte pelo ícone do WhatsApp no menu"}</div></div>
            <div className="ml-auto w-64"><Select value={mainAgent} onChange={(e) => saveMain(e.target.value)}><option value="">Prompt padrão (Treinamento)</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></div>
            <Link href="/whatsapp"><Button size="sm" variant="ghost">QR Code / Status</Button></Link>
          </div>
          <div className="grid gap-3 xl:grid-cols-2">
            {d.connections.map((c: any) => <ConnRow key={c.id} c={c} agents={agents} toast={toast} reload={reload} />)}
          </div>
          {d.connections.length < 3 && <Button variant="ghost" onClick={add}><Plus className="h-4 w-4" /> Adicionar Conexão {[2, 3, 4].find((s) => !d.connections.some((c: any) => c.slot === s))}</Button>}
          <p className="text-[11px] text-muted">Para conectar é só clicar em “Gerar QR Code” e ler com o WhatsApp do número. As conversas mostram no CRM por qual conexão o cliente entrou, e a IA responde pelo mesmo número.</p>
        </div>
      )}
    </Card>
  );
}
