// Páginas de exemplo de cada modelo de funil (para ver como fica antes de criar): copy de alta conversão,
// fotos do segmento, oferta, garantia e perguntas frequentes. O funil de verdade é escrito pela IA para o negócio.
import { nichePhotos } from "./site-niches";
import { TEMPLATES, type Block, type FunnelPage, type Palette, type PageKind, type TemplateId } from "./funnel-blocks";
import { KIND_NAME } from "./funnel-blocks";

type Persona = { niche: string; product: string; promise: string; who: string; pains: [string, string][]; gets: string[]; price: number; old: number; up?: [string, number]; down?: [string, number]; lead?: string; pal: Palette; introTitle?: string; introCta?: string };
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const P: Record<TemplateId, Persona> = {
  vendas: { niche: "confeitaria", product: "Curso Bolo no Pote Lucrativo", promise: "Venda de 30 a 50 bolos no pote por semana, direto da sua cozinha", who: "quem quer ter uma renda extra fazendo doces", pains: [["Vende pouco", "Faz bolos lindos, mas as encomendas não engrenam."], ["Não sabe cobrar", "Fica na dúvida do preço e acaba trabalhando de graça."], ["Sem tempo", "Passa horas na cozinha e o lucro não aparece."]], gets: ["12 receitas testadas que mais vendem", "Planilha de preço pronta: lucro em cada pote", "Como vender no WhatsApp e no Instagram", "Embalagens baratas que valorizam o produto", "Grupo de alunas para tirar dúvidas"], price: 197, old: 397, pal: { primary: "#ec4899", accent: "#f9a8d4", dark: true } },
  vsl: { niche: "estetica", product: "Método Pele de Vidro", promise: "A rotina de 10 minutos que deixa a pele uniforme e iluminada em 30 dias", who: "mulheres que querem cuidar da pele sem gastar fortunas", pains: [["Manchas que não saem", "Já testou vários produtos e nada resolve."], ["Rotina confusa", "Não sabe o que usar, nem em que ordem."], ["Gasto alto", "Compra cosmético caro que fica parado."]], gets: ["Rotina guiada manhã e noite", "Lista de produtos baratos que funcionam", "Aulas curtas em vídeo", "Acompanhamento por 30 dias"], price: 297, old: 597, pal: { primary: "#f59e0b", accent: "#fde68a", dark: true } },
  isca: { niche: "nutricao", product: "Guia grátis: Cardápio de 7 dias", promise: "Coma bem a semana inteira sem passar fome e sem gastar muito", who: "quem quer emagrecer com saúde", pains: [], gets: ["Cardápio completo de 7 dias", "Lista de compras pronta", "15 receitas rápidas", "Dicas para não sair da dieta no fim de semana"], price: 0, old: 0, lead: "o Cardápio de 7 dias", pal: { primary: "#22c55e", accent: "#bbf7d0", dark: false } },
  quiz: { niche: "academia", product: "Desafio Corpo em Forma 30 Dias", promise: "Descubra o treino certo para o seu corpo e veja resultado em 30 dias", who: "quem quer treinar em casa ou na academia", pains: [["Treina e não vê resultado", "Faz exercício, mas o corpo não muda."], ["Falta de constância", "Começa animado e para na segunda semana."], ["Não sabe o que fazer", "Copia treino da internet sem saber se serve."]], gets: ["Treino montado para o seu objetivo", "Plano alimentar simples", "Vídeos de cada exercício", "Acompanhamento semanal"], price: 147, old: 297, pal: { primary: "#ef4444", accent: "#fca5a5", dark: true } },
  upsell: { niche: "fotografia", product: "Curso Fotografia com Celular", promise: "Fotos profissionais com o celular que você já tem", who: "quem vende pelo Instagram e precisa de fotos bonitas", pains: [["Fotos sem vida", "O produto é bom, mas a foto não vende."], ["Paga caro em fotógrafo", "Cada ensaio custa uma fortuna."], ["Feed bagunçado", "O perfil não passa confiança."]], gets: ["Luz, ângulo e fundo com o que tem em casa", "Edição em 2 minutos no celular", "50 ideias de foto para vender", "Certificado"], price: 97, old: 197, up: ["Pacote de Filtros Profissionais + Aula de Vídeo", 67], down: ["Pacote de Filtros Profissionais", 27], pal: { primary: "#8b5cf6", accent: "#c4b5fd", dark: true } },
  lancamento: { niche: "advocacia", product: "Imersão Advogado Digital", promise: "Conquiste clientes pela internet todos os meses, dentro das regras da OAB", who: "advogados que querem sair da dependência de indicação", pains: [["Depende de indicação", "Tem mês bom e mês sem cliente nenhum."], ["Medo da OAB", "Não sabe o que pode ou não publicar."], ["Sem tempo para redes", "O escritório toma o dia inteiro."]], gets: ["4 aulas ao vivo", "Roteiros de conteúdo prontos", "Modelo de atendimento no WhatsApp", "Grupo de networking"], price: 497, old: 997, up: ["Mentoria em grupo por 3 meses", 997], lead: "a aula gratuita", pal: { primary: "#0ea5e9", accent: "#bae6fd", dark: true } },
  webinar: { niche: "contabilidade", product: "Programa Empresa Organizada", promise: "Abra e organize a sua empresa sem dor de cabeça e pagando menos imposto", who: "quem quer sair da informalidade", pains: [["Medo de imposto", "Acha que abrir empresa vai custar caro."], ["Papelada", "Não sabe por onde começar."], ["Sem controle", "Mistura o dinheiro da empresa com o pessoal."]], gets: ["Aula ao vivo com contador", "Passo a passo para abrir o CNPJ", "Planilha de controle financeiro", "Tira-dúvidas ao vivo"], price: 297, old: 597, lead: "a aula ao vivo", pal: { primary: "#14b8a6", accent: "#99f6e4", dark: true } },
  quizvsl: { niche: "pilates", product: "Pilates em Casa", promise: "Acabe com a dor nas costas com 15 minutos de pilates por dia", who: "quem sofre com dor e não tem tempo de ir ao estúdio", pains: [["Dor nas costas", "Acorda travada e piora no fim do dia."], ["Sem tempo", "Não consegue ir ao estúdio."], ["Medo de se machucar", "Não sabe fazer os exercícios sozinha."]], gets: ["Aulas de 15 minutos", "Programa para iniciantes", "Exercícios para dor", "Suporte com fisioterapeuta"], price: 197, old: 397, up: ["Programa Avançado + Alongamento", 97], down: ["Programa de Alongamento", 37], pal: { primary: "#a855f7", accent: "#e9d5ff", dark: true } },
  aplicacao: { niche: "outro", product: "Mentoria Escala 10x", promise: "Dobre o faturamento da sua empresa em 6 meses com método e acompanhamento", who: "empresários que já faturam e querem escalar", pains: [["Faturamento travado", "A empresa parou de crescer."], ["Tudo depende de você", "Se você para, a empresa para."], ["Time sem processo", "Cada um vende de um jeito."]], gets: ["Diagnóstico completo", "Encontros semanais", "Processos de venda prontos", "Acompanhamento de métricas"], price: 0, old: 0, lead: "a sessão estratégica", pal: { primary: "#eab308", accent: "#fef08a", dark: true } },
  diagnostico: { niche: "contabilidade", product: "Diagnóstico do Comercial", promise: "Descubra em 2 minutos onde a sua empresa está perdendo vendas", who: "empresas que vendem pelo WhatsApp e redes sociais", pains: [], gets: ["Onde os seus leads esfriam", "Quanto tempo o time leva para responder", "Quanto dinheiro fica na mesa por mês"], price: 0, old: 0, introTitle: "Sua empresa está perdendo vendas no WhatsApp e você nem percebe", introCta: "Fazer meu diagnóstico grátis", pal: { primary: "#22c55e", accent: "#a3e635", dark: true } },
  consulta: { niche: "odontologia", product: "Avaliação gratuita", promise: "Agende a sua avaliação em menos de 1 minuto", who: "quem quer cuidar do sorriso", pains: [], gets: ["Avaliação completa sem custo", "Plano de tratamento no mesmo dia", "Pagamento facilitado"], price: 0, old: 0, introTitle: "Seu sorriso novo começa com uma avaliação gratuita", introCta: "Agendar minha avaliação", pal: { primary: "#0ea5e9", accent: "#7dd3fc", dark: false } },
  orcamento: { niche: "construcao", product: "Orçamento de reforma", promise: "Receba o orçamento da sua reforma no WhatsApp em até 1 hora", who: "quem vai reformar casa ou comércio", pains: [], gets: ["Visita técnica sem custo", "Orçamento detalhado", "Prazo garantido em contrato"], price: 0, old: 0, introTitle: "Reforma sem dor de cabeça, com prazo e preço fechados", introCta: "Pedir meu orçamento", pal: { primary: "#f97316", accent: "#fdba74", dark: true } },
  produtoideal: { niche: "moda", product: "Kit Look Perfeito", promise: "Responda 3 perguntas e descubra o look ideal para você", who: "quem quer se vestir bem sem errar", pains: [], gets: ["Recomendação personalizada", "Cupom de primeira compra", "Troca grátis"], price: 189, old: 259, introTitle: "Descubra em 1 minuto o look que combina com você", introCta: "Descobrir meu look", pal: { primary: "#111827", accent: "#d4d4d8", dark: false } },
  mentoria: { niche: "outro", product: "Mentoria Negócio Lucrativo", promise: "Veja se você tem o perfil para a mentoria e agende a sua sessão", who: "empreendedores que querem crescer com acompanhamento", pains: [], gets: ["Sessão estratégica gratuita", "Plano de crescimento", "Acompanhamento individual"], price: 0, old: 0, introTitle: "Pronto para levar o seu negócio para o próximo nível?", introCta: "Ver se tenho o perfil", pal: { primary: "#eab308", accent: "#fde047", dark: true } },
  imovel: { niche: "imobiliaria", product: "Seu imóvel ideal", promise: "Diga o que procura e receba as melhores opções no WhatsApp", who: "quem quer comprar ou alugar", pains: [], gets: ["Imóveis no seu perfil", "Visita agendada na hora", "Ajuda com o financiamento"], price: 0, old: 0, introTitle: "Encontre o imóvel certo sem perder fins de semana em visitas", introCta: "Encontrar meu imóvel", pal: { primary: "#0f766e", accent: "#5eead4", dark: false } },
  quizinfo: { niche: "nutricao", product: "Programa Emagrecer Comendo Bem", promise: "Emagreça sem dieta maluca, comendo o que você gosta", who: "quem já tentou de tudo e não conseguiu manter o peso", pains: [["Efeito sanfona", "Emagrece e engorda tudo de novo."], ["Dieta sofrida", "Passa fome e desiste."], ["Sem tempo", "Não consegue cozinhar todo dia."]], gets: ["Plano alimentar flexível", "Receitas de 15 minutos", "Aulas curtas", "Grupo de apoio"], price: 197, old: 397, introTitle: "Por que você não consegue manter o peso? Descubra em 1 minuto", introCta: "Fazer o teste", pal: { primary: "#16a34a", accent: "#86efac", dark: true } },
};

