"use client";
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Sparkles, Video, Trash2, Save } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Textarea, useApi, useToast } from "@/components/ui";
import { cn } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */

const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const toLocalInput = (iso: string) => { const d = new Date(iso); const off = d.getTimezoneOffset(); return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16); };
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function EventModal({ ev, onClose, onSaved, toast }: { ev: any; onClose: () => void; onSaved: () => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const isNew = !ev.id;
  const [f, setF] = useState({ title: ev.title ?? "", start: toLocalInput(ev.start), end: toLocalInput(ev.end), description: ev.description ?? "", location: ev.location ?? "", attendees: (ev.attendees ?? []).join(", "), meet: false });
  const [busy, setBusy] = useState<string | null>(null);
  async function save() {
    setBusy("save");
    const body = { title: f.title, start: new Date(f.start).toISOString(), end: new Date(f.end).toISOString(), description: f.description, location: f.location, attendees: f.attendees.split(",").map((s: string) => s.trim()).filter(Boolean), meet: f.meet };
    try {
      if (isNew) await apiFetch("/api/calendar/events", { method: "POST", json: body });
      else await apiFetch(`/api/calendar/events/${ev.id}`, { method: "PATCH", json: body });
      toast(isNew ? "Reunião criada." : "Reunião atualizada."); onSaved(); onClose();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function remove() {
    if (!confirm("Cancelar esta reunião? Os convidados serão avisados.")) return;
    setBusy("del");
    try { await apiFetch(`/api/calendar/events/${ev.id}`, { method: "DELETE" }); toast("Reunião cancelada."); onSaved(); onClose(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  return (
    <Modal open onClose={onClose} title={isNew ? "Nova reunião" : "Editar / reagendar"}>
      <div className="space-y-3">
        <div><Label>Título</Label><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Início</Label><Input type="datetime-local" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></div>
          <div><Label>Fim</Label><Input type="datetime-local" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></div>
        </div>
        <div><Label hint="(separe por vírgula)">Convidados</Label><Input value={f.attendees} onChange={(e) => setF({ ...f, attendees: e.target.value })} /></div>
        <div><Label>Local</Label><Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></div>
        <div><Label>Descrição</Label><Textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        {isNew && <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={f.meet} onChange={(e) => setF({ ...f, meet: e.target.checked })} /> <Video className="h-4 w-4" /> Gerar link do Google Meet</label>}
        {ev.meetLink && <a href={ev.meetLink} target="_blank" rel="noreferrer" className="text-sm text-accent hover:underline">Entrar no Meet</a>}
        <div className="flex gap-2 pt-2">
          <Button onClick={save} loading={busy === "save"} disabled={!f.title}><Save className="h-4 w-4" /> Salvar</Button>
          {!isNew && <Button variant="danger" onClick={remove} loading={busy === "del"}><Trash2 className="h-4 w-4" /> Cancelar reunião</Button>}
        </div>
      </div>
    </Modal>
  );
}

function AiScheduler({ onCreated, toast }: { onCreated: () => void; toast: (t: string, tone?: "ok" | "bad") => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [meet, setMeet] = useState(true);
  async function find() {
    setBusy(true); setError(null);
    try { setRes(await apiFetch("/api/calendar/ai", { method: "POST", json: { text } })); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function book(slot: any) {
    try {
      await apiFetch("/api/calendar/events", { method: "POST", json: { title: res.title, start: slot.start, end: slot.end, attendees: res.attendees, description: res.description, meet } });
      toast("Reunião agendada e convites enviados."); setRes(null); setText(""); onCreated();
    } catch (e) { toast((e as Error).message, "bad"); }
  }
  return (
    <Card title="Agendar com IA" icon={<Sparkles className="h-4 w-4" />}>
      <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder='Ex.: "Reunião de 45 min com joao@empresa.com na próxima semana à tarde para apresentar a proposta"' />
      <Button className="mt-2" onClick={find} loading={busy} disabled={!text}><Sparkles className="h-4 w-4" /> Buscar horários livres</Button>
      {error && <div className="mt-3"><ErrorBox error={error} /></div>}
      {res && (
        <div className="mt-4 space-y-2">
          <div className="text-sm"><b>{res.title}</b> • {res.durationMin} min {res.attendees?.length ? `• ${res.attendees.join(", ")}` : ""}</div>
          <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={meet} onChange={(e) => setMeet(e.target.checked)} /> Google Meet</label>
          {!res.slots.length ? <Empty>Nenhum horário livre encontrado nessa janela.</Empty> : (
            <div className="grid gap-2 sm:grid-cols-2">
              {res.slots.map((s: any) => (
                <button key={s.start} onClick={() => book(s)} className="rounded-lg border border-line bg-panel-2/50 p-2 text-left text-sm hover:border-accent/50">
                  <div className="font-mono text-accent">{new Date(s.start).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })}</div>
                  <div className="text-xs text-muted">{hhmm(s.start)} – {hhmm(s.end)}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

export default function Page() {
  const [days, setDays] = useState(7);
  const [from, setFrom] = useState(() => startOfDay(new Date()));
  const to = addDays(from, days);
  const [v, setV] = useState(0);
  const { data, error, loading } = useApi<any[]>(`/api/calendar/events?from=${from.toISOString()}&to=${to.toISOString()}&v=${v}`);
  const [edit, setEdit] = useState<any>(null);
  const { toast, node } = useToast();
  const cols = useMemo(() => Array.from({ length: days }, (_, i) => addDays(from, i)), [from, days]);
  const today = startOfDay(new Date()).getTime();
  // Agenda ainda não conectada: já leva o cliente para o Google ativar a agenda dele (sem chave nenhuma)
  const disconnected = Boolean(error && /desconectado/i.test(String(error)));
  const goGoogle = () => { try { sessionStorage.setItem("agendaBack", "1"); sessionStorage.setItem("agendaAutoGo", "1"); } catch { /* sem storage */ } window.location.href = "/api/oauth/google/start"; };
  useEffect(() => {
    if (!disconnected) return;
    let tried = false; try { tried = sessionStorage.getItem("agendaAutoGo") === "1" || sessionStorage.getItem("scalaTourOn") === "1"; } catch { tried = true; }
    if (!tried) goGoogle();
  }, [disconnected]);
  const newEvent = () => { const s = new Date(); s.setMinutes(0, 0, 0); s.setHours(s.getHours() + 1); setEdit({ start: s.toISOString(), end: new Date(s.getTime() + 3600_000).toISOString() }); };

  return (
    <>
      {node}
      <PageHeader title="Agenda" subtitle="Google Calendar integrado. Crie, reagende e cancele reuniões manualmente ou pela IA."
        actions={<Button onClick={newEvent}><Plus className="h-4 w-4" /> Nova reunião</Button>} />
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Card title={`${from.toLocaleDateString("pt-BR")} – ${addDays(to, -1).toLocaleDateString("pt-BR")}`} icon={<CalendarDays className="h-4 w-4" />} actions={<>
          <Button size="sm" variant="ghost" onClick={() => setFrom(addDays(from, -days))}><ChevronLeft className="h-4 w-4" /></Button>
          <Button size="sm" variant="ghost" onClick={() => setFrom(startOfDay(new Date()))}>Hoje</Button>
          <Button size="sm" variant="ghost" onClick={() => setFrom(addDays(from, days))}><ChevronRight className="h-4 w-4" /></Button>
          <Button size="sm" variant={days === 1 ? "primary" : "ghost"} onClick={() => setDays(1)}>Dia</Button>
          <Button size="sm" variant={days === 7 ? "primary" : "ghost"} onClick={() => setDays(7)}>Semana</Button>
        </>}>
          {loading ? <Loading /> : disconnected ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <CalendarDays className="h-10 w-10 text-accent" />
              <div className="text-base font-bold">Conecte a sua Google Agenda</div>
              <p className="max-w-md text-sm text-muted">É só entrar com a sua conta Google e permitir o acesso. Não precisa de chave nenhuma: a IA passa a marcar os horários direto na sua agenda, com link do Google Meet.</p>
              <Button onClick={goGoogle}><CalendarDays className="h-4 w-4" /> Conectar minha Google Agenda</Button>
            </div>
          ) : error ? <ErrorBox error={error} /> : (
            <div className={cn("grid gap-2", days === 7 ? "md:grid-cols-7" : "grid-cols-1")}>
              {cols.map((d) => {
                const evs = (data ?? []).filter((e) => startOfDay(new Date(e.start)).getTime() === d.getTime());
                return (
                  <div key={d.toISOString()} className={cn("min-h-40 rounded-lg border p-2", d.getTime() === today ? "border-accent/40 bg-accent/5" : "border-line bg-panel-2/30")}>
                    <div className="mb-2 text-xs font-medium uppercase text-muted">{d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })}</div>
                    <div className="space-y-1.5">
                      {evs.map((e) => (
                        <button key={e.id} onClick={() => setEdit(e)} className="block w-full rounded-md border border-accent-2/30 bg-accent-2/10 px-2 py-1 text-left text-xs hover:border-accent-2/60">
                          <div className="font-mono text-[10px] text-accent-2">{e.allDay ? "dia todo" : `${hhmm(e.start)}–${hhmm(e.end)}`}</div>
                          <div className="truncate">{e.title}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
        <AiScheduler onCreated={() => setV(v + 1)} toast={toast} />
      </div>
      {edit && <EventModal ev={edit} onClose={() => setEdit(null)} onSaved={() => setV(v + 1)} toast={toast} />}
    </>
  );
}
