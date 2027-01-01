"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KanbanSquare, Plus, Settings2, Tags, Search, Phone, CalendarClock, Bot, UserRound, Send, Trash2, ArrowUp, ArrowDown, X, RefreshCw, Hand, Instagram, MessageCircle, Mic, MessageSquareText, Mail, Video } from "lucide-react";
import { sendSmsBr } from "@/lib/channels-client";
import { useSearchParams, useRouter } from "next/navigation";
import { WhatsAppLogo, InstagramLogo, FacebookLogo } from "@/components/BrandLogos";
import { brl } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Textarea, useToast } from "@/components/ui";
import { cn, dateTimeBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Stage = { id: string; name: string; color: string; position: number; systemKey: string | null };
type Tag = { id: string; name: string; color: string };
type Contact = {
  id: string; name: string; phone: string; email?: string; channel: "whatsapp" | "instagram" | "facebook" | "manual"; dealValue?: number; waConnection?: string; stageId: string | null; procedure: string;
  appointmentAt: string | null; tags: string[]; aiPaused: boolean; origin: string; notes: string; unread: number; lastMessageAt: string | null; lastMessagePreview: string; createdAt: string; attendant?: string; seen?: Seen | null;
};
type Board = { stages: Stage[]; contacts: Contact[]; tags: Tag[]; aiModel?: string | null; aiModelAt?: string | null };
type Toast = (t: string, tone?: "ok" | "bad") => void;

function ChannelIcon({ c, size = "h-3.5 w-3.5" }: { c: Contact["channel"]; size?: string }) {
  if (c === "whatsapp") return <WhatsAppLogo className={size} />;
  if (c === "instagram") return <InstagramLogo className={size} />;
  if (c === "facebook") return <FacebookLogo className={size} />;
  return <UserRound className={cn(size, "text-muted")} />;
}
const ORIGINS = ["Anúncios", "Instagram", "Facebook", "Site", "Orgânico / Direto"];
const ORIGIN_COLORS: Record<string, string> = { "Anúncios": "#f97316", Instagram: "#e1306c", Facebook: "#1877f2", Site: "#0ea5e9", "Orgânico / Direto": "#16a34a" };
function OriginChip({ origin }: { origin: string }) {
  const c = ORIGIN_COLORS[origin] ?? "#8b5cf6";
  return <span className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold" style={{ background: c + "1f", color: `color-mix(in srgb, ${c} 75%, var(--color-ink))`, border: `1px solid ${c}55` }}>📍 {origin}</span>;
}
const channelName = (c: string) => (c === "whatsapp" ? "WhatsApp" : c === "instagram" ? "Instagram" : c === "facebook" ? "Facebook" : "Manual");
const AVATAR_COLORS = ["#16a34a", "#7c3aed", "#2563eb", "#ea580c", "#db2777", "#0891b2", "#ca8a04"];
const avatarColor = (s: string) => AVATAR_COLORS[[...s].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AVATAR_COLORS.length];

function TagChip({ name, tags, onRemove }: { name: string; tags: Tag[]; onRemove?: () => void }) {
  const color = tags.find((t) => t.name === name)?.color ?? "#8b5cf6";
  return (
    <span className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium" style={{ background: color + "26", color: `color-mix(in srgb, ${color} 65%, var(--color-ink))`, border: `1px solid ${color}55` }}>
      {name}
      {onRemove && <button onClick={onRemove} className="opacity-70 hover:opacity-100"><X className="h-2.5 w-2.5" /></button>}
    </span>
  );
}

function ago(iso?: string | null) {
  if (!iso) return "";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

// Card premium (estilo Kanban da referência): avatar, título, prévia, etiquetas e rodapé com status
type Seen = { status: string; sentAt?: string; deliveredAt: string | null; readAt: string | null; playedAt: string | null };
const hm = (s: string | null | undefined) => (s ? new Date(s).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
// Quem visualizou a última mensagem enviada ao contato
function SeenBadge({ s, small }: { s?: Seen | null; small?: boolean }) {
  if (!s) return null;
  const cls = small ? "text-[10px]" : "text-[11px]";
  if (s.status === "ouvida") return <span className={cn("rounded-full bg-violet-500/15 px-2 py-0.5 font-semibold text-violet-600", cls)} title="Ouviu o áudio">🎧 Ouviu {hm(s.playedAt)}</span>;
  if (s.status === "lida") return <span className={cn("rounded-full bg-green-500/15 px-2 py-0.5 font-semibold text-green-600", cls)} title="Visualizou a última mensagem">👁️ Visualizou {hm(s.readAt)}</span>;
  if (s.status === "entregue") return <span className={cn("rounded-full bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-600", cls)} title="Recebeu, mas ainda não abriu (ou desligou a confirmação de leitura)">✓✓ Recebeu, não abriu</span>;
  return <span className={cn("rounded-full bg-slate-500/10 px-2 py-0.5 font-semibold text-muted", cls)} title="Enviada, ainda não chegou no celular">✓ Enviada</span>;
}

function CardItem({ c, tags, onOpen, onDragStart }: { c: Contact; tags: Tag[]; onOpen: () => void; onDragStart: (e: React.DragEvent) => void }) {
  const name = c.name || c.phone || "Sem nome";
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
  return (
    <div draggable onDragStart={onDragStart} onClick={onOpen}
      className="kanban-card group cursor-grab rounded-xl border border-line bg-panel-2/80 p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-lg active:cursor-grabbing">
      <div className="flex items-center gap-2">
        <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: avatarColor(name) }}>{initials}<span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-panel p-px"><ChannelIcon c={c.channel} size="h-3 w-3" /></span></span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold leading-tight">{name}</div>
          <div className="flex items-center gap-1 text-[10px] text-muted"><ChannelIcon c={c.channel} />{channelName(c.channel)}{c.phone ? ` · ${c.phone}` : ""}</div>
        </div>
        {c.unread > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] font-bold text-on-accent">{c.unread}</span>}
      </div>
      {c.procedure && <div className="mt-2 text-[13px] font-medium">{c.procedure}</div>}
      {c.lastMessagePreview && <div className="mt-1 line-clamp-3 text-[12px] leading-snug text-muted">{c.lastMessagePreview}</div>}
      {c.seen && <div className="mt-1.5"><SeenBadge s={c.seen} /></div>}
      {c.appointmentAt && <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-[#38bdf8]"><CalendarClock className="h-3 w-3" /> {dateTimeBR(c.appointmentAt)}</div>}
      <div className="mt-2 flex items-center gap-2">
        <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-600">● {c.aiPaused ? "Humano" : "Atendendo"}</span>
        <span className={cn("text-[11px] font-semibold", c.dealValue ? "text-accent" : "text-muted")}>{c.dealValue ? brl(c.dealValue) : "Sem valor"}</span>
        <button onClick={(e) => { e.stopPropagation(); onOpen(); }} className="btn-primary ml-auto rounded-lg px-2.5 py-1 text-[11px] font-semibold">👁 Abrir</button>
      </div>
      <div className="mt-1.5 text-[10px] text-muted">{ago(c.lastMessageAt ?? c.createdAt)}</div>
      <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-line pt-2">
        <OriginChip origin={c.origin || "Orgânico / Direto"} />
        {c.tags.map((t) => <TagChip key={t} name={t} tags={tags} />)}
        <span className="ml-auto">{c.aiPaused ? <Badge tone="warn">● Humano</Badge> : <Badge tone="ok">● IA</Badge>}</span>
      </div>
    </div>
  );
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
function fmtPhoneBr(raw: string) {
  const d = String(raw).replace(/\D/g, "");
  const m = d.match(/^(55)?(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `${m[1] ? "+55 " : ""}(${m[2]}) ${m[3]}-${m[4]}` : raw;
}

// Painel grande do cliente (estilo perfil): foto/iniciais, nome, contatos, etiquetas e a próxima reunião em destaque
function ProfileHero({ form, meeting, tags, onSms }: { form: any; meeting: { title: string; start: string; end: string; meetLink: string | null } | null; tags: Tag[]; onSms: () => void }) {
  const name = form.name || form.phone || "Lead";
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w: string) => w[0]?.toUpperCase()).join("") || "?";
  const handle = form.channel === "instagram" ? (form.externalId?.startsWith("mc_") ? "Instagram (ManyChat)" : "Instagram Direct") : form.phone ? fmtPhoneBr(form.phone) : channelName(form.channel);
  const when = meeting?.start ?? form.appointmentAt;
  const d = when ? new Date(when) : null;
  const future = d ? d.getTime() > Date.now() - 3600_000 : false;
  const wa = form.channel === "whatsapp" && form.phone ? `https://wa.me/${String(form.phone).replace(/\D/g, "")}` : null;
  return (
    <div className="rounded-2xl border border-line bg-gradient-to-b from-panel-2/70 to-transparent p-4 text-center">
      <div className="relative mx-auto h-24 w-24">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-accent-2 to-accent text-3xl font-bold text-white shadow-[0_10px_30px_color-mix(in_srgb,var(--color-accent-2)_45%,transparent)] ring-4 ring-panel">{initials}</div>
        <span className={cn("absolute bottom-1 right-1 h-4 w-4 rounded-full ring-4 ring-panel", form.aiPaused ? "bg-warn" : "bg-ok")} title={form.aiPaused ? "Atendimento humano" : "IA atendendo"} />
      </div>
      <div className="mt-3 text-xl font-bold leading-tight">{name}</div>
      <div className="text-sm text-muted">{handle}</div>
      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        {form.procedure && <span className="rounded-full border border-line bg-bg/50 px-2.5 py-1 text-xs">{form.procedure}</span>}
        <span className="rounded-full border border-line bg-bg/50 px-2.5 py-1 text-xs">{form.origin || "Orgânico / Direto"}</span>
        {(form.tags ?? []).slice(0, 4).map((t: string) => <TagChip key={t} name={t} tags={tags} />)}
      </div>
      <div className="mt-4 flex justify-center gap-2">
        {wa && <a href={wa} target="_blank" rel="noreferrer" title="Abrir no WhatsApp" className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-bg/50 hover:border-accent/50 hover:text-accent"><MessageCircle className="h-4 w-4" /></a>}
        {form.phone && <a href={`tel:+${String(form.phone).replace(/\D/g, "")}`} title="Ligar" className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-bg/50 hover:border-accent/50 hover:text-accent"><Phone className="h-4 w-4" /></a>}
        {form.phone && <button onClick={onSms} title="Enviar SMS" className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-bg/50 hover:border-accent/50 hover:text-accent"><MessageSquareText className="h-4 w-4" /></button>}
        {form.email && <a href={`mailto:${form.email}`} title={form.email} className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-bg/50 hover:border-accent/50 hover:text-accent"><Mail className="h-4 w-4" /></a>}
      </div>
      <div className="mt-4 rounded-2xl border border-line bg-bg/40 p-4 text-left">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted"><CalendarClock className="h-3.5 w-3.5 text-accent" /> {d ? (future ? "Próxima reunião" : "Última reunião") : "Reunião"}</div>
        {d ? (
          <>
            <div className="mt-1 text-4xl font-bold tracking-tight">{d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</div>
            <div className="text-sm text-muted">{cap(d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}</div>
            {meeting?.meetLink ? (
              <a href={meeting.meetLink} target="_blank" rel="noreferrer" className="btn-primary mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-sm font-semibold text-on-accent"><Video className="h-4 w-4" /> Entrar no Google Meet</a>
            ) : <p className="mt-2 text-xs text-muted">{form.appointmentEventId ? "Evento na agenda do Google." : "Agendado no CRM."}</p>}
            {form.email && <p className="mt-2 text-[11px] text-muted">Convite enviado para {form.email}</p>}
          </>
        ) : <p className="mt-1 text-sm text-muted">Nenhuma reunião marcada. A IA agenda com Google Meet assim que o cliente escolher o horário e informar o e-mail.</p>}
      </div>
    </div>
  );
}

function ContactDrawer({ id, board, onClose, onChanged, toast }: { id: string; board: Board; onClose: () => void; onChanged: () => void; toast: Toast }) {
  const [tw, setTw] = useState<"sms" | null>(null);
  const [twText, setTwText] = useState("");
  const [twBusy, setTwBusy] = useState(false);
  async function channelGo() {
    setTwBusy(true);
    try {
      const r = await sendSmsBr({ telefone: form.phone, mensagem: twText, contactId: id });
      toast(`SMS enviado para ${r.para}.`);
      setTw(null); setTwText("");
    } catch (e) { toast((e as Error).message, "bad"); } finally { setTwBusy(false); }
  }

  const [data, setData] = useState<{ contact: Contact; messages: any[] } | null>(null);
  const [form, setForm] = useState<any>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [newTag, setNewTag] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const [meeting, setMeeting] = useState<{ title: string; start: string; end: string; meetLink: string | null } | null>(null);

  const load = useCallback(async (initial = false) => {
    try {
      const d = await apiFetch<any>(`/api/crm/contacts/${id}/messages${initial ? "?meeting=1" : ""}`);
      setData(d);
      if (initial) setMeeting(d.meeting ?? null);
      if (initial) setForm({ ...d.contact, appointmentAt: d.contact.appointmentAt ? toLocal(d.contact.appointmentAt) : "" });
    } catch (e) {
      toast((e as Error).message, "bad");
    }
  }, [id, toast]);
  useEffect(() => { load(true); const t = setInterval(() => load(false), 5000); return () => clearInterval(t); }, [load]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [data?.messages.length]);

  async function patch(body: any, msg?: string) {
    setBusy(body.action ?? "save");
    try {
      const c = await apiFetch<Contact>(`/api/crm/contacts/${id}`, { method: "PATCH", json: body });
      setForm((f: any) => ({ ...f, ...c, appointmentAt: c.appointmentAt ? toLocal(c.appointmentAt) : "" }));
      if (msg) toast(msg);
      onChanged();
      load(false);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function send() {
    if (!text.trim()) return;
    setBusy("send");
    try {
      await apiFetch(`/api/crm/contacts/${id}/messages`, { method: "POST", json: { text } });
      setText("");
      setForm((f: any) => ({ ...f, aiPaused: true }));
      onChanged();
      load(false);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function remove() {
    if (!confirm("Excluir este lead e toda a conversa?")) return;
    await apiFetch(`/api/crm/contacts/${id}`, { method: "DELETE" });
    toast("Lead excluído.");
    onChanged();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="flex h-full w-full max-w-5xl flex-col border-l border-line bg-panel shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {!form || !data ? <div className="p-6"><Loading /></div> : (
          <>
            <div className="flex items-center gap-2 border-b border-line px-5 py-3">
              <ChannelIcon c={form.channel} />
              <h3 className="truncate font-semibold">{form.name || form.phone || "Lead"}</h3>
              <Badge>{channelName(form.channel)}</Badge>
              {form.aiPaused ? <Badge tone="warn">Atendimento humano</Badge> : <Badge tone="ok">IA atendendo</Badge>}
              <span className="max-sm:hidden"><OriginChip origin={form.origin || "Orgânico / Direto"} /></span>
              <button onClick={onClose} className="ml-auto text-muted hover:text-ink"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[1fr_360px] md:overflow-visible">
              <div className="flex min-h-0 flex-col border-line md:border-r">
                <div className="flex-1 space-y-2 overflow-y-auto p-4">
                  {!data.messages.length && <Empty>Sem mensagens ainda.</Empty>}
                  {data.messages.map((m) => (
                    <div key={m.id} className={cn("flex", m.direction === "out" ? "justify-end" : "justify-start")}>
                      <div className={cn("max-w-[80%] rounded-2xl px-3 py-2 text-sm",
                        m.direction === "in" ? "rounded-bl-sm bg-panel-2" : m.author === "ai" ? "rounded-br-sm bg-accent/15 text-ink" : "rounded-br-sm bg-accent-2/25 text-ink")}>
                        <div className="mb-0.5 flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted">
                          {m.author === "ai" ? <Bot className="h-3 w-3" /> : m.author === "human" ? <Hand className="h-3 w-3" /> : <UserRound className="h-3 w-3" />}
                          {m.author === "ai" ? "IA" : m.author === "human" ? "Atendente" : "Paciente"} {m.type === "audio" && <Mic className="h-3 w-3" />}{m.kind === "followup" && <span className="rounded bg-accent-2/20 px-1 normal-case text-accent-2">follow-up</span>}
                          <span className="normal-case">· {dateTimeBR(m.createdAt)}</span>
                        </div>
                        <div className="whitespace-pre-wrap">{m.text}</div>
                        {m.direction === "out" && m.seen && <div className="mt-1 text-right text-[10px] font-semibold">{m.seen.status === "ouvida" ? <span className="text-violet-600">🎧 ouviu {hm(m.seen.playedAt)}</span> : m.seen.status === "lida" ? <span className="text-sky-500">✓✓ visualizou {hm(m.seen.readAt)}</span> : m.seen.status === "entregue" ? <span className="text-muted">✓✓ entregue {hm(m.seen.deliveredAt)}</span> : <span className="text-muted">✓ enviada</span>}</div>}
                      </div>
                    </div>
                  ))}
                  <div ref={endRef} />
                </div>
                <div className="border-t border-line p-3">
                  <div className="mb-2 flex flex-wrap gap-2">
                    {form.aiPaused
                      ? <Button size="sm" variant="success" onClick={() => patch({ action: "release" }, "Conversa devolvida para a IA.")} loading={busy === "release"}><Bot className="h-3.5 w-3.5" /> Devolver para a IA</Button>
                      : <Button size="sm" variant="primary" onClick={() => patch({ action: "takeover" }, "Você assumiu a conversa. A IA foi pausada para este contato.")} loading={busy === "takeover"}><Hand className="h-3.5 w-3.5" /> Transferir para Humano / Assumir Conversa</Button>}
                    {form.phone && <>
                      <Button size="sm" variant="ghost" onClick={() => { setTw(tw === "sms" ? null : "sms"); setTwText(""); }}><MessageSquareText className="h-3.5 w-3.5" /> Enviar SMS</Button>
                    </>}
                  </div>
                  {tw && (
                    <div className="mb-2 rounded-xl border border-accent/30 bg-accent/5 p-2">
                      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-accent">SMS Brasil (Comtele)</div>
                      <div className="flex gap-2">
                        <Textarea rows={2} value={twText} onChange={(e) => setTwText(e.target.value)} className="min-h-0" placeholder="Mensagem do SMS…" />
                        <Button onClick={channelGo} loading={twBusy} disabled={!twText.trim()}><Send className="h-4 w-4" /></Button>
                      </div>
                    </div>
                  )}
                  {form.channel !== "manual" ? (
                    <div className="flex gap-2">
                      <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Escreva como atendente (a IA será pausada para este contato)…" className="min-h-0"
                        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
                      <Button onClick={send} loading={busy === "send"} disabled={!text.trim()}><Send className="h-4 w-4" /></Button>
                    </div>
                  ) : <p className="text-xs text-muted">Lead manual: sem canal de conversa vinculado.</p>}
                </div>
              </div>
              <div className="space-y-3 overflow-y-auto p-4 max-md:order-first max-md:border-b max-md:border-line">
                <ProfileHero form={form} meeting={meeting} tags={board.tags} onSms={() => { setTw("sms"); setTwText(""); }} />
                <div className="border-t border-line pt-3 text-xs font-semibold uppercase tracking-wider text-muted">Dados do lead</div>
                <div><Label>Nome</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div><Label>Telefone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                <div><Label>Procedimento</Label><Input value={form.procedure} onChange={(e) => setForm({ ...form, procedure: e.target.value })} /></div>
                <div><Label>E-mail</Label><Input type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="usado no E-mail Marketing" /></div>
                <div><Label>Valor do negócio (R$)</Label><Input type="number" step="0.01" min={0} value={form.dealValue ?? ""} onChange={(e) => setForm({ ...form, dealValue: e.target.value })} placeholder="0,00" /></div>
                <div><Label>Agendamento</Label><Input type="datetime-local" value={form.appointmentAt} onChange={(e) => setForm({ ...form, appointmentAt: e.target.value })} /></div>
                <div><Label>Origem</Label>
                  <Select value={form.origin || "Orgânico / Direto"} onChange={(e) => setForm({ ...form, origin: e.target.value })}>{ORIGINS.map((o) => <option key={o}>{o}</option>)}</Select>
                </div>
                <div><Label>Coluna</Label>
                  <Select value={form.stageId ?? ""} onChange={(e) => setForm({ ...form, stageId: e.target.value })}>
                    {board.stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </Select>
                </div>
                <div>
                  <Label>Etiquetas</Label>
                  <div className="mb-1.5 flex flex-wrap gap-1">{form.tags.map((t: string) => <TagChip key={t} name={t} tags={board.tags} onRemove={() => setForm({ ...form, tags: form.tags.filter((x: string) => x !== t) })} />)}</div>
                  <div className="flex gap-1">
                    <Input list="crm-tags" value={newTag} onChange={(e) => setNewTag(e.target.value)} placeholder="Adicionar…" className="py-1 text-xs"
                      onKeyDown={(e) => { if (e.key === "Enter" && newTag.trim()) { setForm({ ...form, tags: [...new Set([...form.tags, newTag.trim()])] }); setNewTag(""); } }} />
                    <datalist id="crm-tags">{board.tags.map((t) => <option key={t.id} value={t.name} />)}</datalist>
                  </div>
                </div>
                <div><Label>Observações</Label><Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
                <Button className="w-full" loading={busy === "save"} onClick={() => patch({
                  name: form.name, phone: form.phone, email: form.email ?? "", dealValue: form.dealValue ?? 0, procedure: form.procedure, notes: form.notes, stageId: form.stageId, tags: form.tags, origin: form.origin,
                  appointmentAt: form.appointmentAt ? new Date(form.appointmentAt).toISOString() : null,
                }, "Lead atualizado.")}>Salvar</Button>
                <Button className="w-full" variant="danger" size="sm" onClick={remove}><Trash2 className="h-3.5 w-3.5" /> Excluir lead</Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const toLocal = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

function StagesModal({ board, onClose, onChanged, toast }: { board: Board; onClose: () => void; onChanged: () => void; toast: Toast }) {
  const [list, setList] = useState(board.stages.map((s) => ({ ...s })));
  const [name, setName] = useState("");
  const [color, setColor] = useState("#8b5cf6");
  async function run(fn: () => Promise<unknown>, msg: string) {
    try { await fn(); toast(msg); onChanged(); } catch (e) { toast((e as Error).message, "bad"); }
  }
  const move = async (i: number, d: number) => {
    const next = [...list];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    setList(next);
    await run(() => apiFetch("/api/crm/stages", { method: "POST", json: { order: next.map((s) => s.id) } }), "Ordem atualizada.");
  };
  return (
    <Modal open onClose={onClose} title="Personalizar colunas">
      <div className="space-y-2">
        {list.map((s, i) => (
          <div key={s.id} className="flex items-center gap-2">
            <input type="color" value={s.color} onChange={(e) => setList(list.map((x) => x.id === s.id ? { ...x, color: e.target.value } : x))} className="h-8 w-8 cursor-pointer rounded border border-line bg-transparent" />
            <Input value={s.name} onChange={(e) => setList(list.map((x) => x.id === s.id ? { ...x, name: e.target.value } : x))} className="py-1.5" />
            <Button size="sm" variant="ghost" onClick={() => run(() => apiFetch(`/api/crm/stages/${s.id}`, { method: "PATCH", json: { name: s.name, color: s.color } }), "Coluna salva.")}>Salvar</Button>
            <Button size="sm" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
            <Button size="sm" variant="ghost" disabled={i === list.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
            <Button size="sm" variant="danger" onClick={() => confirm(`Excluir a coluna "${s.name}"? Os cards vão para outra coluna.`) && run(async () => { await apiFetch(`/api/crm/stages/${s.id}`, { method: "DELETE" }); setList(list.filter((x) => x.id !== s.id)); }, "Coluna excluída.")}><Trash2 className="h-3.5 w-3.5" /></Button>
          </div>
        ))}
        <p className="text-[11px] text-muted">As colunas padrão (Novo Lead, Em Atendimento IA, Agendado, Transferido p/ Humano, Concluído) continuam ligadas às automações da IA mesmo se você renomeá-las.</p>
      </div>
      <div className="mt-4 flex items-end gap-2 border-t border-line pt-4">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-9 cursor-pointer rounded border border-line bg-transparent" />
        <div className="flex-1"><Label>Nova coluna</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Retorno" /></div>
        <Button disabled={!name.trim()} onClick={() => run(async () => { const s = await apiFetch<Stage>("/api/crm/stages", { method: "POST", json: { name, color } }); setList([...list, s]); setName(""); }, "Coluna criada.")}><Plus className="h-4 w-4" /> Adicionar</Button>
      </div>
    </Modal>
  );
}

function TagsModal({ board, onClose, onChanged, toast }: { board: Board; onClose: () => void; onChanged: () => void; toast: Toast }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#22e58f");
  const run = async (fn: () => Promise<unknown>, msg: string) => { try { await fn(); toast(msg); onChanged(); } catch (e) { toast((e as Error).message, "bad"); } };
  return (
    <Modal open onClose={onClose} title="Etiquetas">
      <div className="space-y-2">
        {!board.tags.length && <Empty>Nenhuma etiqueta ainda. A IA cria etiquetas automaticamente durante as conversas.</Empty>}
        {board.tags.map((t) => (
          <div key={t.id} className="flex items-center gap-2">
            <input type="color" defaultValue={t.color} onBlur={(e) => e.target.value !== t.color && run(() => apiFetch("/api/crm/tags", { method: "POST", json: { name: t.name, color: e.target.value } }), "Cor atualizada.")} className="h-8 w-8 cursor-pointer rounded border border-line bg-transparent" />
            <TagChip name={t.name} tags={board.tags} />
            <Button size="sm" variant="danger" className="ml-auto" onClick={() => run(() => apiFetch(`/api/crm/tags/${t.id}`, { method: "DELETE" }), "Etiqueta removida.")}><Trash2 className="h-3.5 w-3.5" /></Button>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-end gap-2 border-t border-line pt-4">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-9 cursor-pointer rounded border border-line bg-transparent" />
        <div className="flex-1"><Label>Nova etiqueta</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Convênio" /></div>
        <Button disabled={!name.trim()} onClick={() => run(async () => { await apiFetch("/api/crm/tags", { method: "POST", json: { name, color } }); setName(""); }, "Etiqueta criada.")}><Plus className="h-4 w-4" /> Criar</Button>
      </div>
    </Modal>
  );
}

function NewLeadModal({ board, onClose, onChanged, toast }: { board: Board; onClose: () => void; onChanged: () => void; toast: Toast }) {
  const [f, setF] = useState({ name: "", phone: "", email: "", procedure: "", stageId: board.stages[0]?.id ?? "", origin: "Orgânico / Direto" });
  const [busy, setBusy] = useState(false);
  return (
    <Modal open onClose={onClose} title="Novo lead">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>Nome</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div><Label hint="(com DDD, ex.: 5511999998888)">WhatsApp</Label><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
        <div><Label>Procedimento</Label><Input value={f.procedure} onChange={(e) => setF({ ...f, procedure: e.target.value })} /></div>
        <div><Label>E-mail (opcional)</Label><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><Label>Coluna</Label><Select value={f.stageId} onChange={(e) => setF({ ...f, stageId: e.target.value })}>{board.stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
        <div><Label>Origem</Label><Select value={f.origin} onChange={(e) => setF({ ...f, origin: e.target.value })}>{ORIGINS.map((o) => <option key={o}>{o}</option>)}</Select></div>
      </div>
      <Button className="mt-4" loading={busy} disabled={!f.name.trim()} onClick={async () => {
        setBusy(true);
        try { await apiFetch("/api/crm/contacts", { method: "POST", json: f }); toast("Lead criado."); onChanged(); onClose(); }
        catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
      }}><Plus className="h-4 w-4" /> Criar lead</Button>
    </Modal>
  );
}

function KpiRow({ board }: { board: Board }) {
  const week = Date.now() - 7 * 86400_000;
  const novos = board.contacts.filter((c) => Date.parse(c.createdAt) > week).length;
  const valor = board.contacts.reduce((t, c) => t + (Number(c.dealValue) || 0), 0);
  const comValor = board.contacts.filter((c) => Number(c.dealValue) > 0).length;
  const agendados = board.contacts.filter((c) => c.appointmentAt && Date.parse(c.appointmentAt) > Date.now() - 3600_000).length;
  const humano = board.contacts.filter((c) => c.aiPaused).length;
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
      <div className="kpi-vivid kpi-green"><div className="text-sm font-medium opacity-90">Leads no funil</div><div className="mt-1 text-3xl font-extrabold">{board.contacts.length}</div><div className="text-xs font-semibold opacity-90">{novos} novos nos últimos 7 dias</div></div>
      <div className="kpi-vivid kpi-blue"><div className="text-sm font-medium opacity-90">Valor em negociação</div><div className="mt-1 text-3xl font-extrabold">{brl(valor)}</div><div className="text-xs font-semibold opacity-90">{comValor} leads com valor</div></div>
      <div className="kpi-vivid kpi-purple"><div className="text-sm font-medium opacity-90">Reuniões agendadas</div><div className="mt-1 text-3xl font-extrabold">{agendados}</div><div className="text-xs font-semibold opacity-90">com Google Meet</div></div>
      <div className="kpi-vivid kpi-lime"><div className="text-sm font-medium opacity-90">Atendimento</div><div className="mt-1 text-3xl font-extrabold">{board.contacts.length - humano} IA</div><div className="text-xs font-semibold opacity-90">{humano} com atendente humano</div>{board.aiModel && <div className="mt-1 text-[11px] font-semibold opacity-90" title={board.aiModelAt ? `Última resposta da IA: ${new Date(board.aiModelAt).toLocaleString("pt-BR")}` : ""}>🤖 IA respondendo com: {board.aiModel}</div>}</div>
    </div>
  );
}

// "Todas as conversas": caixa de entrada unificada (WhatsApp, Instagram e Facebook)
// Nome da conexão WhatsApp por onde o cliente entrou (Conexão 1 = principal)
function useConnNames() {
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    apiFetch<any>("/api/whatsapp/connections").then((r) => {
      const m: Record<string, string> = { "": `Conexão 1${r.main?.number ? ` · ${String(r.main.number).slice(-4)}` : ""}` };
      for (const c of r.connections ?? []) m[c.id] = `${c.name || `Conexão ${c.slot}`}${c.phone ? ` · ${String(c.phone).slice(-4)}` : ""}`;
      setNames(m);
    }).catch(() => {});
  }, []);
  return names;
}

function Conversations({ board, onOpen }: { board: Board; onOpen: (id: string) => void }) {
  const [ch, setCh] = useState("");
  const [conn, setConn] = useState("*");
  const names = useConnNames();
  const multi = Object.keys(names).length > 1;
  const list = [...board.contacts].filter((c) => !ch || c.channel === ch).filter((c) => conn === "*" || (c.channel === "whatsapp" && (c.waConnection ?? "") === conn)).sort((a, b) => Date.parse(b.lastMessageAt ?? b.createdAt) - Date.parse(a.lastMessageAt ?? a.createdAt));
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <b className="mr-2 text-lg">Todas as conversas</b>
        {[["", "Todas", null], ["whatsapp", "WhatsApp", WhatsAppLogo], ["instagram", "Instagram", InstagramLogo], ["facebook", "Facebook", FacebookLogo]].map(([k, l, L]) => {
          const Logo = L as React.ElementType | null;
          return <button key={String(k)} onClick={() => setCh(String(k))} className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition", ch === k ? "border-accent bg-accent text-on-accent shadow" : "border-line hover:border-accent/50")}>{Logo && <Logo className="h-4 w-4" />}{String(l)}</button>;
        })}
        {multi && <select value={conn} onChange={(e) => setConn(e.target.value)} className="rounded-full border border-line bg-panel px-3 py-1.5 text-xs font-semibold"><option value="*">Todos os números</option>{Object.entries(names).map(([k, v]) => <option key={k} value={k}>📱 {v}</option>)}</select>}
        <span className="ml-auto text-xs text-muted">{list.length} conversas</span>
      </div>
      {!list.length && <Empty>Nenhuma conversa.</Empty>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {list.map((c) => {
          const name = c.name || c.phone || "Sem nome";
          const stage = board.stages.find((st) => st.id === c.stageId);
          return (
            <div key={c.id} onClick={() => onOpen(c.id)} className="kanban-card group cursor-pointer rounded-xl border border-line bg-panel-2/80 p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-lg">
              <div className="flex items-center gap-2">
                <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white" style={{ background: avatarColor(name) }}>
                  {name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?"}
                  <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-panel p-px"><ChannelIcon c={c.channel} size="h-3.5 w-3.5" /></span>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold leading-tight">{name}</div>
                  <div className="flex items-center gap-1 truncate text-[10.5px] text-muted"><ChannelIcon c={c.channel} />{channelName(c.channel)}{c.phone ? ` · ${c.phone}` : ""}</div>
                </div>
                {c.unread > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] font-bold text-on-accent">{c.unread}</span>}
              </div>
              <div className="mt-2 line-clamp-2 text-[12px] leading-snug text-muted">{c.lastMessagePreview || "—"}</div>
              {c.seen && <div className="mt-1"><SeenBadge s={c.seen} small /></div>}
              {c.appointmentAt && <div className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-[#38bdf8]"><CalendarClock className="h-3 w-3" /> {dateTimeBR(c.appointmentAt)}</div>}
              <div className="mt-2 flex items-center gap-2">
                <span className={cn("truncate rounded-full px-2 py-0.5 text-[10.5px] font-semibold", c.aiPaused ? "bg-warn/15 text-warn" : "bg-sky-500/10 text-sky-600")}>{c.aiPaused ? "👤" : "🤖"} {c.attendant ?? (c.aiPaused ? "Atendente humano" : "IA")}</span>
                <span className="ml-auto shrink-0 text-[10px] text-muted">{ago(c.lastMessageAt ?? c.createdAt)}</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-line pt-2">
                {stage && <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold">{stage.name}</span>}
                <OriginChip origin={c.origin || "Orgânico / Direto"} />
                {multi && c.channel === "whatsapp" && <span className="rounded-full bg-[#25D366]/15 px-2 py-0.5 text-[10px] font-bold text-[#128c7e]">📱 {names[c.waConnection ?? ""] ?? "Conexão"}</span>}
                {c.tags.map((t) => <TagChip key={t} name={t} tags={board.tags} />)}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export default function Page() {
  const sp = useSearchParams();
  const router = useRouter();
  const view = sp.get("view") === "conversas" ? "conversas" : "kanban";
  const [filters, setFilters] = useState({ q: "", tag: "", stage: "", channel: "", origin: "", dateField: "created", from: "", to: "" });
  const [seenF, setSeenF] = useState("");
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [modal, setModal] = useState<"stages" | "tags" | "new" | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const { toast, node } = useToast();
  const [clear, setClear] = useState(false);
  const [clearTxt, setClearTxt] = useState("");
  const [clearing, setClearing] = useState(false);
  async function clearCrm() {
    setClearing(true);
    try { const r = await apiFetch<any>("/api/crm/clear", { method: "POST", json: { confirm: clearTxt } }); toast(`CRM limpo: ${r.contatos} contatos e ${r.mensagens} mensagens apagados.`); setClear(false); setClearTxt(""); load(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setClearing(false); }
  }

  const query = useMemo(() => new URLSearchParams(Object.entries(filters).filter(([k, v]) => v && !(k === "dateField" && !filters.from && !filters.to)) as [string, string][]).toString(), [filters]);
  const load = useCallback(async () => {
    try { setBoard(await apiFetch<Board>(`/api/crm/board?${query}`)); setError(null); }
    catch (e) { setError((e as Error).message); }
  }, [query]);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);

  async function drop(stageId: string, e: React.DragEvent) {
    e.preventDefault();
    setDragOver(null);
    const id = e.dataTransfer.getData("text/contact");
    if (!id || !board) return;
    const c = board.contacts.find((x) => x.id === id);
    if (!c || c.stageId === stageId) return;
    setBoard({ ...board, contacts: board.contacts.map((x) => (x.id === id ? { ...x, stageId } : x)) });
    try { await apiFetch(`/api/crm/contacts/${id}`, { method: "PATCH", json: { stageId } }); }
    catch (er) { toast((er as Error).message, "bad"); load(); }
  }

  const visibleStages = board ? (filters.stage ? board.stages.filter((s) => s.id === filters.stage) : board.stages) : [];
  return (
    <>
      {node}
      {clear && <Modal open onClose={() => setClear(false)} title="Limpar CRM">
        <div className="space-y-3 text-sm">
          <p>Isto apaga <b>todas as conversas e todos os contatos</b> do CRM desta conta. <b className="text-bad">Não dá para desfazer.</b></p>
          <p className="text-xs text-muted">Etapas, etiquetas, agentes, campanhas e configurações continuam. Novos leads voltam a entrar normalmente.</p>
          <div><Label>Digite APAGAR para confirmar</Label><Input value={clearTxt} onChange={(e) => setClearTxt(e.target.value)} placeholder="APAGAR" /></div>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setClear(false)}>Cancelar</Button><Button variant="danger" onClick={clearCrm} loading={clearing} disabled={clearTxt.trim().toUpperCase() !== "APAGAR"}><Trash2 className="h-4 w-4" /> Apagar tudo</Button></div>
        </div>
      </Modal>}
      <PageHeader title={view === "conversas" ? "Todas as conversas" : "CRM Kanban"} subtitle="Leads do WhatsApp, Instagram e Facebook entram e se movem sozinhos conforme a IA atende e agenda. Arraste os cards para mudar de etapa."
        actions={<>
          <div className="flex rounded-xl border border-line bg-panel p-1">
            <button onClick={() => router.push("/crm")} className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold", view === "kanban" ? "bg-accent text-on-accent shadow" : "text-muted")}>Kanban</button>
            <button onClick={() => router.push("/crm?view=conversas")} className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold", view === "conversas" ? "bg-accent text-on-accent shadow" : "text-muted")}>Conversas</button>
          </div>
          <Button variant="ghost" onClick={() => setModal("tags")}><Tags className="h-4 w-4" /> Etiquetas</Button>
          <Button variant="ghost" onClick={() => setClear(true)} title="Apagar todas as conversas e contatos"><Trash2 className="h-4 w-4" /> Limpar CRM</Button>
          <Button variant="ghost" onClick={() => setModal("stages")}><Settings2 className="h-4 w-4" /> Colunas</Button>
          <Button onClick={() => setModal("new")} disabled={!board}><Plus className="h-4 w-4" /> Novo lead</Button>
        </>} />
      <button onClick={() => setShowFilters(!showFilters)} className="mb-3 w-full rounded-lg border border-line bg-panel px-3 py-2 text-left text-sm text-muted md:hidden">{showFilters ? "▴ Ocultar filtros" : "▾ Filtros (etiqueta, status, origem, data)"}</button>
      <Card className={cn("mb-4", !showFilters && "max-md:hidden")}>
        <div className="flex flex-wrap items-end gap-2">
          <div className="relative min-w-48 flex-1"><Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder="Buscar nome, telefone, procedimento" className="pl-8" /></div>
          <div><Label>Visualização</Label><Select value={seenF} onChange={(e) => setSeenF(e.target.value)} className="py-1.5"><option value="">Todos</option><option value="lida">👁️ Visualizaram</option><option value="entregue">✓✓ Receberam e não abriram</option><option value="enviada">✓ Só enviadas</option></Select></div>
          <div><Label>Etiqueta</Label><Select value={filters.tag} onChange={(e) => setFilters({ ...filters, tag: e.target.value })} className="py-1.5"><option value="">Todas</option>{board?.tags.map((t) => <option key={t.id}>{t.name}</option>)}</Select></div>
          <div><Label>Status</Label><Select value={filters.stage} onChange={(e) => setFilters({ ...filters, stage: e.target.value })} className="py-1.5"><option value="">Todas as colunas</option>{board?.stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
          <div><Label>Canal</Label><Select value={filters.channel} onChange={(e) => setFilters({ ...filters, channel: e.target.value })} className="py-1.5"><option value="">Todos</option><option value="whatsapp">WhatsApp</option><option value="instagram">Instagram</option><option value="facebook">Facebook</option><option value="manual">Manual</option></Select></div>
          <div><Label>Origem</Label><Select value={filters.origin} onChange={(e) => setFilters({ ...filters, origin: e.target.value })} className="py-1.5"><option value="">Todas</option>{ORIGINS.map((o) => <option key={o}>{o}</option>)}</Select></div>
          <div><Label>Data de</Label><Select value={filters.dateField} onChange={(e) => setFilters({ ...filters, dateField: e.target.value })} className="py-1.5"><option value="created">Entrada</option><option value="appointment">Agendamento</option></Select></div>
          <div><Label>De</Label><Input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} className="py-1.5" /></div>
          <div><Label>Até</Label><Input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} className="py-1.5" /></div>
          <Button variant="ghost" onClick={() => setFilters({ q: "", tag: "", stage: "", channel: "", origin: "", dateField: "created", from: "", to: "" })}>Limpar</Button>
          <Button variant="ghost" onClick={load} title="Atualizar"><RefreshCw className="h-4 w-4" /></Button>
        </div>
      </Card>
      {board && <KpiRow board={board} />}
      {error ? <ErrorBox error={error} /> : !board ? <Loading /> : view === "conversas" ? <Conversations board={board} onOpen={setOpen} /> : (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {visibleStages.map((s, idx) => {
            const cards = board.contacts.filter((c) => c.stageId === s.id || (!c.stageId && s.position === 0)).filter((c) => !seenF || (seenF === "lida" ? ["lida", "ouvida"].includes(c.seen?.status ?? "") : c.seen?.status === seenF));
            return (
              <div key={s.id} onDragOver={(e) => { e.preventDefault(); setDragOver(s.id); }} onDragLeave={() => setDragOver(null)} onDrop={(e) => drop(s.id, e)}
                className={cn("flex w-[300px] shrink-0 flex-col rounded-2xl border transition", dragOver === s.id ? "border-accent/60 bg-accent/5" : "border-line bg-panel/70")}>
                <div className="p-2 pb-1">
                  <div className="stage-card" style={{ background: `linear-gradient(135deg, ${s.color}, color-mix(in srgb, ${s.color} 70%, #0b1b14))` }}>
                    <div className="relative flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20"><Tags className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{s.name}</div><div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">Etapa {idx + 1} de {visibleStages.length}</div></div>
                      <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold" style={{ color: s.color }}>{cards.length}</span>
                    </div>
                    <div className="relative mt-2 flex items-center justify-between text-xs"><span className="opacity-85">Valor da etapa</span><b>{brl(cards.reduce((t, c) => t + (Number(c.dealValue) || 0), 0))}</b></div>
                    <div className="relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/25"><div className="h-full rounded-full bg-white" style={{ width: `${board.contacts.length ? Math.max(4, (cards.length / board.contacts.length) * 100) : 0}%` }} /></div>
                  </div>
                  <div className="mt-1.5 px-1 text-[11px] text-muted">{cards.length} {cards.length === 1 ? "lead" : "leads"}{cards.filter((c) => c.unread > 0).length ? ` · ${cards.filter((c) => c.unread > 0).length} não lidas` : ""}{cards.filter((c) => ["lida", "ouvida"].includes(c.seen?.status ?? "")).length ? ` · 👁️ ${cards.filter((c) => ["lida", "ouvida"].includes(c.seen?.status ?? "")).length} visualizaram` : ""}</div>
                </div>
                <div className="flex max-h-[68vh] min-h-24 flex-col gap-2 overflow-y-auto p-2">
                  {cards.map((c) => (
                    <CardItem key={c.id} c={c} tags={board.tags} onOpen={() => setOpen(c.id)} onDragStart={(e) => e.dataTransfer.setData("text/contact", c.id)} />
                  ))}
                  {!cards.length && <div className="py-6 text-center text-xs text-muted/70">Arraste cards para cá</div>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {open && board && <ContactDrawer id={open} board={board} onClose={() => setOpen(null)} onChanged={load} toast={toast} />}
      {modal === "stages" && board && <StagesModal board={board} onClose={() => setModal(null)} onChanged={load} toast={toast} />}
      {modal === "tags" && board && <TagsModal board={board} onClose={() => setModal(null)} onChanged={load} toast={toast} />}
      {modal === "new" && board && <NewLeadModal board={board} onClose={() => setModal(null)} onChanged={load} toast={toast} />}
    </>
  );
}
