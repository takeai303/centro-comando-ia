"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Send, Building, Users, MessagesSquare, BellRing } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { SectionTabs } from "@/components/SectionTabs";
import { useSession } from "@/components/SessionProvider";
import { apiFetch, Button, Card, Label, Select, useToast } from "@/components/ui";
import { cn, dateTimeBR } from "@/lib/format";
import { OfficeCanvas } from "@/components/OfficeCanvas";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Member = { id: string; name: string; sector: "diretoria" | "comercial" | "contabilidade"; role: string; status: "online" | "atendimento" | "offline"; lastSeenAt: string | null; hasLogin: boolean };

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const HAIR = ["#2b1b12", "#5a3a22", "#0f0f14", "#c58a3b", "#8a2f1c", "#e8d08a", "#3b3b46"];
const SKIN = ["#f2c9a0", "#e0ac7e", "#c68955", "#8d5a3b", "#f7d7b8"];
const SHIRT = ["#1e88e5", "#22c55e", "#ef4444", "#a855f7", "#f59e0b", "#14b8a6", "#ec4899", "#0ea5e9"];
const STATUS = { online: { c: "#22c55e", l: "Online" }, atendimento: { c: "#eab308", l: "Em atendimento" }, offline: { c: "#94a3b8", l: "Offline" } };

// Personagem em pixel-art (gerado a partir do nome)
function Sprite({ name, off }: { name: string; off?: boolean }) {
  const h = hash(name);
  const pal: Record<string, string> = { H: HAIR[h % HAIR.length], S: SKIN[(h >>> 3) % SKIN.length], C: SHIRT[(h >>> 6) % SHIRT.length], E: "#1b1b1b", M: "#b4534a", P: "#334155" };
  const rows = ["..HHHHHH..", ".HHHHHHHH.", ".HSSSSSSH.", ".SSESSESS.", ".SSSSSSSS.", "..SSMMSS..", "...SSSS...", ".CCCCCCCC.", "CCCCCCCCCC", "SCCCCCCCCS", ".CCCCCCCC.", ".PP....PP."];
  return (
    <svg viewBox="0 0 10 12" className={cn("h-12 w-10 drop-shadow-[0_3px_0_rgba(0,0,0,.25)]", off && "opacity-45 grayscale")} shapeRendering="crispEdges">
      {rows.flatMap((r, y) => [...r].map((ch, x) => (ch === "." ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={pal[ch]} />)))}
    </svg>
  );
}

