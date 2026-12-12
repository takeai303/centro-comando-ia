// Tipos, modelos e blocos dos Funis de Vendas (sem dependências de servidor: usado também no navegador)
export type Cta = { text: string; href: string }; // href: #checkout | #next | #whatsapp | #capture | https://...
export type Block =
  | { type: "hero"; eyebrow?: string; title: string; subtitle?: string; cta?: Cta; image?: string; video?: string; note?: string }
  | { type: "video"; title?: string; url: string; cta?: Cta }
  | { type: "cards"; title: string; subtitle?: string; items: { title: string; text: string }[] }
  | { type: "list"; title: string; items: string[] }
  | { type: "text"; title?: string; text: string }
  | { type: "image"; src: string; caption?: string }
  | { type: "offer"; title: string; items: string[]; oldPrice?: string; price: string; priceNote?: string; cta: Cta }
  | { type: "testimonials"; title: string; items: { name: string; text: string }[] }
  | { type: "guarantee"; title: string; text: string }
  | { type: "faq"; title: string; items: { q: string; a: string }[] }
  | { type: "capture"; title: string; subtitle?: string; button: string; phone?: boolean }
  | { type: "cta"; title: string; text?: string; cta: Cta }
  | { type: "thanks"; title: string; text: string; cta?: Cta };
export type BlockType = Block["type"];

export type PageKind = "sales" | "vsl" | "capture" | "upsell" | "downsell" | "thanks";
export type FunnelPage = { id: string; kind: PageKind; name: string; blocks: Block[] };
export type Palette = { primary: string; accent: string; dark: boolean };
export type FunnelSettings = { palette: Palette; whatsapp?: string; remarketing?: boolean; upsellProductId?: string; downsellProductId?: string };
export type TemplateId = "vendas" | "vsl" | "isca" | "upsell";

// Etapas de cada modelo. "checkout" não é página: é o checkout da Vitrine (Pix/cartão, order bump).
export const TEMPLATES: { id: TemplateId; name: string; desc: string; steps: (PageKind | "checkout")[] }[] = [
  { id: "vendas", name: "Vendas", desc: "Página de vendas → Checkout → Obrigado", steps: ["sales", "checkout", "thanks"] },
  { id: "vsl", name: "VSL", desc: "Página com vídeo de vendas → Checkout → Obrigado", steps: ["vsl", "checkout", "thanks"] },
  { id: "isca", name: "Isca / Captura", desc: "Página de captura (e-book, aula grátis) → Obrigado", steps: ["capture", "thanks"] },
  { id: "upsell", name: "Upsell e Downsell", desc: "Vendas → Checkout → Oferta extra → Oferta mais barata → Obrigado", steps: ["sales", "checkout", "upsell", "downsell", "thanks"] },
];
export const KIND_NAME: Record<PageKind, string> = { sales: "Página de Vendas", vsl: "Página VSL", capture: "Página de Captura", upsell: "Oferta Extra (Upsell)", downsell: "Oferta Mais Barata (Downsell)", thanks: "Página de Obrigado" };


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
    case "thanks": return { type, title: "Obrigado!", text: "Em instantes você recebe tudo no e-mail e no WhatsApp.", cta: { text: "Falar no WhatsApp", href: "#whatsapp" } };
  }
}

