"use client";
import { useEffect, useRef, useState } from "react";
import {
  BrainCircuit, Save, Wand2, SlidersHorizontal, Clock, BellRing, Filter, Repeat, AudioLines, Image as ImageIcon, Users, CalendarClock,
  Plus, Trash2, Upload, Link2, X, Play, Power,
} from "lucide-react";
import { PromptWizard } from "@/components/PromptWizard";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Empty, ErrorBox, Input, Label, Loading, Modal, Section, Select, Switch, Textarea, useApi, useToast } from "@/components/ui";
import { useHasModule } from "@/components/SessionProvider";
import { cn, dateTimeBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Toast = (t: string, tone?: "ok" | "bad") => void;

const TEMPLATE = `Você é a recepcionista virtual da Clínica [NOME]. Atenda com simpatia, acolhimento e objetividade.

HORÁRIOS: segunda a sexta, 8h às 18h; sábado, 8h às 12h.
ENDEREÇO: [endereço completo] – estacionamento no local.
ESPECIALIDADES / PROCEDIMENTOS:
- Avaliação odontológica (gratuita)
- Limpeza, clareamento, implantes, ortodontia
VALORES: informe apenas os valores abaixo; para os demais diga que são definidos na avaliação.
- Limpeza: R$ 180
CONVÊNIOS: Amil Dental, Bradesco Dental, OdontoPrev. Também atendemos particular (PIX, cartão em até 10x).
TOM DE VOZ: próximo, educado, no máximo 1 emoji por mensagem.

OBJETIVO: entender o que o paciente precisa, coletar NOME COMPLETO e PROCEDIMENTO, oferecer 2 ou 3 horários livres e confirmar o agendamento da avaliação.
Quando o paciente pedir o cardápio de serviços, fotos ou link de pagamento, envie a mídia correspondente.
NUNCA: dê diagnósticos, prometa resultados ou invente valores.`;

const HANDOFF_TEMPLATE = `Quando o cliente solicitar EXPLICITAMENTE falar com um humano/atendente/pessoa real, use action="handoff" IMEDIATAMENTE, antes de responder.
Exemplos de quando usar: "quero falar com humano", "me passa para um atendente", "preciso de ajuda humana", "quero falar com uma pessoa", "pode me transferir", "quero atendimento humano".
- NÃO peça confirmação de dados antes de transferir.
- Em qualquer outra situação, continue atendendo normalmente conforme o treinamento.`;

const ICONS: Record<string, React.ReactNode> = {
  resp: <SlidersHorizontal className="h-4 w-4" />, timing: <Clock className="h-4 w-4" />, handoff: <BellRing className="h-4 w-4" />,
  filters: <Filter className="h-4 w-4" />, followup: <Repeat className="h-4 w-4" />, audio: <AudioLines className="h-4 w-4" />,
  media: <ImageIcon className="h-4 w-4" />, groupsChat: <Users className="h-4 w-4" />,
};

function NumberList({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [n, setN] = useState("");
  const list = value.split(/[,;\s]+/).filter(Boolean);
  const add = () => { const d = n.replace(/\D/g, ""); if (d.length >= 10) { onChange([...new Set([...list, d])].join(", ")); setN(""); } };
  return (
    <div className="rounded-lg border border-line bg-bg/40 p-2">
      <div className="flex gap-2">
        <Input value={n} onChange={(e) => setN(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Adicionar número (ex: 5511988888888)" />
        <Button type="button" onClick={add}><Plus className="h-4 w-4" /></Button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {list.length ? list.map((x) => (
          <span key={x} className="inline-flex items-center gap-1 rounded-md border border-line bg-panel-2 px-2 py-0.5 font-mono text-xs">
            {x}<button onClick={() => onChange(list.filter((y) => y !== x).join(", "))}><X className="h-3 w-3" /></button>
          </span>
        )) : <span className="w-full py-2 text-center text-xs text-muted">Nenhum número adicionado</span>}
      </div>
    </div>
  );
}

function FieldRow({ d, value, set }: { d: any; value: string; set: (v: string) => void }) {
  if (d.type === "switch") {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-bg/40 px-3 py-2.5">
        <div><div className="text-sm font-medium">{d.label}</div>{d.help && <div className="text-[11px] text-muted">{d.help}</div>}</div>
        <Switch checked={value === "on"} onChange={(v) => set(v ? "on" : "off")} />
      </div>
    );
  }
  return (
    <div className={d.type === "textarea" ? "md:col-span-2" : ""}>
      <Label>{d.label}</Label>
      {d.key === "HANDOFF_ALERT_NUMBERS" ? <NumberList value={value} onChange={set} />
        : d.type === "select" ? <Select value={value} onChange={(e) => set(e.target.value)}>{d.options.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
        : d.type === "textarea" ? <Textarea rows={d.key === "HANDOFF_RULES" ? 6 : 4} value={value} placeholder={d.placeholder} onChange={(e) => set(e.target.value)} />
        : <Input type={d.type === "number" ? "number" : "text"} min={0} value={value} placeholder={d.placeholder || d.default} onChange={(e) => set(e.target.value)} />}
      {d.help && d.type !== "switch" && <p className="mt-1 text-[11px] text-muted">{d.help}</p>}
    </div>
  );
}

function GroupFields({ defs, f, set }: { defs: any[]; f: Record<string, string>; set: (k: string, v: string) => void }) {
  const switches = defs.filter((d) => d.type === "switch");
  const others = defs.filter((d) => d.type !== "switch");
  return (
    <div className="space-y-3">
      {switches.length > 0 && <div className="grid gap-2 md:grid-cols-2">{switches.map((d) => <FieldRow key={d.key} d={d} value={f[d.key] ?? ""} set={(v) => set(d.key, v)} />)}</div>}
      {others.length > 0 && <div className="grid gap-3 md:grid-cols-2">{others.map((d) => <FieldRow key={d.key} d={d} value={f[d.key] ?? ""} set={(v) => set(d.key, v)} />)}</div>}
    </div>
  );
}

// ---------------- Mídias ----------------
function readAsDataUrl(file: File) {
  return new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); });
}

function MediaLibrary({ toast }: { toast: Toast }) {
  const { data, loading, reload } = useApi<any[]>("/api/agent/media");
  const [modal, setModal] = useState<"files" | "link" | null>(null);
  const [files, setFiles] = useState<{ file: File; name: string; description: string }[]>([]);
  const [link, setLink] = useState({ name: "", url: "", description: "" });
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function uploadAll() {
    setBusy(true);
    try {
      for (const f of files) {
        if (f.file.size > 4 * 1024 * 1024) throw new Error(`${f.file.name}: máximo 4 MB por arquivo.`);
        await apiFetch("/api/agent/media", { method: "POST", json: { name: f.name, description: f.description, fileName: f.file.name, dataUrl: await readAsDataUrl(f.file) } });
      }
      toast(`${files.length} mídia(s) cadastrada(s).`);
      setFiles([]); setModal(null); reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  async function saveLink() {
    setBusy(true);
    try { await apiFetch("/api/agent/media", { method: "POST", json: link }); toast("Link cadastrado."); setLink({ name: "", url: "", description: "" }); setModal(null); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  const typeLabel: Record<string, string> = { image: "Imagem", video: "Vídeo", audio: "Áudio", document: "Documento", link: "Link" };
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-accent/30 bg-accent/5 p-3 text-xs text-muted">
        <b className="text-ink">Como funciona:</b> cadastre mídias com uma descrição de <i>quando</i> enviar (ex.: “cardápio de serviços – quando pedirem preços”). A IA envia automaticamente quando fizer sentido.
        <div className="mt-1">Imagens JPG/PNG/GIF/WEBP · Vídeos MP4/MOV/WEBM · Áudios MP3/OGG/OPUS/M4A/WAV · Documentos PDF/DOC/DOCX/TXT · Links (cardápio online, link de pagamento)</div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <b className="text-sm">Mídias cadastradas</b>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => setModal("link")}><Link2 className="h-3.5 w-3.5" /> Adicionar link</Button>
          <Button size="sm" onClick={() => setModal("files")}><Plus className="h-3.5 w-3.5" /> Adicionar Mídias</Button>
        </div>
      </div>
      {loading ? <Loading /> : !data?.length ? (
        <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-line py-8 text-center"><ImageIcon className="h-8 w-8 text-muted" /><b className="text-sm">Nenhuma mídia cadastrada</b><span className="text-xs text-muted">Clique em “Adicionar Mídias” para começar</span></div>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {data.map((m) => (
            <li key={m.id} className="flex items-start gap-3 rounded-lg border border-line bg-bg/40 p-2.5">
              <Badge tone={m.type === "link" ? "violet" : "accent"}>{typeLabel[m.type] ?? m.type}</Badge>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{m.name}</div>
                <div className="line-clamp-2 text-xs text-muted">{m.description || m.url || m.fileName}</div>
              </div>
              <Switch checked={m.active} onChange={async (v) => { await apiFetch(`/api/agent/media/${m.id}`, { method: "PATCH", json: { active: v } }); reload(); }} />
              <button onClick={async () => { if (confirm("Excluir esta mídia?")) { await apiFetch(`/api/agent/media/${m.id}`, { method: "DELETE" }); reload(); } }} className="text-muted hover:text-bad"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      {modal === "files" && (
        <Modal open onClose={() => setModal(null)} title="Adicionar Mídias">
          <input ref={inputRef} type="file" multiple className="hidden" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt,.rtf"
            onChange={(e) => { const list = Array.from(e.target.files ?? []); setFiles([...files, ...list.map((file) => ({ file, name: file.name.replace(/\.[^.]+$/, ""), description: "" }))]); e.target.value = ""; }} />
          <button onClick={() => inputRef.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-accent/40 bg-accent/5 py-8 text-center hover:bg-accent/10">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-accent"><Upload className="h-5 w-5" /></span>
            <b>Selecionar Arquivos de Mídia</b>
            <span className="text-xs text-muted">Imagens, vídeos, áudios e documentos (até 4 MB cada)</span>
          </button>
          {files.length > 0 && (
            <ul className="mt-3 space-y-2">
              {files.map((f, i) => (
                <li key={i} className="rounded-lg border border-line p-2">
                  <div className="flex items-center gap-2 text-xs text-muted"><span className="truncate">{f.file.name}</span><span>{(f.file.size / 1024 / 1024).toFixed(1)} MB</span><button className="ml-auto" onClick={() => setFiles(files.filter((_, j) => j !== i))}><X className="h-3.5 w-3.5" /></button></div>
                  <Input className="mt-1 py-1.5" value={f.name} onChange={(e) => setFiles(files.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} placeholder="Nome" />
                  <Input className="mt-1 py-1.5" value={f.description} onChange={(e) => setFiles(files.map((x, j) => j === i ? { ...x, description: e.target.value } : x))} placeholder="Quando a IA deve enviar? (ex.: quando pedirem o cardápio)" />
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => setModal(null)}>Cancelar</Button><Button onClick={uploadAll} loading={busy} disabled={!files.length}><Plus className="h-4 w-4" /> Salvar mídias</Button></div>
        </Modal>
      )}
      {modal === "link" && (
        <Modal open onClose={() => setModal(null)} title="Adicionar link (cardápio online, link de pagamento...)">
          <div className="space-y-3">
            <div><Label>Nome</Label><Input value={link.name} onChange={(e) => setLink({ ...link, name: e.target.value })} placeholder="Link de pagamento – Avaliação" /></div>
            <div><Label>URL</Label><Input value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} placeholder="https://..." /></div>
            <div><Label>Quando enviar</Label><Input value={link.description} onChange={(e) => setLink({ ...link, description: e.target.value })} placeholder="quando o paciente quiser pagar a avaliação" /></div>
          </div>
          <Button className="mt-4" onClick={saveLink} loading={busy} disabled={!link.name || !link.url}><Plus className="h-4 w-4" /> Salvar link</Button>
        </Modal>
      )}
    </div>
  );
}

// ---------------- Postagens agendadas ----------------
const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
function Posts({ toast }: { toast: Toast }) {
  const { data, loading, reload } = useApi<any[]>("/api/agent/posts");
  const media = useApi<any[]>("/api/agent/media");
  const [groups, setGroups] = useState<{ id: string; subject: string }[] | null>(null);
  const [form, setForm] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  async function open() {
    setForm({ targetJid: "", targetName: "", text: "", mediaId: "", mode: "daily", time: "09:00", weekdays: [1, 2, 3, 4, 5], runAt: "" });
    if (!groups) apiFetch<any[]>("/api/whatsapp/groups").then(setGroups).catch(() => setGroups([]));
  }
  async function save() {
    setBusy(true);
    try {
      await apiFetch("/api/agent/posts", { method: "POST", json: { ...form, mediaId: form.mediaId || null, runAt: form.runAt ? new Date(form.runAt).toISOString() : undefined } });
      toast("Postagem agendada."); setForm(null); reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  const desc = (p: any) => p.mode === "once" ? "uma vez" : p.mode === "daily" ? `todo dia às ${p.time}` : `${(p.weekdays as number[]).map((d) => WEEK[d]).join(", ")} às ${p.time}`;
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-accent-2/30 bg-accent-2/5 p-3 text-xs text-muted"><b className="text-ink">Postagens automáticas:</b> agende mensagens para grupos ou contatos. Ideal para promoções, lembretes e comunicados recorrentes.</div>
      <Button onClick={open} className="w-full"><Plus className="h-4 w-4" /> Nova Postagem Agendada</Button>
      {loading ? <Loading /> : !data?.length ? <Empty><CalendarClock className="mx-auto mb-1 h-7 w-7" />Nenhuma postagem agendada</Empty> : (
        <ul className="space-y-2">
          {data.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-bg/40 p-2.5">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{p.targetName || p.targetJid}</div>
                <div className="truncate text-xs text-muted">{p.text || "📎 mídia"}</div>
                <div className="text-[11px] text-muted">{desc(p)} · próxima: {p.nextRunAt ? dateTimeBR(p.nextRunAt) : "—"}{p.lastError && <span className="text-bad"> · erro: {p.lastError}</span>}</div>
              </div>
              <Switch checked={p.active} onChange={async (v) => { await apiFetch(`/api/agent/posts/${p.id}`, { method: "PATCH", json: { active: v } }); reload(); }} />
              <button onClick={async () => { if (confirm("Excluir postagem?")) { await apiFetch(`/api/agent/posts/${p.id}`, { method: "DELETE" }); reload(); } }} className="text-muted hover:text-bad"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      {form && (
        <Modal open onClose={() => setForm(null)} title="Nova postagem agendada">
          <div className="space-y-3">
            <div><Label>Destino</Label>
              {groups === null ? <Loading label="Carregando grupos" /> : (
                <Select value={form.targetJid} onChange={(e) => setForm({ ...form, targetJid: e.target.value, targetName: groups.find((g) => g.id === e.target.value)?.subject ?? "" })}>
                  <option value="">Escolha um grupo…</option>
                  {groups.map((g) => <option key={g.id} value={g.id}>{g.subject}</option>)}
                </Select>
              )}
              <Input className="mt-2" placeholder="…ou digite um número (5511988888888)" value={form.targetJid.includes("@") ? "" : form.targetJid} onChange={(e) => setForm({ ...form, targetJid: e.target.value, targetName: e.target.value })} />
            </div>
            <div><Label>Mensagem</Label><Textarea rows={4} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></div>
            <div><Label>Mídia (opcional)</Label><Select value={form.mediaId} onChange={(e) => setForm({ ...form, mediaId: e.target.value })}><option value="">Sem mídia</option>{media.data?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Frequência</Label><Select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}><option value="once">Uma vez</option><option value="daily">Todo dia</option><option value="weekly">Dias da semana</option></Select></div>
              {form.mode === "once" ? <div><Label>Data e hora</Label><Input type="datetime-local" value={form.runAt} onChange={(e) => setForm({ ...form, runAt: e.target.value })} /></div>
                : <div><Label>Horário</Label><Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></div>}
            </div>
            {form.mode === "weekly" && (
              <div className="flex flex-wrap gap-1.5">{WEEK.map((w, i) => (
                <button key={w} type="button" onClick={() => setForm({ ...form, weekdays: form.weekdays.includes(i) ? form.weekdays.filter((x: number) => x !== i) : [...form.weekdays, i] })}
                  className={cn("rounded-md border px-2.5 py-1 text-xs", form.weekdays.includes(i) ? "border-accent/50 bg-accent/15 text-accent" : "border-line text-muted")}>{w}</button>
              ))}</div>
            )}
          </div>
          <Button className="mt-4" onClick={save} loading={busy}><CalendarClock className="h-4 w-4" /> Agendar</Button>
        </Modal>
      )}
    </div>
  );
}

export default function Page() {
  const { data, error, loading } = useApi<any>("/api/settings?page=treinamento");
  const has = useHasModule();
  const [f, setF] = useState<Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const { toast, node } = useToast();

  useEffect(() => {
    if (!data) return;
    const v = Object.fromEntries(data.defs.map((d: any) => [d.key, data.values[d.key]?.value || d.default || ""]));
    if (!v.HANDOFF_RULES) v.HANDOFF_RULES = HANDOFF_TEMPLATE;
    // migra a opção antiga de áudio
    if (data.values.AGENT_AUDIO_REPLY?.value === "on" && !data.values.AUDIO_ENABLED?.value) { v.AUDIO_ENABLED = "on"; v.AUDIO_MODE = "replace"; v.AUDIO_PROVIDER = "elevenlabs"; }
    setF(v);
  }, [data]);

  async function save() {
    setBusy(true);
    try {
      await apiFetch("/api/settings", { method: "POST", json: { values: { ...f, AGENT_AUDIO_REPLY: "off" } } });
      toast("Treinamento salvo. A IA já usa as novas configurações.");
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  async function preview() {
    setPlaying(true);
    try {
      await apiFetch("/api/settings", { method: "POST", json: { values: { AUDIO_PROVIDER: f!.AUDIO_PROVIDER, AUDIO_OPENAI_VOICE: f!.AUDIO_OPENAI_VOICE } } });
      const res = await fetch("/api/agent/tts-preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Falha ao gerar áudio");
      const a = new Audio(URL.createObjectURL(await res.blob()));
      a.onended = () => setPlaying(false);
      await a.play();
    } catch (e) { toast((e as Error).message, "bad"); setPlaying(false); }
  }

  if (loading || !f) return error ? <ErrorBox error={error} /> : <Loading />;
  const set = (k: string, v: string) => setF({ ...f, [k]: v });
  const defsOf = (g: string) => data.defs.filter((d: any) => d.group === g && !d.hidden);
  const groups = data.groups.filter((g: any) => g.id !== "agent");
  const waOnly = new Set(["followup", "groupsChat", "filters"]);

  return (
    <>
      {node}
      <PageHeader title="Treinamento & Comando da IA" subtitle="Ensine a IA a atender, escolha como ela responde, quando transfere para humano, follow-ups, áudio, mídias e postagens."
        actions={<Button onClick={save} loading={busy}><Save className="h-4 w-4" /> Salvar tudo</Button>} />
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <Section title="Instruções do atendimento (prompt)" icon={<BrainCircuit className="h-4 w-4" />} defaultOpen
            badge={<button type="button" onClick={(e) => { e.stopPropagation(); if (!f.AGENT_PROMPT || confirm("Substituir pelo modelo?")) set("AGENT_PROMPT", TEMPLATE); }} className="ml-2 inline-flex items-center gap-1 rounded-md border border-line px-2 py-0.5 text-[11px] font-normal text-muted hover:text-ink"><Wand2 className="h-3 w-3" /> usar modelo</button>}>
            <PromptWizard initial={{ empresa: f.BUSINESS_NAME, nomeIa: f.AGENT_NAME }} onUse={(p) => set("AGENT_PROMPT", p)} toast={toast} />
            <div className="mt-3"><Label>Prompt atual (você pode editar à mão)</Label></div>
            <Textarea rows={18} value={f.AGENT_PROMPT} onChange={(e) => set("AGENT_PROMPT", e.target.value)} placeholder={TEMPLATE} className="font-mono text-[13px] leading-relaxed" />
            <p className="mt-2 text-xs text-muted">Horários, especialidades, valores, convênios e tom de voz. A IA só agenda nos horários livres do Google Calendar conectado.</p>
          </Section>
          {groups.filter((g: any) => !waOnly.has(g.id) || has("whatsapp")).map((g: any) => (
            <Section key={g.id} title={g.title} description={g.description} icon={ICONS[g.id]} badge={g.id === "handoff" ? <Badge tone="accent">NOVO</Badge> : undefined}>
              {g.id === "media" ? (
                <div className="space-y-4"><GroupFields defs={defsOf(g.id)} f={f} set={set} /><MediaLibrary toast={toast} /></div>
              ) : g.id === "audio" ? (
                <div className="space-y-3">
                  <div className="rounded-lg border border-accent/30 bg-accent/5 p-3 text-xs text-muted">
                    <b className="text-ink">Como funciona:</b> 1) “Habilitar” apenas permite usar áudio. 2) Escolha <b>Substituir</b> (sempre áudio) ou <b>Inteligente</b> (responde em áudio quando o paciente manda áudio). Sem áudio habilitado, a IA responde só em texto.
                  </div>
                  <GroupFields defs={defsOf(g.id).filter((d: any) => !(d.key === "AUDIO_PROVIDER" && !has("voz")))} f={f} set={set} />
                  {!has("voz") && <p className="text-xs text-muted">ElevenLabs Premium não está liberado para esta conta — usando Voz Nativa GPT.</p>}
                  <Button variant="ghost" size="sm" onClick={preview} loading={playing}><Play className="h-3.5 w-3.5" /> Ouvir amostra da voz</Button>
                </div>
              ) : (
                <GroupFields defs={defsOf(g.id)} f={f} set={set} />
              )}
            </Section>
          ))}
          {has("whatsapp") && <Section title="Postagens Agendadas" description="Mensagens automáticas para grupos e contatos." icon={<CalendarClock className="h-4 w-4" />}><Posts toast={toast} /></Section>}
        </div>
        <div className="space-y-4">
          <Section title="Comando" icon={<Power className="h-4 w-4" />} defaultOpen>
            <div className="space-y-3">
              <FieldRow d={{ type: "switch", label: "IA respondendo pacientes", help: "Desligada: as conversas continuam entrando no CRM." }} value={f.AGENT_ENABLED} set={(v) => set("AGENT_ENABLED", v)} />
              <div><Label>Nome da assistente</Label><Input value={f.AGENT_NAME} onChange={(e) => set("AGENT_NAME", e.target.value)} /></div>
              <div><Label>Modelo de IA</Label><Select value={f.AGENT_MODEL} onChange={(e) => set("AGENT_MODEL", e.target.value)}><option value="openai">ChatGPT (OpenAI)</option><option value="gemini">Google Gemini</option></Select></div>
              <div className="grid grid-cols-3 gap-2">
                <div><Label>Consulta (min)</Label><Input type="number" value={f.AGENT_SLOT_MINUTES} onChange={(e) => set("AGENT_SLOT_MINUTES", e.target.value)} /></div>
                <div><Label>Abre (h)</Label><Input type="number" value={f.AGENT_WORK_START} onChange={(e) => set("AGENT_WORK_START", e.target.value)} /></div>
                <div><Label>Fecha (h)</Label><Input type="number" value={f.AGENT_WORK_END} onChange={(e) => set("AGENT_WORK_END", e.target.value)} /></div>
              </div>
            </div>
          </Section>
          <Button onClick={save} loading={busy} className="w-full py-3"><Save className="h-4 w-4" /> Salvar treinamento</Button>
        </div>
      </div>
    </>
  );
}
