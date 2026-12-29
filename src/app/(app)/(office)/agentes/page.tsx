"use client";
import { PremiumOffer } from "@/components/PremiumOffer";
import { useEffect, useRef, useState } from "react";
import { Bot, Plus, Sparkles, Save, Trash2, Wand2, Target, Headphones, Copy, Upload, ImageIcon, Lock, UserSearch } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Select, Switch, Textarea, useApi, useToast } from "@/components/ui";
import { AgentFace, FACES, faceIndex } from "@/components/AgentFace";
import { cn } from "@/lib/format";
import { useSearchParams } from "next/navigation";
import { SpecialistsTeam } from "@/components/SpecialistsTeam";
import { AutopilotCard } from "@/components/AutopilotCard";
import { useHasModule, useSession } from "@/components/SessionProvider";

/* eslint-disable @typescript-eslint/no-explicit-any */
const TYPES: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  sdr: { label: "SDR / Técnicas de Vendas", icon: Target, color: "orange" },
  receptivo: { label: "Atendimento Receptivo", icon: Headphones, color: "blue" },
  rh: { label: "Recrutamento (RH)", icon: UserSearch, color: "pink" },
};
const NEW_BASE = { id: "", name: "", type: "sdr", prompt: "", voiceId: "", active: true, avatarUrl: "" };

// Reduz a foto no navegador (256×256, recorte central) antes de salvar
function shrinkPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = 256;
      const s = Math.min(img.width, img.height);
      c.getContext("2d")!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256);
      resolve(c.toDataURL("image/jpeg", 0.85)); URL.revokeObjectURL(img.src);
    };
    img.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    img.src = URL.createObjectURL(file);
  });
}

