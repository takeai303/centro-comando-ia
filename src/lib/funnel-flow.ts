// Funil em conversa (quadro do funil): etapas ligadas por linhas, como num editor visual.
// Serve para os funis em conversa (mensagem, pergunta com pontos, captura, pontuação, final) e também para
// mostrar os funis de páginas no mesmo quadro. Sem dependências de servidor: usado também no navegador.
import { KIND_NAME, TEMPLATES, type PageKind, type TemplateId } from "./funnel-blocks";

export type FlowNodeType = "source" | "page" | "checkout" | "message" | "question" | "capture" | "score" | "end" | "auto";
export type FlowOption = { label: string; score?: number; next?: string };
export type FlowNode = {
  id: string; type: FlowNodeType; x: number; y: number;
  text?: string;                 // mensagem, pergunta, pedido da captura, texto do final
  typing?: string[];             // frases que giram no "digitando…" antes da mensagem
  waitMs?: number;               // espera antes de aparecer
  pixel?: string;                // evento do pixel (Lead, Contact, Schedule, CompleteRegistration, ViewContent)
  next?: string;                 // próximo passo (sequência)
  // pergunta
  options?: FlowOption[]; display?: "buttons" | "list"; scoring?: boolean; branch?: boolean; field?: string; placeholder?: string;
  // captura
  input?: "name" | "whatsapp" | "email" | "text";
  // página
  pageId?: string;
  // pontuação
  threshold?: number; elseNext?: string;
  // final
  action?: "whatsapp" | "page" | "checkout" | "url"; button?: string; url?: string; waText?: string;
  // origem do tráfego
  channels?: string[];
  // automação (só informativo no quadro)
  parent?: string; title?: string;
  // funil do site (páginas reais): rótulos das linhas "comprou" / "não quis"
  nextLabel?: string; elseLabel?: string;
};
// "site": funil montado com as páginas reais do site (upsell, downsell, obrigado) e checkout externo
export type Flow = { nodes: FlowNode[]; mode?: "chat" | "pages" | "site" };

export const NODE_META: Record<FlowNodeType, { label: string; hint: string }> = {
  source: { label: "Fontes de tráfego", hint: "De onde as pessoas chegam" },
  page: { label: "Página", hint: "Página do funil" },
  checkout: { label: "Checkout", hint: "Pix e cartão" },
  message: { label: "Mensagem", hint: "Texto com “digitando…” antes" },
  question: { label: "Pergunta", hint: "Opções que podem valer pontos" },
  capture: { label: "Captura", hint: "Nome, WhatsApp, e-mail ou texto" },
  score: { label: "Pontuação", hint: "Divide pelo total de pontos" },
  end: { label: "Final", hint: "WhatsApp, página, checkout ou link" },
  auto: { label: "Automático", hint: "Roda sozinho" },
};
export const PIXEL_EVENTS = ["", "Lead", "Contact", "Schedule", "CompleteRegistration", "ViewContent", "InitiateCheckout", "SubmitApplication"];
export const CHAT_TYPES: FlowNodeType[] = ["message", "question", "capture", "score", "end"];
export const isChatNode = (n?: FlowNode) => !!n && CHAT_TYPES.includes(n.type);

export const nid = () => Math.random().toString(36).slice(2, 9);
const fill = (t: string, vars: Record<string, string>) => t.replace(/\{\{\s*([\wÀ-ú]+)\s*\}\}/g, (m, k: string) => vars[k.toLowerCase()] ?? m);
export const fillVars = fill;

// Linhas do quadro (de quem para quem, com o rótulo)
export type FlowEdge = { from: string; to: string; label?: string; dashed?: boolean };
export function flowEdges(f: Flow): FlowEdge[] {
  const ids = new Set(f.nodes.map((n) => n.id));
  const out: FlowEdge[] = [];
  for (const n of f.nodes) {
    if (n.type === "auto" && n.parent && ids.has(n.parent)) { out.push({ from: n.parent, to: n.id, dashed: true }); continue; }
    if (n.type === "question" && n.branch) {
      for (const o of n.options ?? []) if (o.next && ids.has(o.next)) out.push({ from: n.id, to: o.next, label: o.label });
    }
    if (n.type === "score") {
      if (n.next && ids.has(n.next)) out.push({ from: n.id, to: n.next, label: `${n.threshold ?? 0}+ pontos` });
      if (n.elseNext && ids.has(n.elseNext)) out.push({ from: n.id, to: n.elseNext, label: `menos de ${n.threshold ?? 0}` });
      continue;
    }
    if (n.type !== "question" && n.elseNext && ids.has(n.elseNext)) out.push({ from: n.id, to: n.elseNext, label: n.elseLabel, dashed: true });
    if (n.next && ids.has(n.next) && !(n.type === "question" && n.branch)) out.push({ from: n.id, to: n.next, label: n.nextLabel });
  }
  return out;
}

