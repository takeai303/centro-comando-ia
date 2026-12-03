"use client";
import { useEffect, useState } from "react";
import { BrainCircuit, Save, Wand2, AudioLines, Power } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Button, Card, ErrorBox, Input, Label, Loading, Select, Textarea, useApi, useToast } from "@/components/ui";
import { useHasModule } from "@/components/SessionProvider";

/* eslint-disable @typescript-eslint/no-explicit-any */

const TEMPLATE = `Você é a recepcionista virtual da Clínica [NOME]. Atenda com simpatia, acolhimento e objetividade.

HORÁRIOS: segunda a sexta, 8h às 18h; sábado, 8h às 12h.
ENDEREÇO: [endereço completo] – estacionamento no local.
ESPECIALIDADES / PROCEDIMENTOS:
- Avaliação odontológica (gratuita)
- Limpeza, clareamento, implantes, ortodontia
VALORES: informe apenas os valores abaixo; para os demais diga que são definidos na avaliação.
- Limpeza: R$ 180
CONVÊNIOS: Amil Dental, Bradesco Dental, OdontoPrev. Também atendemos particular (PIX, cartão em até 10x).
TOM DE VOZ: próximo, educado, use o primeiro nome do paciente, no máximo 1 emoji por mensagem.

OBJETIVO: entender o que o paciente precisa, coletar NOME COMPLETO e PROCEDIMENTO, oferecer 2 ou 3 horários livres e confirmar o agendamento da avaliação.
NUNCA: dê diagnósticos, prometa resultados ou invente valores. Em caso de dor forte ou emergência, transfira para um humano.`;

export default function Page() {
  const { data, error, loading } = useApi<any>("/api/settings?page=treinamento");
  const has = useHasModule();
  const [f, setF] = useState<Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  const { toast, node } = useToast();

  useEffect(() => {
    if (data) setF(Object.fromEntries(data.defs.map((d: any) => [d.key, data.values[d.key]?.value || d.default || ""])));
  }, [data]);

  async function save() {
    setBusy(true);
    try {
      await apiFetch("/api/settings", { method: "POST", json: { values: f } });
      toast("Treinamento salvo. A IA já usa as novas instruções.");
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setBusy(false);
    }
  }

  const set = (k: string, v: string) => setF({ ...f!, [k]: v });
  return (
    <>
      {node}
      <PageHeader title="Treinamento & Comando da IA" subtitle="Ensine a IA como atender os pacientes no WhatsApp e no Instagram: horários, especialidades, valores, convênios e tom de voz." />
      {loading || !f ? (error ? <ErrorBox error={error} /> : <Loading />) : (
        <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          <Card title="Instruções do atendimento (prompt)" icon={<BrainCircuit className="h-4 w-4" />} actions={<Button size="sm" variant="ghost" onClick={() => !f.AGENT_PROMPT || confirm("Substituir pelo modelo?") ? set("AGENT_PROMPT", TEMPLATE) : null}><Wand2 className="h-3.5 w-3.5" /> Usar modelo de clínica</Button>}>
            <Textarea rows={22} value={f.AGENT_PROMPT} onChange={(e) => set("AGENT_PROMPT", e.target.value)} placeholder={TEMPLATE} className="font-mono text-[13px] leading-relaxed" />
            <p className="mt-2 text-xs text-muted">Dica: quanto mais detalhes (valores, convênios, regras), melhores as respostas. A IA só agenda nos horários livres do Google Calendar conectado.</p>
          </Card>
          <div className="space-y-4">
            <Card title="Comando" icon={<Power className="h-4 w-4" />}>
              <div className="space-y-3">
                <div><Label>IA respondendo pacientes</Label>
                  <Select value={f.AGENT_ENABLED} onChange={(e) => set("AGENT_ENABLED", e.target.value)}><option value="on">Ativada</option><option value="off">Desativada (só registra no CRM)</option></Select>
                </div>
                <div><Label>Nome da assistente</Label><Input value={f.AGENT_NAME} onChange={(e) => set("AGENT_NAME", e.target.value)} /></div>
                <div><Label>Modelo de IA</Label>
                  <Select value={f.AGENT_MODEL} onChange={(e) => set("AGENT_MODEL", e.target.value)}><option value="openai">ChatGPT (OpenAI)</option><option value="gemini">Google Gemini</option></Select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div><Label>Consulta (min)</Label><Input type="number" value={f.AGENT_SLOT_MINUTES} onChange={(e) => set("AGENT_SLOT_MINUTES", e.target.value)} /></div>
                  <div><Label>Abre (h)</Label><Input type="number" value={f.AGENT_WORK_START} onChange={(e) => set("AGENT_WORK_START", e.target.value)} /></div>
                  <div><Label>Fecha (h)</Label><Input type="number" value={f.AGENT_WORK_END} onChange={(e) => set("AGENT_WORK_END", e.target.value)} /></div>
                </div>
              </div>
            </Card>
            <Card title="Áudio Humanizado" icon={<AudioLines className="h-4 w-4" />}>
              {has("voz") ? (
                <>
                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-line bg-bg/40 p-3">
                    <span className="text-sm">Responder pacientes com Áudio Humanizado (ElevenLabs)</span>
                    <input type="checkbox" className="h-5 w-5 accent-emerald-400" checked={f.AGENT_AUDIO_REPLY === "on"} onChange={(e) => set("AGENT_AUDIO_REPLY", e.target.checked ? "on" : "off")} />
                  </label>
                  <p className="mt-2 text-xs text-muted">No WhatsApp a IA responde com áudio na voz escolhida em Configurações → ElevenLabs. Confirmações de agendamento também vão por texto.</p>
                </>
              ) : (
                <p className="text-sm text-muted">O módulo de Áudio ElevenLabs não está liberado para esta conta.</p>
              )}
            </Card>
            <Button onClick={save} loading={busy} className="w-full py-3"><Save className="h-4 w-4" /> Salvar treinamento</Button>
          </div>
        </div>
      )}
    </>
  );
}