function blocks(kind: PageKind, p: Persona, photos: string[]): Block[] {
  let i = 0;
  const ph = () => photos[i++ % Math.max(1, photos.length)] ?? "";
  const pains = p.pains.length ? p.pains : [["Pouco tempo", "A rotina corrida não deixa você resolver isso."], ["Muita dúvida", "Não sabe por onde começar."], ["Dinheiro perdido", "Já gastou com o que não funcionou."]];
  const faq = { type: "faq" as const, title: "Perguntas frequentes", items: [{ q: "Como recebo o acesso?", a: "Logo depois do pagamento, no seu e-mail e no WhatsApp." }, { q: "Posso pagar no Pix ou no cartão?", a: "Sim. Pix à vista ou cartão em até 12x." }, { q: "E se eu não gostar?", a: "Você tem 7 dias de garantia: devolvemos 100% do valor, sem perguntas." }, { q: "Serve para iniciantes?", a: `Sim. Foi feito para ${p.who}, mesmo começando do zero.` }] };
  const offer = (name = p.product, price = p.price, old = p.old, cta = "Quero garantir minha vaga") => ({ type: "offer" as const, title: `Tudo o que você recebe no ${name}`, items: p.gets, oldPrice: old ? brl(old) : "", price: brl(price), priceNote: "à vista no Pix ou em até 12x no cartão", cta: { text: cta, href: "#checkout" } });
  const guarantee = { type: "guarantee" as const, title: "Garantia incondicional de 7 dias", text: "Entre, assista, aplique. Se em 7 dias achar que não é para você, devolvemos 100% do seu dinheiro. O risco é todo nosso." };
  switch (kind) {
    case "intro": return [
      { type: "hero", eyebrow: "100% gratuito · leva 2 minutos", title: p.introTitle ?? p.promise, subtitle: p.promise, cta: { text: p.introCta ?? "Começar agora", href: "#next" }, note: "Sem cadastro chato: é uma conversa rápida.", image: ph() },
      { type: "cards", title: "O que você vai descobrir", items: p.gets.slice(0, 3).map((g, k) => ({ title: g, text: ["Na hora, no final da conversa.", "Com base nas suas respostas.", "Sem compromisso nenhum."][k] ?? "" })) },
      { type: "cta", title: "Comece agora, é rapidinho", text: "Responda algumas perguntas e veja o seu resultado.", cta: { text: p.introCta ?? "Começar agora", href: "#next" } },
    ];
    case "sales": return [
      { type: "hero", eyebrow: `${p.product} · acesso imediato`, title: p.promise, subtitle: `O passo a passo para ${p.who}, mesmo começando do zero.`, cta: { text: "Quero começar agora", href: "#checkout" }, note: "Compra segura · Pix ou cartão · 7 dias de garantia", image: ph() },
      { type: "cards", title: "Você se identifica?", items: pains.map(([t, x]) => ({ title: t, text: x, image: ph() })) },
      { type: "list", title: "O que muda quando você aplica o método", items: p.gets },
      offer(), guarantee, faq,
      { type: "cta", title: "A sua vaga está garantida só hoje", text: "Comece agora e veja o resultado nas próximas semanas.", cta: { text: "Quero garantir minha vaga", href: "#checkout" } },
    ];
    case "vsl": return [
      { type: "hero", eyebrow: "Assista antes que saia do ar", title: p.promise, subtitle: "Veja no vídeo abaixo como funciona, passo a passo." },
      { type: "video", title: "", url: "", cta: { text: "Quero garantir minha vaga", href: "#checkout" } },
      { type: "cards", title: "Por que funciona", items: p.gets.slice(0, 3).map((g) => ({ title: g, text: "Simples de aplicar no seu dia a dia." })) },
      offer(), guarantee, faq,
    ];
    case "capture": return [
      { type: "hero", eyebrow: "Material gratuito", title: `Baixe grátis ${p.lead ?? p.product}`, subtitle: p.promise, image: ph() },
      { type: "list", title: "O que você vai receber", items: p.gets },
      { type: "capture", title: "Para onde enviamos?", subtitle: "Você recebe na hora no e-mail e no WhatsApp.", button: "Quero receber agora", phone: true },
      { type: "text", title: "Seus dados estão seguros", text: "Não enviamos spam. Você pode sair da lista quando quiser." },
    ];
    case "quiz": return [
      { type: "quiz", title: "Descubra em 1 minuto o melhor caminho para você", subtitle: "Responda com sinceridade e veja o seu resultado.",
        questions: [{ q: "Como está a sua situação hoje?", stage: "S", options: ["Estou começando", "Já tentei e não deu certo", "Já tenho resultado e quero mais"] }, { q: "O que mais te atrapalha?", stage: "P", options: ["Falta de tempo", "Não sei por onde começar", "Falta de constância"] }, { q: "Se nada mudar, como você estará daqui a 6 meses?", stage: "I", options: ["Igual", "Pior", "Prefiro nem pensar"] }, { q: "Se existisse um passo a passo simples, você começaria agora?", stage: "N", options: ["Sim, agora", "Talvez", "Quero saber mais"] }],
        captureTitle: "Para onde enviamos o seu resultado?", button: "Ver meu resultado", resultTitle: "O seu resultado está pronto", resultText: `Pelo que você respondeu, o ${p.product} é o caminho mais rápido para você.`, cta: { text: "Ver a solução", href: "#next" } },
    ];
    case "upsell": return [
      { type: "hero", eyebrow: "Espere! Seu pedido ainda não terminou", title: `Adicione ${p.up?.[0] ?? "o bônus"} com desconto só nesta página`, subtitle: "Uma oferta única para quem acabou de comprar." },
      { type: "cards", title: "Por que vale a pena", items: [{ title: "Resultado mais rápido", text: "Complementa o que você acabou de comprar." }, { title: "Só agora", text: "Este preço não aparece de novo." }, { title: "1 clique", text: "Sem digitar os dados de novo." }] },
      { type: "offer", title: p.up?.[0] ?? "Oferta extra", items: ["Acesso imediato", "Mesma garantia de 7 dias"], oldPrice: p.up ? brl(p.up[1] * 2) : "", price: brl(p.up?.[1] ?? 0), priceNote: "cobrado junto com o seu pedido", cta: { text: "Sim, quero adicionar", href: "#checkout" } },
      { type: "cta", title: "", text: "", cta: { text: "Não, obrigado", href: "#next" } },
    ];
    case "downsell": return [
      { type: "hero", eyebrow: "Última chance", title: `Que tal só ${p.down?.[0] ?? "a versão essencial"} por um preço menor?`, subtitle: "A versão mais simples, para você não ficar de fora." },
      { type: "list", title: "O que inclui", items: ["Acesso imediato", "Material completo", "7 dias de garantia"] },
      { type: "offer", title: p.down?.[0] ?? "Versão essencial", items: ["Acesso imediato"], price: brl(p.down?.[1] ?? 0), priceNote: "pagamento único", cta: { text: "Sim, quero esta", href: "#checkout" } },
      { type: "cta", title: "", text: "", cta: { text: "Não, quero continuar", href: "#next" } },
    ];
    case "thanks": return [
      { type: "thanks", title: "Tudo certo! 🎉", text: "Em instantes você recebe tudo no seu e-mail e no WhatsApp. Confira também a caixa de spam.", cta: { text: "Falar no WhatsApp", href: "#whatsapp" } },
      { type: "list", title: "Próximos passos", items: ["Abra o e-mail que acabamos de enviar", "Salve o nosso WhatsApp", "Comece pela primeira aula hoje"] },
    ];
  }
}

export function samplePages(tpl: string) {
  const t = TEMPLATES.find((x) => x.id === tpl) ?? TEMPLATES[0];
  const p = P[t.id];
  const photos = nichePhotos(p.niche, 1400);
  const pages: FunnelPage[] = t.steps.filter((s): s is PageKind => s !== "checkout").map((k) => ({ id: k, kind: k, name: KIND_NAME[k], blocks: blocks(k, p, photos) }));
  return { template: t, pages, palette: p.pal, orgName: p.product };
}
