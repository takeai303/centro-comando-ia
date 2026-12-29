// Analista de Tráfego IA: lê os dados completos da conta da Meta e devolve diagnóstico,
// recomendações por campanha, conjuntos e anúncios, e próximos passos. Segue o comando do usuário.
import { generateJSON } from "./ai";
import { metaDeepData } from "./meta-ads";
import { getConfig, saveSettings } from "./settings";

export type Verdict = "escalar" | "manter" | "otimizar" | "pausar" | "reativar" | "sem dados";
export type AdsAnalysis = {
  nota: number;
  resumo: string;
  resposta: string;
  destaques: string[];
  alertas: string[];
  campanhas: { id: string; nome: string; veredito: Verdict; motivo: string; acoes: string[] }[];
  melhores_anuncios: { nome: string; motivo: string }[];
  piores_anuncios: { nome: string; motivo: string }[];
  proximos_passos: string[];
  ideias_criativos: string[];
};

const SYSTEM = `Você é Rafael, gestor de tráfego sênior especialista em Meta Ads (Facebook e Instagram) no Brasil, com mais de R$ 10 milhões gerenciados. Você pensa como dono do dinheiro.
Analise os dados reais da conta (JSON) e responda em português do Brasil, simples e direto, como para um empresário.
Método de diagnóstico (pela ordem do funil): CPM alto → público pequeno ou criativo de baixa qualidade; CTR de link baixo → gancho/criativo fraco; CPC alto com CTR bom → CPM alto; clique bom e conversão baixa → problema na página, oferta, preço ou checkout (não no anúncio); frequência alta com CTR caindo → fadiga de criativo. Respeite a fase de aprendizado (cerca de 50 resultados por semana por conjunto): não recomende mexer em conjunto que está aprendendo, a não ser que esteja claramente queimando dinheiro. Julgue com janela de 3 a 7 dias, não por horas.
Regras de decisão: pausar anúncio que gastou 1,5 a 2× o CPA médio da conta sem resultado; escalar o que está abaixo do CPA médio com +20% a 30% de verba a cada 48-72h ou duplicando o vencedor; nunca dobrar a verba de uma vez; trocar criativo com frequência acima de 3 em público frio.
Regras:
- Use SOMENTE os números do JSON. Nunca invente métricas. Se faltar dado, diga que falta.
- Métricas importantes: gasto, CPA (custo por resultado), CPC, CTR, CPM, frequência, ROAS, taxa de conversão do clique.
- Referências gerais (use com bom senso): CTR de link abaixo de 0,8% indica criativo fraco; frequência acima de 3 indica público saturado; CPA muito acima da média da conta indica desperdício; ROAS abaixo de 1 dá prejuízo.
- Para cada campanha dê um veredito: "escalar", "manter", "otimizar", "pausar", "reativar" (para campanhas pausadas que tinham bom resultado) ou "sem dados".
- Ações devem ser concretas (ex.: "aumentar a verba 20% a cada 3 dias", "trocar o criativo X", "duplicar o conjunto Y com público semelhante").
- Responda o pedido do usuário no campo "resposta" (texto corrido, pode ter quebras de linha).
Devolva APENAS um JSON com: nota (0 a 10, saúde da conta), resumo (2 a 4 frases), resposta, destaques (lista), alertas (lista), campanhas (lista de {id, nome, veredito, motivo, acoes[]}), melhores_anuncios (lista de {nome, motivo}, até 3), piores_anuncios (lista de {nome, motivo}, até 3), proximos_passos (lista, em ordem de prioridade), ideias_criativos (lista de até 5 ideias de anúncios novos baseadas no que funcionou).`;

export async function metaAnalyze(command: string, periodKey: string) {
  const data = await metaDeepData(periodKey);
  if (!data.campanhas.length) throw new Error("Esta conta ainda não tem campanhas para analisar.");
  // Limita o tamanho enviado à IA (contas grandes)
  const slim = {
    ...data,
    conjuntos: [...data.conjuntos].sort((a, b) => b.gasto - a.gasto).slice(0, 40),
    anuncios: [...data.anuncios].sort((a, b) => b.gasto - a.gasto).slice(0, 40).map(({ miniatura, ...a }) => a), // eslint-disable-line @typescript-eslint/no-unused-vars
  };
  const pedido = command.trim() || "Gere uma análise completa de todas as campanhas, com as métricas relevantes e recomendações do que fazer em cada uma.";
  const ai = await generateJSON<AdsAnalysis>({ system: SYSTEM, prompt: `PEDIDO DO USUÁRIO:\n${pedido}\n\nDADOS DA CONTA (período: ${periodKey === "max" ? "máximo, desde o início" : periodKey}):\n${JSON.stringify(slim)}`, temperature: 0.3 });
  const analysis: AdsAnalysis = {
    nota: Math.max(0, Math.min(10, Number(ai.nota) || 0)),
    resumo: String(ai.resumo ?? ""),
    resposta: String(ai.resposta ?? ""),
    destaques: Array.isArray(ai.destaques) ? ai.destaques.map(String) : [],
    alertas: Array.isArray(ai.alertas) ? ai.alertas.map(String) : [],
    campanhas: Array.isArray(ai.campanhas) ? ai.campanhas : [],
    melhores_anuncios: Array.isArray(ai.melhores_anuncios) ? ai.melhores_anuncios : [],
    piores_anuncios: Array.isArray(ai.piores_anuncios) ? ai.piores_anuncios : [],
    proximos_passos: Array.isArray(ai.proximos_passos) ? ai.proximos_passos.map(String) : [],
    ideias_criativos: Array.isArray(ai.ideias_criativos) ? ai.ideias_criativos.map(String) : [],
  };
  const report = { at: new Date().toISOString(), command: pedido, period: periodKey, data, analysis };
  await saveSettings({ META_ADS_LAST_REPORT: JSON.stringify(report) }).catch(() => {});
  return report;
}

export async function metaLastReport() {
  const raw = (await getConfig()).META_ADS_LAST_REPORT;
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