// ---------- Modelos de funil em conversa ----------
type Spec = Omit<FlowNode, "x" | "y"> & { at?: [number, number] };
const COL = 380, ROW = 150;
// Monta posições: entrada à esquerda, conversa numa coluna, finais ao lado
function layout(spec: Spec[]): Flow {
  let y = 0;
  const nodes: FlowNode[] = spec.map((s) => {
    const { at, ...n } = s;
    if (at) return { ...n, x: at[0], y: at[1] } as FlowNode;
    const node = { ...n, x: COL, y } as FlowNode;
    y += n.type === "question" ? ROW + 20 : ROW;
    return node;
  });
  return { nodes, mode: "chat" };
}
const opts = (list: [string, number?][]): FlowOption[] => list.map(([label, score]) => ({ label, score: score ?? 0 }));
const SRC: Spec = { id: "src", type: "source", channels: ["Instagram", "Facebook", "WhatsApp"], next: "intro", at: [-330, 60] };
const INTRO: Spec = { id: "intro", type: "page", pageId: "intro", next: "m1", at: [0, 0] };

export function chatFlow(t: TemplateId): Flow {
  const typing = ["Analisando o seu perfil…", "Comparando com casos parecidos…", "Montando a sua resposta…"];
  if (t === "diagnostico" || t === "mentoria") {
    const b2b = t === "diagnostico";
    const f = layout([
      SRC, INTRO,
      { id: "m1", type: "message", text: b2b ? "Olá! Em 2 minutinhos eu entendo o momento da sua empresa e te mostro onde está o dinheiro que fica na mesa. 😉" : "Olá! Que bom ter você aqui. Vou te fazer algumas perguntas rápidas para ver se a mentoria é para você agora.", next: "q1" },
      b2b
        ? { id: "q1", type: "question", text: "Vamos direto ao ponto. Qual é o seu cargo na empresa?", options: opts([["Sócio ou Fundador", 3], ["Presidente ou CEO", 3], ["Diretor", 2], ["Gerente", 1], ["Analista", 0], ["Outro", 0]]), display: "list", scoring: true, field: "Cargo", next: "c1" }
        : { id: "q1", type: "question", text: "Quanto você fatura por mês hoje?", options: opts([["Até R$ 10 mil", 0], ["R$ 10 a 30 mil", 1], ["R$ 30 a 100 mil", 2], ["Acima de R$ 100 mil", 3]]), display: "buttons", scoring: true, field: "Faturamento", next: "c1" },
      { id: "c1", type: "capture", input: "name", text: "Perfeito. E qual é o seu nome?", placeholder: "Seu nome", field: "Nome", next: "m2" },
      { id: "m2", type: "message", text: "Boa, {{nome}}! Agora me conta um pouco mais.", waitMs: 900, next: "q2" },
      b2b
        ? { id: "q2", type: "question", text: "Quanto a empresa fatura por mês hoje?", options: opts([["Até R$ 30 mil", 0], ["R$ 30 a 100 mil", 1], ["R$ 100 a 500 mil", 2], ["Acima de R$ 500 mil", 3]]), display: "buttons", scoring: true, field: "Faturamento", next: "q3" }
        : { id: "q2", type: "question", text: "Se fizer sentido, você tem como investir na sua evolução agora?", options: opts([["Sim, tenho o valor separado", 3], ["Consigo parcelar", 2], ["Ainda não", 0]]), display: "buttons", scoring: true, field: "Investimento", next: "q3" },
      b2b
        ? { id: "q3", type: "question", text: "Qual é o maior desafio do comercial hoje?", options: opts([["Gerar mais leads", 1], ["Converter os leads que chegam", 2], ["Equipe demora a responder", 2], ["Não sei medir os resultados", 1]]), display: "buttons", scoring: true, field: "Desafio", next: "c2" }
        : { id: "q3", type: "question", text: "Para quando você quer resolver isso?", options: opts([["Para agora", 3], ["Nos próximos 3 meses", 1], ["Sem pressa", 0]]), display: "buttons", scoring: true, field: "Urgência", next: "c2" },
      { id: "c2", type: "capture", input: "whatsapp", text: "Me passa seu WhatsApp para eu te enviar o resultado.", placeholder: "Seu WhatsApp", field: "Telefone", pixel: "Lead", next: "m3" },
      { id: "m3", type: "message", text: "Pronto, {{nome}}! Já tenho o seu resultado.", typing, waitMs: 3500, next: "s1" },
      { id: "s1", type: "score", threshold: 5, next: "e1", elseNext: "e2" },
      { id: "e1", type: "end", action: "whatsapp", text: b2b ? "Excelente, {{nome}}! O seu perfil se encaixa no que fazemos. Toque abaixo e fale agora com um especialista." : "Parabéns, {{nome}}! Você tem o perfil da mentoria. Toque abaixo para agendar a sua sessão.", button: b2b ? "Falar com especialista" : "Agendar minha sessão", waText: "Olá! Fiz o diagnóstico e quero conversar. Meu nome é {{nome}}.", pixel: "Contact" },
      { id: "e2", type: "end", action: "page", pageId: "thanks", text: "Obrigado, {{nome}}! Vou te mandar conteúdos para o próximo passo.", button: "Continuar" },
    ]);
    const e1 = f.nodes.find((n) => n.id === "e1")!; const e2 = f.nodes.find((n) => n.id === "e2")!;
    e2.x = e1.x + 360; e2.y = e1.y;
    f.nodes.push({ id: "thanks", type: "page", pageId: "thanks", x: e2.x + 360, y: e2.y - 40 });
    f.nodes.push({ id: "auto1", type: "auto", parent: "c2", title: "Lead no CRM", text: "Com nome, WhatsApp e as respostas", x: COL + 360, y: f.nodes.find((n) => n.id === "c2")!.y });
    return f;
  }
  if (t === "consulta" || t === "orcamento" || t === "imovel") {
    const q: Spec[] = t === "consulta" ? [
      { id: "q1", type: "question", text: "O que você gostaria de fazer?", options: opts([["Avaliação"], ["Tratamento"], ["Retorno"], ["Outro"]]), display: "buttons", field: "Procedimento", next: "q2" },
      { id: "q2", type: "question", text: "Para quando você quer agendar?", options: opts([["Esta semana"], ["Próxima semana"], ["Este mês"]]), display: "buttons", field: "Quando", next: "c1" },
    ] : t === "orcamento" ? [
      { id: "q1", type: "question", text: "Qual serviço você precisa?", options: opts([["Instalação"], ["Manutenção"], ["Reforma"], ["Outro"]]), display: "buttons", field: "Serviço", next: "q2" },
      { id: "q2", type: "question", text: "Para quando?", options: opts([["Urgente"], ["Esta semana"], ["Este mês"]]), display: "buttons", field: "Prazo", next: "q3" },
      { id: "q3", type: "capture", input: "text", text: "Em qual bairro ou cidade?", placeholder: "Bairro e cidade", field: "Local", next: "c1" },
    ] : [
      { id: "q1", type: "question", text: "Você quer comprar ou alugar?", options: opts([["Comprar"], ["Alugar"]]), display: "buttons", field: "Negócio", next: "q2" },
      { id: "q2", type: "question", text: "Que tipo de imóvel?", options: opts([["Apartamento"], ["Casa"], ["Terreno"], ["Comercial"]]), display: "buttons", field: "Tipo", next: "q3" },
      { id: "q3", type: "question", text: "Até quanto quer investir?", options: opts([["Até R$ 300 mil"], ["R$ 300 a 600 mil"], ["R$ 600 mil a 1 milhão"], ["Acima de 1 milhão"]]), display: "list", field: "Valor", next: "q4" },
      { id: "q4", type: "capture", input: "text", text: "Em qual região você procura?", placeholder: "Bairro ou região", field: "Região", next: "c1" },
    ];
    const f = layout([
      SRC, INTRO,
      { id: "m1", type: "message", text: t === "consulta" ? "Olá! 😊 Vou te ajudar a agendar. São só 3 perguntinhas." : t === "orcamento" ? "Olá! Me conta o que você precisa e eu já preparo o seu orçamento." : "Olá! Vou entender o que você procura para te mandar os imóveis certos.", next: "q1" },
      ...q,
      { id: "c1", type: "capture", input: "name", text: "Qual é o seu nome?", placeholder: "Seu nome", field: "Nome", next: "c2" },
      { id: "c2", type: "capture", input: "whatsapp", text: "E o seu WhatsApp, {{nome}}?", placeholder: "Seu WhatsApp", field: "Telefone", pixel: "Lead", next: "e1" },
      { id: "e1", type: "end", action: "whatsapp", text: t === "consulta" ? "Prontinho, {{nome}}! Toque abaixo e confirme o seu horário no WhatsApp." : t === "orcamento" ? "Perfeito, {{nome}}! Toque abaixo e receba o seu orçamento no WhatsApp." : "Ótimo, {{nome}}! Toque abaixo e fale com um corretor agora.", button: t === "consulta" ? "Agendar no WhatsApp" : t === "orcamento" ? "Receber orçamento" : "Falar com corretor", waText: "Olá! Meu nome é {{nome}}. Respondi pelo site: {{respostas}}", pixel: t === "consulta" ? "Schedule" : "Contact" },
    ]);
    f.nodes.push({ id: "auto1", type: "auto", parent: "c2", title: "Lead no CRM", text: "Com nome, WhatsApp e as respostas", x: COL + 360, y: f.nodes.find((n) => n.id === "c2")!.y });
    return f;
  }
  // produto ideal (loja) e quiz + vídeo (infoproduto)
  const loja = t === "produtoideal";
  const f = layout([
    SRC, INTRO,
    { id: "m1", type: "message", text: loja ? "Oi! Vou te ajudar a escolher o produto ideal em 1 minuto. 😉" : "Oi! Responda rapidinho para eu te mostrar o melhor caminho para você.", next: "q1" },
    loja
      ? { id: "q1", type: "question", text: "Para quem é?", options: opts([["Para mim"], ["Para presente"]]), display: "buttons", field: "Para quem", next: "q2" }
      : { id: "q1", type: "question", text: "Qual é a sua situação hoje?", options: opts([["Estou começando"], ["Já tentei e não deu certo"], ["Já tenho resultado e quero mais"]]), display: "buttons", field: "Situação", next: "q2" },
    loja
      ? { id: "q2", type: "question", text: "O que é mais importante para você?", options: opts([["Qualidade"], ["Preço"], ["Entrega rápida"]]), display: "buttons", field: "Prioridade", next: "q3" }
      : { id: "q2", type: "question", text: "O que mais te atrapalha?", options: opts([["Falta de tempo"], ["Não sei por onde começar"], ["Falta de dinheiro"]]), display: "buttons", field: "Dor", next: "q3" },
    loja
      ? { id: "q3", type: "question", text: "Quanto pretende investir?", options: opts([["Até R$ 100"], ["R$ 100 a 300"], ["Acima de R$ 300"]]), display: "buttons", field: "Investimento", next: "c1" }
      : { id: "q3", type: "question", text: "Quanto tempo por dia você tem para isso?", options: opts([["Até 30 minutos"], ["1 hora"], ["Mais de 1 hora"]]), display: "buttons", field: "Tempo", next: "c1" },
    { id: "c1", type: "capture", input: "name", text: "Qual é o seu nome?", placeholder: "Seu nome", field: "Nome", next: "c2" },
    loja
      ? { id: "c2", type: "capture", input: "whatsapp", text: "Seu WhatsApp, {{nome}}? Te mando o cupom por lá.", placeholder: "Seu WhatsApp", field: "Telefone", pixel: "Lead", next: "m2" }
      : { id: "c2", type: "capture", input: "email", text: "Qual é o seu melhor e-mail, {{nome}}?", placeholder: "Seu e-mail", field: "E-mail", pixel: "Lead", next: "m2" },
    { id: "m2", type: "message", text: loja ? "Encontrei o ideal para você, {{nome}}! 🎁" : "{{nome}}, preparei um vídeo curto que mostra exatamente o caminho para o seu caso.", typing, waitMs: 2500, next: loja ? "e1" : "e1" },
    loja
      ? { id: "e1", type: "end", action: "checkout", text: "Toque abaixo para ver e garantir o seu.", button: "Ver o meu produto", pixel: "ViewContent" }
      : { id: "e1", type: "end", action: "page", pageId: "vsl", text: "Assista até o final. 👇", button: "Assistir agora", pixel: "ViewContent" },
  ]);
  const e1 = f.nodes.find((n) => n.id === "e1")!;
  if (loja) {
    f.nodes.push({ id: "checkout", type: "checkout", x: e1.x + 360, y: e1.y - 20, next: "thanks" });
    f.nodes.push({ id: "thanks", type: "page", pageId: "thanks", x: e1.x + 720, y: e1.y - 40 });
    e1.next = "checkout";
  } else {
    f.nodes.push({ id: "vsl", type: "page", pageId: "vsl", x: e1.x + 360, y: e1.y - 40, next: "checkout" });
    f.nodes.push({ id: "checkout", type: "checkout", x: e1.x + 720, y: e1.y - 20, next: "thanks" });
    f.nodes.push({ id: "thanks", type: "page", pageId: "thanks", x: e1.x + 1080, y: e1.y - 40 });
    e1.next = "vsl";
  }
  f.nodes.push({ id: "auto1", type: "auto", parent: "checkout", title: "Não comprou", text: "Recuperação no WhatsApp e e-mail em 15 min, 24 h e 72 h", x: f.nodes.find((n) => n.id === "checkout")!.x, y: e1.y + 220 });
  return f;
}

