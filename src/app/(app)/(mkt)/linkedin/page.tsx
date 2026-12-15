"use client";
// LinkedIn (cadência assistida): o painel diz quem chamar hoje e qual mensagem mandar; o envio é um clique seu no LinkedIn
import { useState } from "react";
import { CheckCircle2, Copy, ExternalLink, Linkedin, MessageCircleReply, Plus, Settings2, Trash2, UserCheck, XCircle } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, Input, Label, Loading, Modal, Textarea, useApi, useToast } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
const ST: Record<string, { l: string; t: "ok" | "warn" | "bad" | "neutral" | "accent" | "violet" }> = {
  automatico: { l: "no Snov.io (automático)", t: "violet" }, novo: { l: "convite a enviar", t: "accent" }, convite: { l: "aguardando aceitar", t: "warn" }, ativo: { l: "em cadência", t: "accent" }, respondeu: { l: "respondeu", t: "ok" }, encerrado: { l: "encerrado", t: "neutral" },
};
const when = (d?: string | null) => (d ? new Date(d).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }) : "");

export default function LinkedinPage() {
  const [v, setV] = useState(0);
  const { data, loading } = useApi<any>(`/api/linkedin?v=${v}`);
  const reload = () => setV((x) => x + 1);
  const { toast, node } = useToast();
  const [add, setAdd] = useState(false);
  const [text, setText] = useState("");
  const [edit, setEdit] = useState<any[] | null>(null);
  const [busy, setBusy] = useState("");
  const [tab, setTab] = useState<"hoje" | "todos">("hoje");

  const leads: any[] = data?.leads ?? [];
  const today = leads.filter((l) => (l.status === "novo" || l.status === "ativo") && l.nextAt && new Date(l.nextAt).getTime() <= Date.now() + 3600_000);
  const list = tab === "hoje" ? today : leads;

  async function act(l: any, action: string, msg?: string) {
    setBusy(`${action}:${l.id}`);
    try { await apiFetch(`/api/linkedin/${l.id}`, { method: "POST", json: { action } }); if (msg) toast(msg); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function copyOpen(l: any) {
    if (l.message) await navigator.clipboard?.writeText(l.message).catch(() => null);
    if (l.profileUrl) window.open(l.profileUrl, "_blank", "noopener");
    toast(l.step === 0 ? "Perfil aberto: clique em Conectar no LinkedIn e depois em “Enviei” aqui." : "Mensagem copiada e perfil aberto: cole no LinkedIn, envie e clique em “Enviei” aqui.");
  }
  async function addLeads() {
    setBusy("add");
    try { const r = await apiFetch<any>("/api/linkedin", { method: "POST", json: { text } }); toast(`${r.added} pessoa(s) adicionada(s)${r.snovio ? ` e ${r.snovio} enviada(s) para o Snov.io (automático)` : ""}.${r.erro ? ` Snov.io: ${r.erro}` : ""}`, r.erro ? "bad" : undefined); setAdd(false); setText(""); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function saveSteps() {
    setBusy("steps");
    try { await apiFetch("/api/linkedin", { method: "POST", json: { steps: edit } }); toast("Mensagens da cadência salvas."); setEdit(null); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }

  return (
    <>
      {node}
      <PageHeader title="LinkedIn (cadência)" subtitle="Dois jeitos: automático pelo Snov.io (convite e mensagens saem sozinhos pela campanha de lá) ou manual, com o painel dizendo quem chamar hoje e a mensagem pronta para copiar e colar."
        actions={<>
          <Button variant="ghost" onClick={() => setEdit(data?.steps ?? [])}><Settings2 className="h-4 w-4" /> Mensagens</Button>
          <Button onClick={() => setAdd(true)}><Plus className="h-4 w-4" /> Adicionar pessoas</Button>
        </>} />

      <SnovCard snov={data?.snov} pending={leads.filter((l) => ["novo", "convite", "ativo"].includes(l.status) && l.profileUrl).length} toast={toast} reload={reload} />

      <div className="mb-3 flex gap-1">
        {([["hoje", `Para hoje (${today.length})`], ["todos", `Todos (${leads.length})`]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-lg border px-3 py-1.5 text-sm ${tab === k ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted"}`}>{l}</button>
        ))}
      </div>

      {loading && !data ? <Loading /> : !list.length ? (
        <Card><Empty>{tab === "hoje" ? "Ninguém para chamar hoje. 🎉 Adicione pessoas ou veja a aba Todos." : "Nenhuma pessoa ainda. Clique em “Adicionar pessoas” e cole: Nome | Empresa | link do perfil."}</Empty></Card>
      ) : (
        <div className="space-y-3">
          {list.map((l) => (
            <Card key={l.id}>
              <div className="flex flex-wrap items-center gap-2">
                <Linkedin className="h-4 w-4 text-[#0a66c2]" />
                <b>{l.name || "Sem nome"}</b>{l.company && <span className="text-sm text-muted">· {l.company}</span>}
                <Badge tone={ST[l.status]?.t ?? "neutral"}>{ST[l.status]?.l ?? l.status}</Badge>
                {l.status !== "respondeu" && l.status !== "encerrado" && <span className="text-xs text-muted">Etapa: {l.stepTitle}{l.nextAt ? ` · ${new Date(l.nextAt).getTime() <= Date.now() + 3600_000 ? "hoje" : when(l.nextAt)}` : ""}</span>}
                <div className="ml-auto flex flex-wrap gap-1">
                  {l.profileUrl && <a href={l.profileUrl} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><ExternalLink className="h-3.5 w-3.5" /> Perfil</Button></a>}
                  {l.status !== "respondeu" && <Button size="sm" variant="ghost" onClick={() => act(l, "replied", "Marcado como respondeu: saiu da cadência.")} title="A pessoa respondeu: para de mandar"><MessageCircleReply className="h-3.5 w-3.5" /> Respondeu</Button>}
                  {l.status !== "encerrado" && l.status !== "respondeu" && <Button size="sm" variant="ghost" onClick={() => act(l, "stop", "Cadência encerrada para esta pessoa.")} title="Encerrar"><XCircle className="h-3.5 w-3.5" /></Button>}
                  <Button size="sm" variant="ghost" onClick={() => { if (confirm("Remover esta pessoa da lista?")) act(l, "delete", "Removida."); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
              {(l.status === "novo" || l.status === "ativo") && (
                <div className="mt-3 space-y-2">
                  {l.message ? <p className="whitespace-pre-line rounded-xl border border-line bg-bg/60 p-3 text-sm">{l.message}</p> : <p className="text-sm text-muted">Envie o convite de conexão (sem nota) pelo botão Conectar no perfil.</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => copyOpen(l)} disabled={!l.profileUrl && !l.message}><Copy className="h-3.5 w-3.5" /> {l.message ? "Copiar + Abrir perfil" : "Abrir perfil"}</Button>
                    <Button size="sm" variant="success" onClick={() => act(l, "sent", l.step === 0 ? "Convite marcado como enviado. Quando aceitar, clique em “Aceitou”." : "Enviado! A próxima mensagem aparece aqui no dia certo.")} loading={busy === `sent:${l.id}`}><CheckCircle2 className="h-3.5 w-3.5" /> Enviei</Button>
                  </div>
                </div>
              )}
              {l.status === "convite" && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted">Convite enviado em {when(l.lastAt)}. Quando a pessoa aceitar:</span>
                  <Button size="sm" variant="success" onClick={() => act(l, "accepted", `Conexão aceita! A 1ª mensagem aparece em ${data?.steps?.[1]?.delayDays ?? 7} dia(s).`)}><UserCheck className="h-3.5 w-3.5" /> Aceitou</Button>
                </div>
              )}
              {l.status === "ativo" && l.nextAt && new Date(l.nextAt).getTime() > Date.now() + 3600_000 && (
                <button className="mt-2 text-xs text-accent hover:underline" onClick={() => act(l, "now")}>Quero mandar a próxima mensagem agora</button>
              )}
            </Card>
          ))}
        </div>
      )}

      {add && <Modal open onClose={() => setAdd(false)} title="Adicionar pessoas do LinkedIn">
        <div className="space-y-3 text-sm">
          <p className="text-muted">Uma pessoa por linha: <b>Nome | Empresa | link do perfil</b>. Ex.: <i>Paulo Souza | Imobiliária Alfa | https://www.linkedin.com/in/paulosouza</i></p>
          <Textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Paulo Souza | Imobiliária Alfa | https://www.linkedin.com/in/paulosouza"} />
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setAdd(false)}>Cancelar</Button><Button onClick={addLeads} loading={busy === "add"} disabled={!text.trim()}><Plus className="h-4 w-4" /> Adicionar</Button></div>
        </div>
      </Modal>}

      {edit && <Modal open onClose={() => setEdit(null)} title="Mensagens da cadência">
        <div className="max-h-[70vh] space-y-3 overflow-y-auto text-sm">
          <p className="text-muted">Use <b>{"{nome}"}</b> (primeiro nome) e <b>{"{empresa}"}</b>. A 1ª etapa é o convite de conexão; as outras são mensagens, cada uma alguns dias depois da anterior.</p>
          {edit.map((s, i) => (
            <div key={i} className="space-y-1 rounded-xl border border-line p-2">
              <div className="flex flex-wrap items-center gap-2">
                <Input value={s.title} onChange={(e) => setEdit(edit.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} className="max-w-xs py-1" />
                {i > 0 && <><Label>dias depois</Label><Input type="number" value={s.delayDays} onChange={(e) => setEdit(edit.map((x, j) => (j === i ? { ...x, delayDays: Number(e.target.value) } : x)))} className="w-20 py-1" /></>}
                {i > 1 && <button className="ml-auto text-xs text-bad" onClick={() => setEdit(edit.filter((_, j) => j !== i))}>remover</button>}
              </div>
              {i > 0 && <Textarea rows={5} value={s.text} onChange={(e) => setEdit(edit.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />}
            </div>
          ))}
          <div className="flex flex-wrap justify-between gap-2">
            <div className="flex gap-2">
              {edit.length < 8 && <Button size="sm" variant="ghost" onClick={() => setEdit([...edit, { title: `${edit.length}ª mensagem`, delayDays: 3, text: "Fala {nome}!\n\n" }])}><Plus className="h-3.5 w-3.5" /> Mensagem</Button>}
              <Button size="sm" variant="ghost" onClick={() => setEdit(data?.defaults ?? [])}>Voltar ao modelo Scala AI</Button>
            </div>
            <div className="flex gap-2"><Button variant="ghost" onClick={() => setEdit(null)}>Cancelar</Button><Button onClick={saveSteps} loading={busy === "steps"}>Salvar</Button></div>
          </div>
        </div>
      </Modal>}
    </>
  );
}


// Modo automático: as pessoas vão para a lista do Snov.io e a campanha de lá faz convite e mensagens sozinha
function SnovCard({ snov, pending, toast, reload }: { snov?: { configured: boolean; listId: string; auto: boolean }; pending: number; toast: (m: string, t?: any) => void; reload: () => void }) {
  const [lists, setLists] = useState<{ id: string; name: string; contacts: number }[] | null>(null);
  const [busy, setBusy] = useState("");
  if (!snov) return null;
  async function loadLists() {
    setBusy("lists");
    try { setLists((await apiFetch<any>("/api/linkedin/snovio")).lists); } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function save(json: any, msg: string) {
    setBusy("save");
    try { const r = await apiFetch<any>("/api/linkedin/snovio", { method: "POST", json }); toast(r.sent !== undefined ? `${r.sent} pessoa(s) enviada(s) para o Snov.io.${r.erros?.length ? ` Erro: ${r.erros[0]}` : ""}` : msg, r.erros?.length ? "bad" : undefined); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  if (!snov.configured) return (
    <Card title="🤖 Quer que vá sozinho? Conecte o Snov.io" className="mb-3">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
        <li>Crie a conta em <b>snov.io</b> e ligue a <b>Automação de LinkedIn</b> (lá você conecta o seu LinkedIn, dentro do Snov.io).</li>
        <li>No Snov.io, crie uma <b>lista</b> (ex.: “Painel Scala”) e uma <b>campanha</b> com os passos: convite de conexão → mensagem 1 → mensagem 2 → mensagem 3 (pode usar os textos do botão “Mensagens” daqui). Na campanha, escolha essa lista e ligue a opção de <b>adicionar novos prospects automaticamente</b>.</li>
        <li>Copie o <b>User ID</b> e o <b>Secret</b> em app.snov.io/account/api e cole em <b>Configurações → LinkedIn automático (Snov.io)</b>.</li>
        <li>Volte aqui, escolha a lista e pronto: quem você adicionar vai direto para a campanha.</li>
      </ol>
    </Card>
  );
  return (
    <Card title="🤖 LinkedIn automático (Snov.io)" className="mb-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {lists ? (
          <select defaultValue={snov.listId} onChange={(e) => save({ listId: e.target.value }, "Lista salva.")} className="rounded-lg border border-line bg-panel px-2 py-1.5">
            <option value="">Escolha a lista da campanha…</option>
            {lists.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.contacts})</option>)}
          </select>
        ) : <Button size="sm" variant="ghost" onClick={loadLists} loading={busy === "lists"}>{snov.listId ? `Lista ${snov.listId} · trocar` : "Escolher a lista do Snov.io"}</Button>}
        <label className="flex items-center gap-2"><input type="checkbox" defaultChecked={snov.auto} onChange={(e) => save({ auto: e.target.checked }, e.target.checked ? "Quem você adicionar vai direto para o Snov.io." : "Envio automático desligado.")} disabled={!snov.listId} /> Mandar sozinho quem eu adicionar</label>
        <Button size="sm" className="ml-auto" disabled={!snov.listId || !pending} loading={busy === "save"} onClick={() => { if (confirm(`Mandar ${pending} pessoa(s) para a campanha do Snov.io? Elas saem da fila manual.`)) save({ all: true }, ""); }}>Mandar {pending} para o Snov.io</Button>
      </div>
      <p className="mt-2 text-xs text-muted">O convite e as mensagens saem pela campanha do Snov.io, com o seu LinkedIn conectado lá. Respostas aparecem no Snov.io (Inbox).</p>
    </Card>
  );
}