export default function Page() {
  // Time de Vendas (?tipo=vendas: Receptivo e SDR) ou RH (?tipo=rh: Recrutamento), separados no Escritório
  const tipo = useSearchParams()?.get("tipo") ?? "";
  const has = useHasModule(); const session = useSession();
  const experts = has("especialistas") || session.isMasterOrg;
  const okType = (t: string) => (tipo === "rh" ? t === "rh" : tipo === "vendas" ? t !== "rh" : true);
  const NEW = { ...NEW_BASE, type: tipo === "rh" ? "rh" : "sdr" };
  const api = useApi<any[]>("/api/agents");
  const data = api.data ? api.data.filter((a) => okType(a.type)) : api.data;
  const { loading, error, reload: reloadList } = api;
  const lim = useApi<{ limit: number; used: number; nextPlan: string | null }>("/api/agents/limit");
  const prem = useApi<{ unlocked: boolean; prompts: { receptivo: string; sdr: string; followup?: string } | null; product: { name: string; price: number; buyUrl: string } | null }>("/api/premium-prompts");
  const reload = () => { reloadList(); lim.reload(); };
  const full = Boolean(lim.data?.limit && lim.data.used >= lim.data.limit);
  const [cur, setCur] = useState<any>(null);
  const [voices, setVoices] = useState<{ voice_id?: string; id?: string; name: string }[]>([]);
  const [gen, setGen] = useState({ product: "", company: "", audience: "", tone: "", extra: "" });
  const [busy, setBusy] = useState("");
  const { toast, node } = useToast();

  useEffect(() => { apiFetch<any>("/api/elevenlabs/voices", { method: "POST", json: {} }).then((r) => setVoices(r.voices ?? [])).catch(() => setVoices([])); }, []);
  useEffect(() => { if (data && !cur) setCur(data[0] ?? { ...NEW }); }, [data, cur]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setCur(null); }, [tipo]);

  const fileRef = useRef<HTMLInputElement>(null);
  async function save() {
    setBusy("save");
    try {
      // Sem foto escolhida: fixa o rosto da galeria (não muda se o nome for editado depois)
      const payload = { ...cur, avatarUrl: cur.avatarUrl || `face:${faceIndex("", cur.name)}` };
      const r = cur.id ? await apiFetch<any>(`/api/agents/${cur.id}`, { method: "PATCH", json: payload }) : await apiFetch<any>("/api/agents", { method: "POST", json: payload });
      setCur(r); toast("Agente salvo ✅"); reload();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function remove() {
    if (!cur.id || !confirm(`Excluir o agente "${cur.name}"?`)) return;
    await apiFetch(`/api/agents/${cur.id}`, { method: "DELETE" }).catch((e) => toast((e as Error).message, "bad"));
    setCur(null); reload();
  }
  async function aiFace() {
    if (!cur.id) { toast("Salve o agente primeiro e depois gere o rosto com IA.", "bad"); return; }
    setBusy("face");
    try { const r = await apiFetch<any>(`/api/agents/${cur.id}/avatar`, { method: "POST", json: {} }); setCur({ ...cur, avatarUrl: r.avatarUrl }); toast("Rosto gerado com IA ✨"); reload(); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  async function upload(file?: File) {
    if (!file) return;
    try { setCur({ ...cur, avatarUrl: await shrinkPhoto(file) }); toast("Foto carregada. Clique em Salvar agente."); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  async function generate() {
    setBusy("gen");
    try {
      const r = await apiFetch<any>("/api/agents/generate", { method: "POST", json: { ...gen, objective: cur.type } });
      setCur({ ...cur, prompt: r.prompt }); toast("Prompt profissional gerado ✨ Revise e clique em Salvar.");
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }

  const vid = (v: any) => v.voice_id ?? v.id;
  return (
    <>
      {node}
      <PremiumOfferIfLocked />
      <PageHeader title={tipo === "rh" ? "RH · Recrutamento" : tipo === "vendas" ? "Time de Vendas · Receptivo e SDR" : "Agentes de IA"} subtitle={tipo === "rh" ? "A agente de recrutamento conversa com os candidatos no WhatsApp, qualifica e te manda quem vale contratar. Escolha em Configurações → WhatsApp qual número ela atende." : "Crie vários agentes (vendedor SDR ou atendimento receptivo), cada um com seu prompt e sua voz. Depois escolha em Configurações → WhatsApp qual agente atende cada número."} actions={<div className="flex items-center gap-2">
        {!!lim.data?.limit && <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${full ? "border-warn/50 text-warn" : "border-line text-muted"}`}>{lim.data.used} de {lim.data.limit} agente{lim.data.limit > 1 ? "s" : ""} do plano</span>}
        {full
          ? <a href={`/assinatura?recurso=agentes${lim.data?.nextPlan ? `&plano=${lim.data.nextPlan}` : ""}`} className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1565c0] to-[#22c55e] px-4 py-2 text-sm font-bold text-white"><Sparkles className="h-4 w-4" /> Fazer upgrade para criar mais</a>
          : <Button onClick={() => setCur({ ...NEW })}><Plus className="h-4 w-4" /> Novo agente</Button>}
      </div>} />
      {loading && !data ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
          <Card title="Seus agentes" icon={<Bot className="h-4 w-4" />}>
            {!data?.length && <Empty>Nenhum agente ainda. Clique em “Novo agente”.</Empty>}
            <div className="space-y-2">
              {(data ?? []).map((a) => {
                const T = TYPES[a.type] ?? TYPES.receptivo;
                return (
                  <button key={a.id} onClick={() => setCur(a)} className={cn("flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition", cur?.id === a.id ? "border-accent bg-accent/8 shadow" : "border-line hover:border-accent/40")}>
                    <AgentFace name={a.name} avatarUrl={a.avatarUrl} size={44} />
                    <span className="min-w-0 flex-1"><b className="block truncate">{a.name}</b><span className="text-[11px] text-muted">{T.label}</span></span>
                    {!a.active && <Badge>pausado</Badge>}
                  </button>
                );
              })}
            </div>
          </Card>

          {cur && (
            <div className="space-y-4">
              <Card title={cur.id ? `Editar: ${cur.name}` : "Novo agente"} icon={<Bot className="h-4 w-4" />}>
                <div className="grid gap-3 md:grid-cols-3">
                  <div><Label>Nome do agente</Label><Input value={cur.name} onChange={(e) => setCur({ ...cur, name: e.target.value })} placeholder="Ex.: Lucas – Vendas" /></div>
                  <div><Label>Tipo</Label><Select value={cur.type} onChange={(e) => setCur({ ...cur, type: e.target.value })}>{tipo !== "rh" && <><option value="sdr">SDR / Técnicas de Vendas</option><option value="receptivo">Atendimento Receptivo</option></>}{tipo !== "vendas" && <option value="rh">Recrutamento (RH)</option>}</Select></div>
                  <div>
                    <Label>Voz ElevenLabs</Label>
                    <Select value={cur.voiceId} onChange={(e) => setCur({ ...cur, voiceId: e.target.value })}>
                      <option value="">Voz padrão da conta</option>
                      {voices.map((v) => <option key={vid(v)} value={vid(v)}>{v.name}</option>)}
                    </Select>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2 text-sm"><Switch checked={cur.active} onChange={(v) => setCur({ ...cur, active: v })} /> Agente ativo</div>
                <div className="mt-4 flex flex-wrap items-start gap-4 rounded-2xl border border-line p-3">
                  <AgentFace name={cur.name} avatarUrl={cur.avatarUrl} size={96} />
                  <div className="min-w-0 flex-1">
                    <Label>Rosto do agente</Label>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {FACES.slice(0, 4).map((_, i) => (
                        <button key={i} type="button" title={`Rosto ${i + 1}`} onClick={() => setCur({ ...cur, avatarUrl: `face:${i}` })}
                          className={cn("rounded-full transition hover:scale-110", (cur.avatarUrl || `face:${faceIndex("", cur.name)}`) === `face:${i}` ? "ring-2 ring-accent ring-offset-2" : "")}>
                          <AgentFace avatarUrl={`face:${i}`} size={34} ring={false} badge={false} />
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
                      <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()}><Upload className="h-3.5 w-3.5" /> Enviar foto</Button>
                      <Button size="sm" variant="ghost" onClick={aiFace} loading={busy === "face"}><ImageIcon className="h-3.5 w-3.5" /> Gerar rosto realista com IA</Button>
                    </div>
                  </div>
                </div>
              </Card>

              <Card title={<span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-accent" /> Gerar Prompt Profissional com IA</span>}>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="md:col-span-2"><Label>Produto ou serviço *</Label><Input value={gen.product} onChange={(e) => setGen({ ...gen, product: e.target.value })} placeholder="Ex.: Site profissional + hospedagem por R$ 39,90/mês para pequenos negócios" /></div>
                  <div><Label>Empresa</Label><Input value={gen.company} onChange={(e) => setGen({ ...gen, company: e.target.value })} /></div>
                  <div><Label>Público</Label><Input value={gen.audience} onChange={(e) => setGen({ ...gen, audience: e.target.value })} placeholder="Ex.: donos de barbearia e salão" /></div>
                  <div><Label>Tom de voz</Label><Input value={gen.tone} onChange={(e) => setGen({ ...gen, tone: e.target.value })} placeholder="Ex.: descontraído e confiante" /></div>
                  <div><Label>Observações (preços, garantias, links)</Label><Input value={gen.extra} onChange={(e) => setGen({ ...gen, extra: e.target.value })} /></div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {(["sdr", "receptivo"] as const).map((t) => <button key={t} onClick={() => setCur({ ...cur, type: t })} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", cur.type === t ? "border-transparent bg-accent text-on-accent" : "border-line")}>Objetivo: {TYPES[t].label}</button>)}
                  {prem.data?.unlocked && prem.data.prompts ? (
                    <Button variant="ghost" title="Prompt Premium com SPIN Selling, quebra de objeções, agendamento e venda de sites" onClick={() => {
                      if (cur.prompt.trim() && !confirm("Substituir o prompt atual pelo modelo pronto?")) return;
                      setCur({ ...cur, prompt: cur.type === "sdr" ? prem.data!.prompts!.sdr : prem.data!.prompts!.receptivo });
                      toast("Prompt Premium carregado: troque os trechos entre colchetes pelos dados da sua empresa.");
                    }}><Sparkles className="h-4 w-4" /> Usar Prompt Premium ({TYPES[cur.type]?.label ?? "Receptivo"})</Button>
                  ) : null}
                  {prem.data?.unlocked && prem.data.prompts?.followup ? (
                    <Button variant="ghost" title="Script de follow-up: recupera quem sumiu, pediu para pensar ou deixou o pagamento pendente" onClick={() => {
                      if (cur.prompt.trim() && !confirm("Substituir o prompt atual pelo script de Follow-up?")) return;
                      setCur({ ...cur, type: "receptivo", prompt: prem.data!.prompts!.followup! });
                      toast("Script de Follow-up carregado: troque os trechos entre colchetes pelos dados da sua empresa.");
                    }}><Sparkles className="h-4 w-4" /> Usar Script de Follow-up</Button>
                  ) : null}
                  {prem.data?.unlocked && prem.data.prompts ? null : prem.data?.product ? (
                    <a href={prem.data.product.buyUrl} target="_blank" rel="noreferrer"><Button variant="ghost" title="IA Receptiva + IA SDR com SPIN Selling e quebra de objeções"><Lock className="h-4 w-4" /> Scripts de Vendas (3) – {prem.data.product.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} (os 2)</Button></a>
                  ) : null}
                  <Button className="ml-auto" onClick={generate} loading={busy === "gen"} disabled={!gen.product.trim()}><Wand2 className="h-4 w-4" /> Gerar Prompt Profissional com IA</Button>
                </div>
                <p className="mt-2 text-[11px] text-muted">A IA monta identidade, roteiro de conversa, gatilhos mentais, quebra de objeções e condução para o fechamento. Usa a sua chave OpenAI já salva.</p>
              </Card>

              <Card title="Prompt do agente" actions={<Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(cur.prompt); toast("Prompt copiado."); }}><Copy className="h-3.5 w-3.5" /></Button>}>
                <Textarea rows={18} value={cur.prompt} onChange={(e) => setCur({ ...cur, prompt: e.target.value })} placeholder="Cole ou gere o prompt com IA…" className="font-mono text-xs" />
                <div className="mt-3 flex gap-2">
                  <Button onClick={save} loading={busy === "save"} disabled={!cur.name.trim()}><Save className="h-4 w-4" /> Salvar agente</Button>
                  {cur.id && <Button variant="ghost" className="text-bad" onClick={remove}><Trash2 className="h-4 w-4" /> Excluir</Button>}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}
      {experts && tipo === "rh" && <div className="mt-6"><AutopilotCard only={["AUTOPILOT_RH"]} /></div>}
      {experts && tipo === "vendas" && <div className="mt-6"><SpecialistsTeam embedded ids={["vendas"]} title="Juliana · Consultora de Vendas" subtitle="SPIN Selling e Storytelling: roteiros, quebra de objeções e o que está travando as vendas nas conversas." autopilot={["AUTOPILOT_VENDAS"]} /></div>}
    </>
  );
}

// Quem ainda não tem os Prompts Premium vê a oferta no topo do Estúdio de Agentes
function PremiumOfferIfLocked() {
  const { data } = useApi<{ unlocked: boolean }>("/api/premium-prompts");
  return data && !data.unlocked ? <PremiumOffer /> : null;
}