// Funis de páginas (modelos antigos): monta o mesmo quadro a partir das etapas
export function pagesFlow(steps: string[], layoutSaved?: Record<string, { x: number; y: number }>): Flow {
  const nodes: FlowNode[] = [{ id: "src", type: "source", channels: ["Instagram", "Facebook", "Google", "WhatsApp"], x: -330, y: 60, next: steps[0] }];
  steps.forEach((st, i) => {
    const id = st;
    const next = steps[i + 1];
    nodes.push(st === "checkout" ? { id, type: "checkout", x: i * 340, y: 20, next } : { id, type: "page", pageId: st, x: i * 340, y: 0, next });
    if (st === "checkout") nodes.push({ id: "auto-rmk", type: "auto", parent: id, title: "Não comprou", text: "Recuperação no WhatsApp e e-mail em 15 min, 24 h e 72 h", x: i * 340, y: 330 });
    if (st === "capture" || st === "quiz") nodes.push({ id: `auto-${st}`, type: "auto", parent: id, title: "Lead no CRM", text: "Nome, WhatsApp e e-mail salvos com a etiqueta do funil", x: i * 340, y: 330 });
    if (st === "thanks" && steps.includes("checkout")) nodes.push({ id: "auto-buy", type: "auto", parent: id, title: "Comprou", text: "Parabéns e acesso no WhatsApp e no e-mail", x: i * 340, y: 330 });
  });
  if (layoutSaved) for (const n of nodes) { const p = layoutSaved[n.id]; if (p) { n.x = p.x; n.y = p.y; } }
  return { nodes, mode: "pages" };
}

