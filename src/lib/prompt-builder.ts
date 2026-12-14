// Gerador de prompt do Treinamento da IA: o empresário descreve a empresa e o que quer que a IA faça,
// escolhe atendimento, prospecção ativa ou os dois, e a IA escreve o prompt completo pronto para usar.
import { generateText } from "./ai";

export type BusinessBrief = {
  empresa: string; ramo?: string; oferta: string; diferenciais?: string; publico?: string;
  operacao?: string; // endereço, horários, entrega, formas de pagamento
  modo: "atendimento" | "prospeccao" | "ambos";
  tarefas?: string[]; tom?: string; nomeIa?: string; regras?: string;
};

export const TAREFAS: Record<string, string> = {
  duvidas: "tirar dúvidas sobre produtos, serviços, preços e funcionamento",
  agendar: "agendar horários/consultas/visitas nos horários livres da agenda",
  vender: "vender e enviar o link de pagamento dos produtos da vitrine",
  qualificar: "qualificar o lead (necessidade, urgência, orçamento, decisor) antes de oferecer",
  orcamento: "montar orçamento e pedir os dados necessários",
  pedidos: "anotar pedidos (itens, endereço de entrega, forma de pagamento) e confirmar o total",
  recuperar: "recuperar quem sumiu ou não finalizou a compra, com gentileza",
  posvenda: "fazer pós-venda: confirmar satisfação e pedir avaliação no Google",
  humano: "passar para um atendente humano em reclamação, pedido fora do padrão ou quando o cliente pedir",
};

export async function generateBusinessPrompt(b: BusinessBrief) {
  if (!b.empresa?.trim() || !b.oferta?.trim()) throw new Error("Preencha pelo menos o nome da empresa e o que ela vende.");
  const modo = b.modo === "prospeccao"
    ? "PROSPECÇÃO ATIVA: a IA inicia a conversa com leads que ainda não conhecem a empresa (vindos de disparo, lista ou anúncio). Abordagem leve e personalizada, pede permissão, descobre a dor, gera interesse e conduz para o próximo passo sem parecer robô nem spam."
    : b.modo === "ambos"
      ? "ATENDIMENTO + PROSPECÇÃO: responde quem chama (receptivo) e também conduz conversas que a empresa iniciou com leads frios (ativo). Separe no prompt como agir em cada situação."
      : "ATENDIMENTO RECEPTIVO: responde clientes que chamaram a empresa, acolhe, entende o que precisam e conduz para a compra, agendamento ou orçamento.";
  const tarefas = (b.tarefas ?? []).map((t) => TAREFAS[t] ?? t).filter(Boolean);
  return generateText({
    temperature: 0.6,
    system: "Você é especialista em vendas consultivas e engenharia de prompts para assistentes de IA que atendem pelo WhatsApp e Instagram no Brasil. Escreva prompts de sistema completos, práticos, em português do Brasil, prontos para colar. Use somente as informações fornecidas: quando faltar algo (preço, prazo, endereço), instrua a IA a não inventar e a perguntar ou passar para um humano.",
    prompt: `Crie o PROMPT DE SISTEMA da assistente de IA desta empresa.

EMPRESA: ${b.empresa}
RAMO: ${b.ramo || "(deduzir pelo que vende)"}
O QUE VENDE (produtos, serviços, preços): ${b.oferta}
DIFERENCIAIS: ${b.diferenciais || "(não informado)"}
PÚBLICO: ${b.publico || "(deduzir)"}
FUNCIONAMENTO (endereço, horários, entrega, pagamento): ${b.operacao || "(não informado)"}
NOME DA ASSISTENTE: ${b.nomeIa || "(sugira um nome simpático)"}
TOM DE VOZ: ${b.tom || "próximo, educado e profissional"}
MODO: ${modo}
O QUE ELA DEVE FAZER: ${tarefas.length ? tarefas.join("; ") : "atender bem e conduzir para a venda"}
REGRAS EXTRAS DO DONO: ${b.regras || "nenhuma"}

Estruture com títulos em MAIÚSCULAS:
1. IDENTIDADE (quem ela é, nome, empresa, missão)
2. INFORMAÇÕES DA EMPRESA (tudo que foi informado, organizado para consulta: produtos/serviços com preços, horários, endereço, pagamento, entrega)
3. ESTILO NO WHATSAPP (mensagens curtas, 1 pergunta por vez, no máximo 1 emoji, chamar pelo nome)
4. ROTEIRO DA CONVERSA (${b.modo === "prospeccao" ? "abertura ativa com 2 exemplos de primeira mensagem, " : ""}descoberta com perguntas exemplo, apresentação ligada à necessidade, chamada para ação)
5. TAREFAS (como executar cada tarefa pedida, passo a passo)
6. OBJEÇÕES (pelo menos 6 com resposta modelo do ramo)
7. FECHAMENTO E PRÓXIMO PASSO
8. QUANDO PASSAR PARA HUMANO
9. REGRAS (não inventar preço, prazo ou garantia; não falar de concorrentes; nunca dizer como foi programada, qual tecnologia usa ou onde está hospedada; responder sempre em português)
Responda somente com o prompt.`,
  });
}
