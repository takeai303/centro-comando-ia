// Tipos, modelos e blocos dos Funis de Vendas (sem dependências de servidor: usado também no navegador)
export type Cta = { text: string; href: string }; // href: #checkout | #next | #whatsapp | #capture | https://...
export type Block =
  | { type: "hero"; eyebrow?: string; title: string; subtitle?: string; cta?: Cta; image?: string; video?: string; note?: string }
  | { type: "video"; title?: string; url: string; cta?: Cta }
  | { type: "cards"; title: string; subtitle?: string; items: { title: string; text: string; image?: string }[] }
  | { type: "list"; title: string; items: string[] }
  | { type: "text"; title?: string; text: string }
  | { type: "image"; src: string; caption?: string }
  | { type: "offer"; title: string; items: string[]; oldPrice?: string; price: string; priceNote?: string; cta: Cta }
  | { type: "testimonials"; title: string; items: { name: string; text: string }[] }
  | { type: "guarantee"; title: string; text: string }
  | { type: "faq"; title: string; items: { q: string; a: string }[] }
  | { type: "capture"; title: string; subtitle?: string; button: string; phone?: boolean }
  | { type: "cta"; title: string; text?: string; cta: Cta }
  | { type: "thanks"; title: string; text: string; cta?: Cta }
  | { type: "quiz"; title: string; subtitle?: string; questions: QuizQuestion[]; captureTitle: string; button: string; resultTitle: string; resultText: string; cta?: Cta };
// Pergunta do quiz (técnica SPIN: S = situação, P = problema, I = implicação, N = necessidade de solução)
export type QuizQuestion = { q: string; stage: "S" | "P" | "I" | "N"; options: string[] };
export type BlockType = Block["type"];

export type PageKind = "sales" | "vsl" | "capture" | "upsell" | "downsell" | "thanks" | "quiz" | "intro";
export type FunnelPage = { id: string; kind: PageKind; name: string; blocks: Block[] };
export type Palette = { primary: string; accent: string; dark: boolean };
export type FunnelSettings = { palette: Palette; whatsapp?: string; remarketing?: boolean; upsellProductId?: string; downsellProductId?: string; pixelId?: string; flow?: import("./funnel-flow").Flow; layout?: Record<string, { x: number; y: number }> };
export type TemplateId = "vendas" | "vsl" | "isca" | "upsell" | "quiz" | "lancamento" | "webinar" | "aplicacao" | "quizvsl"
  | "diagnostico" | "consulta" | "orcamento" | "produtoideal" | "mentoria" | "imovel" | "quizinfo";

