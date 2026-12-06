// Estúdio de Agentes de IA: vários agentes (SDR de vendas ou atendimento receptivo), cada um com prompt e voz ElevenLabs
import { AsyncLocalStorage } from "node:async_hooks";
import { prisma } from "./db";
import { getConfig } from "./settings";
import { currentOrgId, withSystem } from "./context";
import { PLANS, planRank } from "./modules";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const AGENT_TYPES = { sdr: "SDR / Técnicas de Vendas", receptivo: "Atendimento Receptivo" } as const;

// Voz do agente que está respondendo agora (usada pelo ElevenLabs sem mexer na voz padrão salva)
const voiceStore = new AsyncLocalStorage<{ voiceId?: string }>();
export const withAgentVoice = <T,>(voiceId: string | undefined, fn: () => Promise<T>) => voiceStore.run({ voiceId }, fn);
export const currentAgentVoice = () => voiceStore.getStore()?.voiceId || undefined;

export async function loadAgent(id?: string | null) {
  if (!id) return null;
  const a = await prisma.aiAgent.findUnique({ where: { id } }).catch(() => null);
  return a?.active ? a : null;
}

export async function generateAgentPrompt(d: { product: string; objective: "sdr" | "receptivo"; company?: string; audience?: string; tone?: string; extra?: string }) {
  const cfg = await getConfig();
  if (!cfg.OPENAI_API_KEY) throw new Error("Cadastre a OpenAI API Key em Configurações → IA.");
  if (!d.product?.trim()) throw new Error("Descreva o produto ou serviço.");
  const goal = d.objective === "sdr"
    ? "SDR / vendas ativas: qualificar o lead (BANT/SPIN), gerar desejo, usar gatilhos mentais (escassez, urgência, prova social, autoridade, reciprocidade, compromisso), quebrar objeções (preço, tempo, confiança, 'vou pensar', 'vou falar com meu sócio') e conduzir para o fechamento (link de pagamento ou agendamento)."
    : "atendimento receptivo: acolher, entender a necessidade, tirar dúvidas com clareza, apresentar a solução certa, tratar objeções com empatia e conduzir para o próximo passo (agendamento, orçamento ou compra), passando para um humano quando necessário.";
  const res = await fetch(`${process.env.DRB_TEST_OPENAI_URL || "https://api.openai.com"}/v1/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini", temperature: 0.7,
      messages: [
        { role: "system", content: "Você é especialista em vendas consultivas e engenharia de prompts para agentes de IA que atendem pelo WhatsApp no Brasil. Escreva prompts de sistema completos, práticos e em português do Brasil, prontos para colar." },
        { role: "user", content: `Crie o PROMPT DE SISTEMA de um agente de IA para WhatsApp.
Empresa: ${d.company || "(não informada)"}
Produto/serviço: ${d.product}
Objetivo: ${goal}
Público: ${d.audience || "(definir pelo produto)"}
Tom de voz: ${d.tone || "próximo, confiante e profissional"}
Observações: ${d.extra || "nenhuma"}

Estruture com títulos em MAIÚSCULAS:
1. IDENTIDADE E MISSÃO
2. ESTILO DE CONVERSA (mensagens curtas de WhatsApp, 1 pergunta por vez, sem textão, no máximo 1 emoji)
3. ROTEIRO DA CONVERSA (abertura, descoberta/qualificação com perguntas exemplo, apresentação da solução ligada à dor, chamada para ação)
4. GATILHOS MENTAIS (como e quando usar cada um, com frases exemplo)
5. QUEBRA DE OBJEÇÕES (pelo menos 6 objeções comuns com resposta modelo)
6. FECHAMENTO (técnicas: alternativa, resumo de benefícios, urgência honesta; quando enviar link/agendar)
7. REGRAS (não inventar preços, prazos ou garantias que não foram informados; transferir para humano em reclamação grave; nunca pressionar de forma desonesta)
Responda somente com o prompt.` },
      ],
    }),
    signal: AbortSignal.timeout(24000),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`ChatGPT: ${data.error?.message ?? res.statusText}`);
  return String(data.choices?.[0]?.message?.content ?? "").trim();
}

// Limite de agentes do plano (0 = ilimitado; Super Admin fora do modo "acessar cliente" não tem limite)
export async function agentLimitInfo(unlimited = false) {
  const id = currentOrgId();
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id }, select: { agentLimit: true, planTier: true, isMaster: true } }));
  const used = await prisma.aiAgent.count({ where: { organizationId: id } });
  const limit = unlimited || org?.isMaster ? 0 : org?.agentLimit ?? 0;
  const next = PLANS.find((p) => planRank(p.id) > planRank(org?.planTier || "") && (p.agents === 0 || p.agents > limit)) ?? null;
  return { limit, used, planTier: org?.planTier ?? "", nextPlan: limit ? next?.id ?? null : null };
}
