"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Send, Building, Users, MessagesSquare, BellRing, Video, Palette } from "lucide-react";
import { AgentFace } from "@/components/AgentFace";
import { OFFICE_THEMES } from "@/components/OfficeMap";
import { PageHeader } from "@/components/PageHeader";
import { useSession } from "@/components/SessionProvider";
import { apiFetch, Button, Card, Input, Label, Select, useToast } from "@/components/ui";
import { cn, dateTimeBR } from "@/lib/format";
import { OfficeCanvas } from "@/components/OfficeCanvas";
import { SpecialistsTeam } from "@/components/SpecialistsTeam";
import { useHasModule } from "@/components/SessionProvider";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Member = { id: string; name: string; sector: "diretoria" | "comercial" | "contabilidade"; role: string; status: "online" | "atendimento" | "offline"; lastSeenAt: string | null; hasLogin: boolean; ai?: boolean; photo?: string; face?: string; real?: string };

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
  const [team, setTeam] = useState<{ me: string; members: Member[]; live?: any[] } | null>(null);
  const [msgs, setMsgs] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [myStatus, setMyStatus] = useState<"online" | "atendimento">("online");
  const [cfg, setCfg] = useState<{ group: string; groups: { id: string; subject: string }[]; theme?: string } | null>(null);
  const [meet, setMeet] = useState({ provider: "meet" as "meet" | "teams", title: "Reunião da equipe", link: "", start: "" });
  const [meetBusy, setMeetBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const { toast, node } = useToast();
  const isAdmin = session.role !== "vendedor" && session.role !== "contador";
  const has = useHasModule();
  const showSpecialists = isAdmin && (has("especialistas") || session.isMasterOrg);
  useEffect(() => { if (showSpecialists && window.location.hash === "#especialistas") setTimeout(() => document.getElementById("especialistas")?.scrollIntoView({ behavior: "smooth" }), 400); }, [showSpecialists]);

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
  useEffect(() => { apiFetch<any>("/api/team/settings").then(setCfg).catch(() => {}); }, []);
  async function saveTheme(theme: string) {
    setCfg((c) => (c ? { ...c, theme } : c));
    await apiFetch("/api/team/settings", { method: "POST", json: { theme } }).then(() => toast("Modelo do escritório salvo.")).catch((e) => toast((e as Error).message, "bad"));
  }
  async function sendMeeting() {
    setMeetBusy(true);
    try {
      const r = await apiFetch<any>("/api/team/meeting", { method: "POST", json: { ...meet, start: meet.start ? new Date(meet.start).toISOString() : undefined } });
      toast(`Link enviado para o time${r.sentWhatsApp ? ` e para ${r.sentWhatsApp} WhatsApp(s)` : ""}.`);
      window.open(r.link, "_blank");
    } catch (e) { toast((e as Error).message, "bad"); } finally { setMeetBusy(false); }
  }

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
      <PageHeader title="Escritório Virtual" subtitle={`${online} pessoa(s) online agora. Cada membro aparece na sua mesa; a bolinha mostra se está Online, Em Atendimento ou Offline.`}
        actions={<div className="flex rounded-xl border border-line bg-panel p-1">
          {(["online", "atendimento"] as const).map((s) => <button key={s} onClick={() => setStatus(s)} className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold", myStatus === s ? "bg-accent text-on-accent" : "text-muted")}><span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS[s].c }} />{STATUS[s].l}</button>)}
        </div>} />
      {/* Escritório na largura toda da tela */}
      {cfg && <div className="mb-4"><OfficeCanvas key={cfg.theme ?? "moderno"} theme={cfg.theme} members={team?.members ?? []} me={team?.me} orgName={session.orgName === "Matriz" && session.isMasterOrg ? "Scala AI" : session.orgName}
        logoUrl={session.isMasterOrg ? "/brand/scala-logo.png" : session.hasLogo ? `/api/org/logo/${session.orgId}?v=${session.logoVersion}` : null} /></div>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <Card title={`🔴 Atendimentos ao vivo (${team?.live?.length ?? 0})`}>
            {!team?.live?.length ? <p className="text-sm text-muted">Ninguém em atendimento agora. Quando um cliente conversar, aparece aqui em tempo real quem está atendendo: IA ou vendedor.</p> : (
              <div className="grid gap-2 md:grid-cols-2">
                {team.live.map((l: any) => (
                  <Link key={l.contactId} href={`/crm?view=conversas&c=${l.contactId}`} className="flex items-center gap-3 rounded-xl border border-line p-2.5 text-sm transition hover:border-accent/50">
                    <span className="relative shrink-0">
                      {l.by === "ia" ? <AgentFace name={l.who} avatarUrl={l.face} size={36} badge={false} /> : l.photo ? <img src={l.photo} alt="" className="h-9 w-9 rounded-full object-cover" /> : <Sprite name={l.who} />}
                      <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-bad opacity-60" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-bad" /></span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate">{l.contact}</b>
                      <span className="text-xs text-muted">{l.who} · {l.by === "ia" ? "IA" : "Humano"} · {l.connLabel || l.channel}</span>
                    </span>
                    <span className="text-[11px] text-muted">{new Date(l.at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                  </Link>
                ))}
              </div>
            )}
          </Card>
          {isAdmin && (
            <Card title="Modelo do escritório" icon={<Palette className="h-4 w-4" />}>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
                {OFFICE_THEMES.map((t) => (
                  <button key={t.id} onClick={() => saveTheme(t.id)} className={cn("rounded-xl border p-2 text-left transition", (cfg?.theme ?? "moderno") === t.id ? "border-accent bg-accent/10" : "border-line hover:border-accent/40")}>
                    <div className="mb-1.5 flex h-10 overflow-hidden rounded-lg" style={{ background: `linear-gradient(135deg, ${t.sky[0]}, ${t.sky[1]})` }}>
                      <span className="m-1.5 flex-1 rounded" style={{ background: t.floor[0], boxShadow: `inset 0 -6px 0 ${t.wall[2]}` }} />
                    </div>
                    <b className="block text-xs">{t.name}</b><span className="text-[11px] text-muted">{t.desc}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted">A logo da sua empresa (Configurações) aparece no letreiro da recepção em todos os modelos.</p>
            </Card>
          )}
          <Card title="Reunião com o time (Google Meet ou Teams)" icon={<Video className="h-4 w-4" />}>
            <div className="mb-2 flex gap-1 rounded-xl border border-line p-1">
              {([["meet", "Google Meet"], ["teams", "Microsoft Teams"]] as const).map(([k, l]) => <button key={k} onClick={() => setMeet({ ...meet, provider: k })} className={cn("flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold", meet.provider === k ? "bg-accent text-on-accent" : "text-muted")}>{l}</button>)}
            </div>
            <div className="grid gap-2 md:grid-cols-2">
              <div><Label>Assunto</Label><Input value={meet.title} onChange={(e) => setMeet({ ...meet, title: e.target.value })} /></div>
              <div><Label>Quando (vazio = agora)</Label><Input type="datetime-local" value={meet.start} onChange={(e) => setMeet({ ...meet, start: e.target.value })} /></div>
            </div>
            {meet.provider === "teams" ? (
              <div className="mt-2"><Label>Link da reunião do Teams</Label>
                <div className="flex gap-2"><Input placeholder="https://teams.microsoft.com/..." value={meet.link} onChange={(e) => setMeet({ ...meet, link: e.target.value })} />
                  <a href="https://teams.microsoft.com/l/meeting/new" target="_blank" rel="noreferrer"><Button variant="ghost">Criar no Teams</Button></a></div>
                <p className="mt-1 text-[11px] text-muted">Crie a reunião no Teams, copie o link e cole aqui.</p>
              </div>
            ) : <p className="mt-2 text-[11px] text-muted">O link do Meet é criado pela sua Google Agenda conectada e todos recebem o convite por e-mail.</p>}
            <Button className="mt-3" loading={meetBusy} onClick={sendMeeting}><Send className="h-4 w-4" /> Enviar link para o time</Button>
            <p className="mt-1 text-[11px] text-muted">Vai para o chat da equipe, para o WhatsApp de cada vendedor e para o grupo de avisos (se configurado).</p>
          </Card>
          <Card title="Equipe" icon={<Users className="h-4 w-4" />}>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(team?.members ?? []).map((m) => (
                <div key={m.id} className="flex items-center gap-2 rounded-xl border border-line p-2">
                  {m.ai ? <AgentFace name={m.name} avatarUrl={m.face} realSrc={m.real} size={44} badge={false} /> : m.photo ? <img src={m.photo} alt="" className={cn("h-11 w-11 rounded-full object-cover", m.status === "offline" && "opacity-50 grayscale")} /> : <Sprite name={m.name} off={m.status === "offline"} />}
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
      {showSpecialists && <div className="mt-6"><SpecialistsTeam embedded /></div>}
    </>
  );
}