export function templateFlow(id: TemplateId): Flow {
  const t = TEMPLATES.find((x) => x.id === id) ?? TEMPLATES[0];
  return t.chat ? chatFlow(t.id) : pagesFlow(t.steps);
}

// Limpa o que vem do navegador antes de salvar
export function cleanFlow(f: unknown): Flow | undefined {
  if (!f || typeof f !== "object" || !Array.isArray((f as Flow).nodes)) return undefined;
  const str = (v: unknown, n = 600) => (typeof v === "string" ? v.slice(0, n) : undefined);
  const num = (v: unknown) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);
  const nodes = (f as Flow).nodes.slice(0, 80).map((n): FlowNode => ({
    id: String(n.id ?? nid()).slice(0, 20), type: (Object.keys(NODE_META).includes(n.type) ? n.type : "message") as FlowNodeType,
    x: num(n.x), y: num(n.y), text: str(n.text, 1200), typing: Array.isArray(n.typing) ? n.typing.slice(0, 5).map((t) => String(t).slice(0, 120)) : undefined,
    waitMs: n.waitMs ? Math.min(15000, Math.max(0, num(n.waitMs))) : undefined, pixel: str(n.pixel, 40), next: str(n.next, 20),
    options: Array.isArray(n.options) ? n.options.slice(0, 12).map((o) => ({ label: String(o.label ?? "").slice(0, 120), score: num(o.score), next: str(o.next, 20) })) : undefined,
    display: n.display === "list" ? "list" : n.display === "buttons" ? "buttons" : undefined, scoring: n.scoring ? true : undefined, branch: n.branch ? true : undefined,
    field: str(n.field, 40), placeholder: str(n.placeholder, 80), input: (["name", "whatsapp", "email", "text"] as const).find((x) => x === n.input),
    pageId: str(n.pageId, 20), threshold: n.threshold !== undefined ? num(n.threshold) : undefined, elseNext: str(n.elseNext, 20),
    action: (["whatsapp", "page", "checkout", "url"] as const).find((x) => x === n.action), button: str(n.button, 60), url: str(n.url, 400), waText: str(n.waText, 600),
    channels: Array.isArray(n.channels) ? n.channels.slice(0, 8).map((c) => String(c).slice(0, 30)) : undefined, parent: str(n.parent, 20), title: str(n.title, 60),
    nextLabel: str(n.nextLabel, 30), elseLabel: str(n.elseLabel, 30),
  }));
  const mode = (f as Flow).mode;
  return { nodes, mode: mode === "pages" || mode === "site" ? mode : "chat" };
}

export const pageName = (kind?: string) => (kind && kind in KIND_NAME ? KIND_NAME[kind as PageKind] : "Página");