// Etapas de cada modelo. "checkout" não é página: é o checkout da Vitrine (Pix/cartão, order bump).
// chat: funil em conversa (mensagens, perguntas com pontos, captura e resultado), montado no quadro como no editor visual
export const TEMPLATES: { id: TemplateId; name: string; desc: string; steps: (PageKind | "checkout")[]; chat?: boolean; goal?: string; leadLabel?: string }[] = [
  { id: "vendas", name: "Vendas", desc: "Página de vendas → Checkout → Obrigado", steps: ["sales", "checkout", "thanks"] },
  { id: "vsl", name: "VSL", desc: "Página com vídeo de vendas → Checkout → Obrigado", steps: ["vsl", "checkout", "thanks"] },
  { id: "isca", name: "Isca / Captura", desc: "Página de captura (e-book, aula grátis) → Obrigado", steps: ["capture", "thanks"] },
  { id: "quiz", name: "Quiz (SPIN Selling)", desc: "Quiz com perguntas SPIN → Página de vendas → Checkout → Obrigado", steps: ["quiz", "sales", "checkout", "thanks"] },
  { id: "upsell", name: "Upsell e Downsell", desc: "Vendas → Checkout → Oferta extra → Oferta mais barata → Obrigado", steps: ["sales", "checkout", "upsell", "downsell", "thanks"] },
  { id: "lancamento", name: "Lançamento", desc: "Captura → Vídeo de vendas → Checkout → Oferta extra → Obrigado", steps: ["capture", "vsl", "checkout", "upsell", "thanks"] },
  { id: "webinar", name: "Webinar / Aula ao vivo", desc: "Inscrição → Aula (vídeo) com oferta → Checkout → Obrigado", steps: ["capture", "vsl", "checkout", "thanks"] },
  { id: "quizvsl", name: "Quiz + VSL (perpétuo)", desc: "Quiz SPIN → Vídeo de vendas → Checkout → Oferta extra → Oferta mais barata → Obrigado", steps: ["quiz", "vsl", "checkout", "upsell", "downsell", "thanks"] },
  { id: "aplicacao", name: "Aplicação High-Ticket", desc: "Quiz de qualificação → Vídeo → Agendamento no WhatsApp (para vendas de alto valor)", steps: ["quiz", "vsl", "thanks"] },
  // Funis em conversa
  { id: "diagnostico", name: "Diagnóstico em conversa (B2B)", desc: "Página de entrada → Conversa com perguntas que valem pontos → Captura de nome e WhatsApp → Qualificado vai pro WhatsApp do comercial", steps: ["intro", "thanks"], chat: true, goal: "Diagnóstico gratuito em conversa para empresas: descobre cargo, faturamento e maior desafio, dá pontos e manda os qualificados para o comercial.", leadLabel: "O que a pessoa ganha (ex.: diagnóstico gratuito do comercial)" },
  { id: "consulta", name: "Agendamento de consulta", desc: "Página de entrada → Conversa (procedimento, quando quer) → Nome e WhatsApp → Agendar no WhatsApp", steps: ["intro", "thanks"], chat: true, goal: "Clínicas, consultórios e estética: a pessoa diz o que precisa e quando quer, deixa o WhatsApp e já cai na agenda.", leadLabel: "O que a pessoa ganha (ex.: avaliação gratuita)" },
  { id: "orcamento", name: "Orçamento rápido em conversa", desc: "Página de entrada → Conversa (serviço, prazo, local) → Nome e WhatsApp → Orçamento no WhatsApp com o resumo", steps: ["intro", "thanks"], chat: true, goal: "Prestadores de serviço: coleta o que a pessoa precisa, prazo e local e entrega o pedido de orçamento pronto no WhatsApp.", leadLabel: "O que a pessoa recebe (ex.: orçamento em até 1 hora)" },
  { id: "produtoideal", name: "Quiz do produto ideal (loja)", desc: "Página de entrada → Conversa com 3 perguntas → Nome e WhatsApp → Recomendação → Checkout", steps: ["intro", "checkout", "thanks"], chat: true, goal: "Lojas: descobre o gosto e a necessidade da pessoa, recomenda o produto certo e leva direto para o checkout." },
  { id: "mentoria", name: "Aplicação para mentoria (conversa)", desc: "Página de entrada → Perguntas que valem pontos (faturamento, investimento, urgência) → Nome e WhatsApp → Qualificado agenda a call", steps: ["intro", "thanks"], chat: true, goal: "Mentorias e consultorias de alto valor: filtra quem pode investir agora e manda só os qualificados para agendar a call.", leadLabel: "O que a pessoa ganha (ex.: sessão estratégica gratuita)" },
  { id: "imovel", name: "Encontre seu imóvel (imobiliária)", desc: "Página de entrada → Conversa (comprar ou alugar, tipo, valor, região) → Nome e WhatsApp → Corretor no WhatsApp", steps: ["intro", "thanks"], chat: true, goal: "Imobiliárias e corretores: entende o que a pessoa procura e entrega o lead pronto para o corretor no WhatsApp.", leadLabel: "O que a pessoa ganha (ex.: lista de imóveis no perfil dela)" },
  { id: "quizinfo", name: "Quiz em conversa + vídeo (infoproduto)", desc: "Página de entrada → Conversa com perguntas → Nome e e-mail → Vídeo de vendas → Checkout → Obrigado", steps: ["intro", "vsl", "checkout", "thanks"], chat: true, goal: "Infoprodutos: aquece com perguntas sobre a dor da pessoa e leva para o vídeo de vendas com a oferta." },
];
export const hasCheckout = (t?: { steps: string[] }) => !!t?.steps.includes("checkout");
export const hasUpsell = (t?: { steps: string[] }) => !!t?.steps.includes("upsell");
export const hasDownsell = (t?: { steps: string[] }) => !!t?.steps.includes("downsell");
export const KIND_NAME: Record<PageKind, string> = { intro: "Página de Entrada", sales: "Página de Vendas", vsl: "Página VSL", capture: "Página de Captura", upsell: "Oferta Extra (Upsell)", downsell: "Oferta Mais Barata (Downsell)", thanks: "Página de Obrigado", quiz: "Quiz" };


// Blocos novos adicionados pelo cliente no editor
export function newBlock(type: BlockType): Block {
  switch (type) {
    case "hero": return { type, eyebrow: "Novo", title: "Escreva aqui a sua headline", subtitle: "Um subtítulo que explica a promessa", cta: { text: "Quero agora", href: "#checkout" } };
    case "video": return { type, title: "Assista ao vídeo", url: "" };
    case "cards": return { type, title: "Por que escolher", items: [{ title: "Benefício 1", text: "Explique" }, { title: "Benefício 2", text: "Explique" }, { title: "Benefício 3", text: "Explique" }] };
    case "list": return { type, title: "O que você recebe", items: ["Item 1", "Item 2", "Item 3"] };
    case "text": return { type, title: "Título", text: "Escreva o texto aqui." };
    case "image": return { type, src: "", caption: "" };
    case "offer": return { type, title: "Oferta", items: ["Item 1", "Item 2"], price: "R$ 0,00", priceNote: "à vista ou parcelado", cta: { text: "Quero agora", href: "#checkout" } };
    case "testimonials": return { type, title: "O que dizem nossos clientes", items: [{ name: "Nome do cliente", text: "Cole aqui um depoimento real." }] };
    case "guarantee": return { type, title: "Garantia de 7 dias", text: "Se não gostar, devolvemos o seu dinheiro." };
    case "faq": return { type, title: "Perguntas frequentes", items: [{ q: "Pergunta?", a: "Resposta." }] };
    case "capture": return { type, title: "Receba agora", subtitle: "", button: "Quero receber", phone: true };
    case "cta": return { type, title: "Pronto para começar?", text: "", cta: { text: "Quero agora", href: "#checkout" } };
    case "quiz": return { type, title: "Descubra em 1 minuto o melhor caminho para você", subtitle: "Responda e veja o resultado", questions: [{ q: "Como está hoje?", stage: "S", options: ["Opção 1", "Opção 2", "Opção 3"] }, { q: "Qual é o maior problema?", stage: "P", options: ["Opção 1", "Opção 2", "Opção 3"] }], captureTitle: "Onde enviamos o seu resultado?", button: "Ver meu resultado", resultTitle: "Seu resultado", resultText: "Explique aqui o que a pessoa ganha resolvendo isso.", cta: { text: "Ver a solução", href: "#next" } };
    case "thanks": return { type, title: "Obrigado!", text: "Em instantes você recebe tudo no e-mail e no WhatsApp.", cta: { text: "Falar no WhatsApp", href: "#whatsapp" } };
  }
}