export default function Page() {
  const session = useSession();
  const [team, setTeam] = useState<{ me: string; members: Member[] } | null>(null);
  const [msgs, setMsgs] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [myStatus, setMyStatus] = useState<"online" | "atendimento">("online");
  const [cfg, setCfg] = useState<{ group: string; groups: { id: string; subject: string }[] } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const { toast, node } = useToast();
  const isAdmin = session.role !== "vendedor" && session.role !== "contador";

  useEffect(() => {
    const load = () => apiFetch<any>("/api/team").then(setTeam).catch(() => {});
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    let last = "";
    const load = () => apiFetch<any[]>(`/api/team/messages${last ? `?after=${encodeURIComponent(last)}` : ""}`).then((r) => {
      if (!r.length) return;
      last = r[r.length - 1].createdAt;
      setMsgs((m) => [...m, ...r.filter((x) => !m.some((y) => y.id === x.id))]);
    }).catch(() => {});
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, []);
  const chatRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = chatRef.current; if (el) el.scrollTop = el.scrollHeight; }, [msgs.length]);
  useEffect(() => { if (isAdmin) apiFetch<any>("/api/team/settings").then(setCfg).catch(() => {}); }, [isAdmin]);

  async function send() {
    if (!text.trim()) return;
    const t = text; setText("");
    try { const m = await apiFetch<any>("/api/team/messages", { method: "POST", json: { text: t } }); setMsgs((x) => [...x, m]); }
    catch (e) { toast((e as Error).message, "bad"); setText(t); }
  }
  async function setStatus(s: "online" | "atendimento") {
    setMyStatus(s);
    await apiFetch("/api/team/presence", { method: "POST", json: { status: s } }).catch(() => {});
    apiFetch<any>("/api/team").then(setTeam).catch(() => {});
  }
  async function saveGroup(group: string) {
    setCfg((c) => (c ? { ...c, group } : c));
    await apiFetch("/api/team/settings", { method: "POST", json: { group } }).then(() => toast("Grupo de avisos salvo.")).catch((e) => toast((e as Error).message, "bad"));
  }

  const by = useMemo(() => {
    const ms = team?.members ?? [];
    const sort = (a: Member, b: Member) => ["online", "atendimento", "offline"].indexOf(a.status) - ["online", "atendimento", "offline"].indexOf(b.status);
    return { diretoria: ms.filter((m) => m.sector === "diretoria").sort(sort), comercial: ms.filter((m) => m.sector === "comercial").sort(sort), contabilidade: ms.filter((m) => m.sector === "contabilidade").sort(sort) };
  }, [team]);
  const online = (team?.members ?? []).filter((m) => m.status !== "offline").length;

  return (
    <>
      {node}
      <SectionTabs area="escritorio" />
      <PageHeader title="Escritório Virtual" subtitle={`${online} pessoa(s) online agora. Cada membro aparece na sua mesa; a bolinha mostra se está Online, Em Atendimento ou Offline.`}
        actions={<div className="flex rounded-xl border border-line bg-panel p-1">
          {(["online", "atendimento"] as const).map((s) => <button key={s} onClick={() => setStatus(s)} className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold", myStatus === s ? "bg-accent text-on-accent" : "text-muted")}><span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS[s].c }} />{STATUS[s].l}</button>)}
        </div>} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <OfficeCanvas members={team?.members ?? []} me={team?.me} orgName={session.orgName === "Matriz" && session.isMasterOrg ? "Scala AI" : session.orgName}
            logoUrl={session.isMasterOrg ? "/brand/scala-logo.png" : session.hasLogo ? `/api/org/logo/${session.orgId}?v=${session.logoVersion}` : null} />
          <Card title="Equipe" icon={<Users className="h-4 w-4" />}>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(team?.members ?? []).map((m) => (
                <div key={m.id} className="flex items-center gap-2 rounded-xl border border-line p-2">
                  <Sprite name={m.name} off={m.status === "offline"} />
                  <div className="min-w-0"><b className="block truncate text-sm">{m.name}</b><span className="flex items-center gap-1 text-[11px] text-muted"><span className="h-2 w-2 rounded-full" style={{ background: STATUS[m.status].c }} />{STATUS[m.status].l} · {m.role}</span>{m.lastSeenAt && m.status === "offline" && <span className="block text-[10px] text-muted">visto {dateTimeBR(m.lastSeenAt)}</span>}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Chat Geral da Equipe" icon={<MessagesSquare className="h-4 w-4" />}>
            <div className="flex h-[520px] flex-col">
              <div ref={chatRef} className="flex-1 space-y-2 overflow-y-auto pr-1">
                {!msgs.length && <p className="py-10 text-center text-sm text-muted">Nenhuma mensagem ainda. Diga oi para a equipe! 👋</p>}
                {msgs.map((m) => {
                  const mine = m.userId === session.userId;
                  if (m.role === "sistema") return <div key={m.id} className="mx-auto max-w-[90%] rounded-xl bg-green-500/12 px-3 py-2 text-center text-xs font-semibold text-green-700 dark:text-green-400">{m.text}<div className="text-[10px] font-normal opacity-70">{dateTimeBR(m.createdAt)}</div></div>;
                  return (
                    <div key={m.id} className={cn("flex gap-2", mine && "flex-row-reverse")}>
                      <div className="shrink-0 scale-75"><Sprite name={m.userName} /></div>
                      <div className={cn("max-w-[78%] rounded-2xl px-3 py-2 text-sm", mine ? "rounded-br-sm bg-accent text-on-accent" : "rounded-bl-sm bg-panel-2")}>
                        {!mine && <div className="text-[11px] font-bold opacity-80">{m.userName} <span className="font-normal opacity-70">· {m.role}</span></div>}
                        <div className="whitespace-pre-wrap">{m.text}</div>
                        <div className="mt-0.5 text-right text-[10px] opacity-60">{dateTimeBR(m.createdAt)}</div>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>
              <div className="mt-3 flex gap-2">
                <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Mensagem para a equipe…" className="min-w-0 flex-1 rounded-xl border border-line bg-bg/60 px-3 py-2.5 text-sm outline-none focus:border-accent/60" />
                <Button onClick={send} disabled={!text.trim()}><Send className="h-4 w-4" /></Button>
              </div>
            </div>
          </Card>
          {isAdmin && cfg && (
            <Card title="Avisos de vendas no WhatsApp" icon={<BellRing className="h-4 w-4" />}>
              <Label>Grupo que recebe “💰 Venda aprovada” (opcional)</Label>
              <Select value={cfg.group} onChange={(e) => saveGroup(e.target.value)}>
                <option value="">Não enviar para grupo</option>
                {cfg.groups.map((g) => <option key={g.id} value={g.id}>{g.subject}</option>)}
              </Select>
              <p className="mt-2 text-[11px] text-muted">Vendas do Asaas, Hotmart e PerfectPay aparecem no chat da equipe e, se escolher um grupo, também no WhatsApp (pela conexão principal).</p>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
