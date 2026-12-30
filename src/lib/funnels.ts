// Funis de Vendas com IA (plano Grande Empresa & Agência).
// A IA monta as páginas (vendas, VSL, captura, oferta extra, obrigado) com copy, botões e links prontos.
// O checkout, o order bump e as ofertas depois da compra usam o checkout da Vitrine (/pagar e /pedido).
// Quem começa o checkout e não paga recebe o remarketing em 15 min, 24 h e 72 h (WhatsApp e e-mail).
import { prisma, logActivity } from "./db";
import { currentOrgId, withOrg, withSystem } from "./context";
import { generateJSON } from "./ai";
import { appUrl, getConfig } from "./settings";
import { productPayUrl } from "./checkout";
import { brl } from "./format";

import { chatFlow, cleanFlow, isChatNode, type Flow, type FlowNode } from "./funnel-flow";
import { TEMPLATES, KIND_NAME, type Block, type Cta, type FunnelPage, type FunnelSettings, type Palette, type PageKind, type TemplateId } from "./funnel-blocks";
export * from "./funnel-blocks";

const PALETTES: Palette[] = [
  { primary: "#22c55e", accent: "#a3e635", dark: true },
  { primary: "#6366f1", accent: "#22d3ee", dark: true },
  { primary: "#f59e0b", accent: "#fde047", dark: true },
  { primary: "#ec4899", accent: "#f9a8d4", dark: true },
  { primary: "#0ea5e9", accent: "#22c55e", dark: false },
];

const slugify = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "funil";
async function uniqueSlug(base: string) {
  const s = slugify(base);
  for (let i = 0; i < 50; i++) {
    const cand = i === 0 ? s : `${s}-${i + 1}`;
    if (!(await withSystem(() => prisma.funnel.findUnique({ where: { slug: cand }, select: { id: true } })))) return cand;
  }
  return `${s}-${Date.now().toString(36)}`;
}
const pid = () => Math.random().toString(36).slice(2, 10);

export const funnelUrl = (slug: string, pageId?: string) => `${appUrl()}/f/${slug}${pageId ? `/${pageId}` : ""}`;

// ---------- Criação com a IA ----------
export type CreateInput = {
  template: TemplateId; name?: string;
  product: { id?: string; name?: string; price?: number; billing?: "single" | "monthly"; description?: string };
  upsell?: { name: string; price: number; description?: string };
  downsell?: { name: string; price: number; description?: string };
  briefing: string; // o que vende, para quem, promessa, diferenciais (texto livre do cliente)
  videoUrl?: string; whatsapp?: string; leadMagnet?: string;
};

const BLOCKS_DOC = `Tipos de bloco (use só estes, em JSON):
- {"type":"hero","eyebrow":"frase curta acima do título","title":"headline forte","subtitle":"subtítulo","cta":{"text":"texto do botão","href":"#checkout"},"note":"frase curta abaixo do botão (ex.: compra segura)"}
- {"type":"video","title":"","url":"{VIDEO}","cta":{"text":"","href":"#checkout"}}
- {"type":"cards","title":"","subtitle":"","items":[{"title":"","text":""}]} (dores, benefícios, como funciona, para quem é; 3 a 6 itens)
- {"type":"list","title":"","items":["",""]}
- {"type":"text","title":"","text":""}
- {"type":"offer","title":"","items":["o que a pessoa recebe"],"oldPrice":"R$ ...","price":"R$ ...","priceNote":"à vista no Pix ou em até 12x no cartão","cta":{"text":"","href":"#checkout"}}
- {"type":"guarantee","title":"","text":""}
- {"type":"faq","title":"Perguntas frequentes","items":[{"q":"","a":""}]}
- {"type":"capture","title":"","subtitle":"","button":"texto do botão","phone":true}
- {"type":"cta","title":"","text":"","cta":{"text":"","href":"#checkout"}}
- {"type":"thanks","title":"","text":"","cta":{"text":"","href":"#whatsapp"}}
- {"type":"quiz","title":"","subtitle":"","questions":[{"q":"pergunta","stage":"S","options":["",""]}],"captureTitle":"","button":"Ver meu resultado","resultTitle":"","resultText":"","cta":{"text":"","href":"#next"}}
Links dos botões: "#checkout" = checkout do produto desta página; "#next" = próxima página do funil; "#whatsapp" = falar no WhatsApp.`;

const PAGE_GUIDE: Record<PageKind, string> = {
  intro: "Página de entrada de um funil em conversa (vem do anúncio): hero com eyebrow curto, headline forte sobre o resultado que a pessoa vai descobrir, subtítulo dizendo que leva 2 minutos e botão href #next (ex.: 'Começar agora', 'Fazer meu diagnóstico'); cards com 3 itens do que a pessoa vai descobrir; cta final href #next.",
  sales: "Página de vendas longa de ALTA CONVERSÃO: hero com eyebrow, headline forte focada no resultado, subtítulo e botão #checkout com note ('Acesso imediato · Compra segura'); cards de dores (3, títulos curtos e diretos); text curto de virada ('Existe um jeito mais simples'); cards de benefícios/como funciona (3 a 6); list 'para quem é'; testimonials (3, só se o briefing trouxer depoimentos reais; se não, pule); offer com o preço real, itens do que recebe e oldPrice só se o briefing informar; guarantee; faq (5 perguntas que quebram objeções); cta final #checkout com urgência.",
  vsl: "Página VSL: hero curto (eyebrow + headline + subtítulo, SEM botão); video (url {VIDEO}) com botão #checkout abaixo; cards com 3 benefícios; offer com o preço real; guarantee; faq (4 perguntas); cta final #checkout.",
  capture: "Página de captura do material gratuito: hero com headline sobre o material (sem botão); list com o que a pessoa vai aprender/receber (4 a 6 itens); capture (nome, e-mail e WhatsApp) com botão forte; text curto sobre quem oferece.",
  upsell: "Página de oferta extra logo depois da compra: hero com 'Espere! Seu pedido ainda não terminou' e headline da oferta; cards com 3 benefícios; offer com o preço real e botão #checkout (texto 'Sim, quero adicionar'); cta com texto 'Não, obrigado' e href #next.",
  downsell: "Página da oferta mais barata (depois de recusar a extra): hero 'Última chance' com headline; list curta do que inclui; offer com o preço real e botão #checkout; cta 'Não, quero continuar' href #next.",
  quiz: "Página com 1 bloco quiz usando a técnica SPIN Selling: 6 a 8 perguntas de múltipla escolha (3 ou 4 opções curtas cada) na ordem S (situação atual, 2 perguntas), P (problema/dor, 2), I (implicação: quanto isso custa ou atrapalha, 2), N (necessidade: como seria resolver, 1 ou 2). stage = S, P, I ou N. Título do quiz instigante ('Descubra em 1 minuto...'). captureTitle pedindo os dados para mostrar o resultado; resultTitle e resultText personalizados mostrando o diagnóstico e que existe solução; cta 'Ver a solução' href #next.",
  thanks: "Página de obrigado: thanks com título comemorando, texto com próximos passos (acesso chega no e-mail e no WhatsApp) e botão 'Falar no WhatsApp' href #whatsapp; list com 3 próximos passos.",
};

type AiOut = { palette?: Partial<Palette>; pages: Record<string, { blocks: Block[] }> };

export async function createFunnelWithAI(input: CreateInput) {
  const organizationId = currentOrgId();
  const tpl = TEMPLATES.find((t) => t.id === input.template) ?? TEMPLATES[0];
  const cfg = await getConfig();
  // Produto principal: existente na Vitrine ou criado agora
  let product = input.product.id ? await prisma.product.findFirst({ where: { id: input.product.id, organizationId } }) : null;
  if (!product && tpl.steps.includes("checkout")) {
    if (!input.product.name || !(Number(input.product.price) > 0)) throw new Error("Informe o nome e o preço do produto.");
    product = await prisma.product.create({ data: { organizationId, name: input.product.name.slice(0, 120), price: Number(input.product.price), billing: input.product.billing === "monthly" ? "monthly" : "single", description: (input.product.description ?? "").slice(0, 600), active: true } });
  }
  const mkProduct = async (o?: { name: string; price: number; description?: string }) =>
    o?.name && Number(o.price) > 0 ? prisma.product.create({ data: { organizationId, name: o.name.slice(0, 120), price: Number(o.price), description: (o.description ?? "").slice(0, 600), active: true } }) : null;
  const up = tpl.steps.includes("upsell") ? await mkProduct(input.upsell) : null;
  const down = tpl.steps.includes("downsell") ? await mkProduct(input.downsell) : null;

  const kinds = tpl.steps.filter((s): s is PageKind => s !== "checkout");
  const priceOf = (k: PageKind) => (k === "upsell" && up ? up : k === "downsell" && down ? down : product);
  const facts = [
    `Empresa: ${cfg.BUSINESS_NAME || ""}`.trim(),
    product && `Produto principal: ${product.name} – ${brl(product.price)}${product.billing === "monthly" ? "/mês" : ""}${product.description ? ` – ${product.description}` : ""}`,
    up && `Oferta extra (upsell): ${up.name} – ${brl(up.price)}${up.description ? ` – ${up.description}` : ""}`,
    down && `Oferta mais barata (downsell): ${down.name} – ${brl(down.price)}${down.description ? ` – ${down.description}` : ""}`,
    input.leadMagnet && `Material gratuito da captura: ${input.leadMagnet}`,
  ].filter(Boolean).join("\n");
  const system = `Você é um copywriter de resposta direta brasileiro e designer de funis. Escreva páginas de alta conversão em português do Brasil, com headlines fortes, benefícios concretos e chamadas claras.
REGRAS: use SOMENTE os preços informados; nunca invente depoimentos, números de clientes, prêmios ou resultados garantidos; nada de markdown; textos curtos e escaneáveis. Não use frases proibidas pela Meta (ex.: "você está acima do peso?").
${BLOCKS_DOC}
Responda APENAS com JSON no formato {"palette":{"primary":"#hex","accent":"#hex","dark":true},"pages":{"<kind>":{"blocks":[...]}}} com uma entrada em "pages" para cada página pedida. Escolha uma paleta que combine com o produto (dark true = fundo escuro).`;
  const prompt = `${tpl.goal ? `OBJETIVO DO FUNIL: ${tpl.goal}\n` : ""}${facts}\n\nBRIEFING DO CLIENTE:\n${input.briefing.slice(0, 3000)}\n\nPÁGINAS DO FUNIL (escreva todas):\n${kinds.map((k) => `- ${k}: ${PAGE_GUIDE[k]}${priceOf(k) ? ` Preço desta página: ${brl(priceOf(k)!.price)}${priceOf(k)!.billing === "monthly" ? "/mês" : ""} (produto ${priceOf(k)!.name}).` : ""}`).join("\n")}`;
  const out = await generateJSON<AiOut>({ system, prompt, temperature: 0.7 });
  const pal = out.palette ?? {};
  const palette: Palette = { primary: /^#[0-9a-f]{6}$/i.test(pal.primary ?? "") ? pal.primary! : PALETTES[0].primary, accent: /^#[0-9a-f]{6}$/i.test(pal.accent ?? "") ? pal.accent! : PALETTES[0].accent, dark: pal.dark !== false };
  const pages: FunnelPage[] = kinds.map((k) => ({ id: k, kind: k, name: KIND_NAME[k], blocks: cleanBlocks(out.pages?.[k]?.blocks ?? [], input.videoUrl ?? "") }));
  for (const p of pages) if (!p.blocks.length) p.blocks = fallbackBlocks(p.kind, priceOf(p.kind)?.price ?? 0);

  const name = (input.name || `${tpl.name} · ${product?.name ?? input.leadMagnet ?? "Funil"}`).slice(0, 80);
  // Funil em conversa: monta o quadro do modelo e a IA adapta as mensagens e perguntas para o negócio
  const flow = tpl.chat ? await personalizeFlow(chatFlow(tpl.id), `${tpl.goal ?? ""}\n${facts}\n${input.briefing.slice(0, 2000)}`) : undefined;
  const funnel = await prisma.funnel.create({
    data: {
      organizationId, name, slug: await uniqueSlug(product?.name ?? name), template: tpl.id, productId: product?.id ?? "",
      pages: pages as never, settings: { palette, whatsapp: (input.whatsapp ?? "").replace(/\D/g, ""), remarketing: true, upsellProductId: up?.id ?? "", downsellProductId: down?.id ?? "", ...(flow ? { flow } : {}) } as never,
    },
  });
  await linkProducts(funnel.id);
  // Fotos de acordo com o PRODUTO (só o nome e a descrição dele; o briefing tem palavras soltas que confundem o nicho)
  await addStockPhotos(funnel.id, `${product?.name ?? ""} ${product?.description ?? ""} ${input.leadMagnet ?? ""}`, `${input.briefing}`.slice(0, 1500));
  await logActivity("funis", `Funil criado pela IA: ${name}`);
  return funnel;
}

// A IA reescreve os textos da conversa para o negócio (mantém as etapas, os pontos e as ligações)
async function personalizeFlow(flow: Flow, context: string): Promise<Flow> {
  const editable = flow.nodes.filter((n) => isChatNode(n) && (n.text || n.options?.length));
  try {
    const out = await generateJSON<{ nodes: Record<string, { text?: string; options?: string[]; button?: string }> }>({
      system: "Você escreve funis em conversa (como um chat de WhatsApp no site) em português do Brasil: mensagens curtas, humanas e diretas, uma ideia por mensagem. Mantenha as variáveis {{nome}} e {{respostas}} quando existirem. Não invente preços, números ou resultados. Responda só com JSON.",
      prompt: `NEGÓCIO:\n${context}\n\nReescreva os textos destas etapas para este negócio. Mantenha a MESMA quantidade de opções em cada pergunta e a mesma ordem (as opções valem pontos na mesma posição).\n${JSON.stringify(editable.map((n) => ({ id: n.id, tipo: n.type, texto: n.text, opcoes: n.options?.map((o) => o.label), botao: n.button })))}\n\nFormato: {"nodes":{"<id>":{"text":"...","options":["..."],"button":"..."}}}`,
      temperature: 0.6,
    });
    for (const n of flow.nodes) {
      const o = out.nodes?.[n.id];
      if (!o) continue;
      if (typeof o.text === "string" && o.text.trim()) n.text = o.text.trim().slice(0, 600);
      if (typeof o.button === "string" && o.button.trim() && n.button) n.button = o.button.trim().slice(0, 50);
      if (Array.isArray(o.options) && n.options && o.options.length === n.options.length) n.options = n.options.map((x, i) => ({ ...x, label: String(o.options![i] ?? x.label).slice(0, 100) || x.label }));
    }
  } catch { /* fica com os textos do modelo */ }
  return flow;
}

// Deixa o funil ligado ao checkout: página de vendas, obrigado, upsell e downsell no produto
export async function linkProducts(funnelId: string) {
  const f = await prisma.funnel.findFirst({ where: { id: funnelId, organizationId: currentOrgId() } });
  if (!f?.productId) return;
  const s = (f.settings ?? {}) as FunnelSettings;
  const pages = (f.pages ?? []) as FunnelPage[];
  const first = pages.find((p) => p.kind === "intro" || p.kind === "sales" || p.kind === "vsl");
  const thanks = pages.find((p) => p.kind === "thanks");
  await prisma.product.update({
    where: { id: f.productId },
    data: {
      ...(first ? { salesUrl: funnelUrl(f.slug, first.id) } : {}),
      thanksUrl: thanks ? funnelUrl(f.slug, thanks.id) : "",
      ...(s.upsellProductId ? { upsellProductId: s.upsellProductId } : {}),
      ...(s.downsellProductId ? { downsellProductId: s.downsellProductId } : {}),
    },
  }).catch(() => null);
  if (thanks) for (const id of [s.upsellProductId, s.downsellProductId].filter(Boolean) as string[]) await prisma.product.update({ where: { id }, data: { thanksUrl: funnelUrl(f.slug, thanks.id) } }).catch(() => null);
}

// Limpa o que a IA devolveu: só tipos conhecidos, textos como texto e o vídeo informado
export function cleanBlocks(raw: unknown[], videoUrl = ""): Block[] {
  const s = (v: unknown, n = 600) => (typeof v === "string" ? v.replace(/\*\*/g, "").trim().slice(0, n) : "");
  const cta = (c: unknown): Cta | undefined => { const o = (c ?? {}) as Record<string, unknown>; const text = s(o.text, 80); return text ? { text, href: s(o.href, 300) || "#checkout" } : undefined; };
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  const out: Block[] = [];
  for (const r of arr(raw).slice(0, 20)) {
    const b = (r ?? {}) as Record<string, unknown>;
    switch (b.type) {
      case "hero": out.push({ type: "hero", eyebrow: s(b.eyebrow, 80), title: s(b.title, 160), subtitle: s(b.subtitle, 300), cta: cta(b.cta), note: s(b.note, 120), image: s(b.image, 400), video: s(b.video, 400) }); break;
      case "video": out.push({ type: "video", title: s(b.title, 160), url: s(b.url, 400).replace("{VIDEO}", videoUrl), cta: cta(b.cta) }); break;
      case "cards": out.push({ type: "cards", title: s(b.title, 160), subtitle: s(b.subtitle, 300), items: arr(b.items).slice(0, 8).map((i) => ({ title: s((i as Record<string, unknown>).title, 100), text: s((i as Record<string, unknown>).text, 300), image: s((i as Record<string, unknown>).image, 400) || undefined })) }); break;
      case "list": out.push({ type: "list", title: s(b.title, 160), items: arr(b.items).slice(0, 12).map((i) => s(i, 200)).filter(Boolean) }); break;
      case "text": out.push({ type: "text", title: s(b.title, 160), text: s(b.text, 1500) }); break;
      case "image": out.push({ type: "image", src: s(b.src, 400), caption: s(b.caption, 160) }); break;
      case "offer": out.push({ type: "offer", title: s(b.title, 160), items: arr(b.items).slice(0, 12).map((i) => s(i, 200)).filter(Boolean), oldPrice: s(b.oldPrice, 40), price: s(b.price, 40), priceNote: s(b.priceNote, 120), cta: cta(b.cta) ?? { text: "Quero agora", href: "#checkout" } }); break;
      case "testimonials": out.push({ type: "testimonials", title: s(b.title, 160), items: arr(b.items).slice(0, 8).map((i) => ({ name: s((i as Record<string, unknown>).name, 60), text: s((i as Record<string, unknown>).text, 400) })) }); break;
      case "guarantee": out.push({ type: "guarantee", title: s(b.title, 160), text: s(b.text, 600) }); break;
      case "faq": out.push({ type: "faq", title: s(b.title, 160) || "Perguntas frequentes", items: arr(b.items).slice(0, 10).map((i) => ({ q: s((i as Record<string, unknown>).q, 200), a: s((i as Record<string, unknown>).a, 600) })) }); break;
      case "capture": out.push({ type: "capture", title: s(b.title, 160), subtitle: s(b.subtitle, 300), button: s(b.button, 60) || "Quero receber", phone: b.phone !== false }); break;
      case "cta": out.push({ type: "cta", title: s(b.title, 160), text: s(b.text, 300), cta: cta(b.cta) ?? { text: "Quero agora", href: "#checkout" } }); break;
      case "thanks": out.push({ type: "thanks", title: s(b.title, 160), text: s(b.text, 600), cta: cta(b.cta) }); break;
      case "quiz": out.push({ type: "quiz", title: s(b.title, 160), subtitle: s(b.subtitle, 300),
        questions: arr(b.questions).slice(0, 12).map((x) => { const q = (x ?? {}) as Record<string, unknown>; const st = String(q.stage ?? "S").toUpperCase(); return { q: s(q.q, 200), stage: (["S", "P", "I", "N"].includes(st) ? st : "S") as "S" | "P" | "I" | "N", options: arr(q.options).slice(0, 6).map((o) => s(o, 120)).filter(Boolean) }; }).filter((q) => q.q && q.options.length >= 2),
        captureTitle: s(b.captureTitle, 160) || "Onde enviamos o seu resultado?", button: s(b.button, 60) || "Ver meu resultado", resultTitle: s(b.resultTitle, 160), resultText: s(b.resultText, 1200), cta: cta(b.cta) ?? { text: "Ver a solução", href: "#next" } }); break;
    }
  }
  return out;
}

function fallbackBlocks(kind: PageKind, price: number): Block[] {
  if (kind === "thanks") return [{ type: "thanks", title: "Obrigado! Seu pedido foi recebido 🎉", text: "O acesso chega no seu e-mail e no WhatsApp em instantes.", cta: { text: "Falar no WhatsApp", href: "#whatsapp" } }];
  if (kind === "capture") return [{ type: "hero", title: "Receba o material gratuito", subtitle: "Preencha abaixo e receba agora." }, { type: "capture", title: "Onde enviamos?", button: "Quero receber", phone: true }];
  return [{ type: "hero", title: "Oferta especial", subtitle: "", cta: { text: "Quero agora", href: "#checkout" } }, { type: "offer", title: "O que você recebe", items: [], price: brl(price), cta: { text: "Quero agora", href: "#checkout" } }];
}

// IA edita uma página a pedido do cliente ("deixe o título mais forte", "troque as cores para preto e dourado")
export async function editPageWithAI(funnelId: string, pageId: string, instruction: string) {
  const f = await prisma.funnel.findFirst({ where: { id: funnelId, organizationId: currentOrgId() } });
  if (!f) throw new Error("Funil não encontrado.");
  const pages = (f.pages ?? []) as FunnelPage[];
  const page = pages.find((p) => p.id === pageId);
  if (!page) throw new Error("Página não encontrada.");
  const s = (f.settings ?? {}) as FunnelSettings;
  const out = await generateJSON<{ palette?: Partial<Palette>; blocks: Block[] }>({
    system: `Você edita páginas de funil de vendas. Aplique EXATAMENTE o pedido do cliente e mantenha o resto igual. Use os mesmos tipos de bloco. Não invente preços, depoimentos nem números. Sem markdown.\n${BLOCKS_DOC}\nResponda APENAS com JSON {"palette":{"primary":"#hex","accent":"#hex","dark":true},"blocks":[...]} (palette só se o pedido mexer em cores).`,
    prompt: `PALETA ATUAL: ${JSON.stringify(s.palette)}\nPÁGINA ATUAL (${page.name}):\n${JSON.stringify(page.blocks)}\n\nPEDIDO DO CLIENTE: ${instruction.slice(0, 1500)}`,
    temperature: 0.5,
  });
  const blocks = cleanBlocks(out.blocks ?? []);
  if (!blocks.length) throw new Error("A IA não devolveu a página. Tente explicar o pedido de outro jeito.");
  // Mantém as fotos e vídeos que o cliente já colocou
  for (const b of blocks) {
    const old = page.blocks.find((o) => o.type === b.type) as Record<string, unknown> | undefined;
    if (old && (b.type === "hero" || b.type === "image" || b.type === "video")) for (const k of ["image", "video", "src", "url"]) if (!(b as Record<string, unknown>)[k] && old[k]) (b as Record<string, unknown>)[k] = old[k];
  }
  page.blocks = blocks;
  const pal = out.palette;
  const palette = pal && /^#[0-9a-f]{6}$/i.test(pal.primary ?? "") ? { primary: pal.primary!, accent: /^#[0-9a-f]{6}$/i.test(pal.accent ?? "") ? pal.accent! : s.palette.accent, dark: pal.dark ?? s.palette.dark } : s.palette;
  await prisma.funnel.update({ where: { id: f.id }, data: { pages: pages as never, settings: { ...s, palette } as never } });
  return { blocks, palette };
}

// ---------- Página pública ----------
export async function publicFunnel(slug: string) {
  const f = await withSystem(() => prisma.funnel.findUnique({ where: { slug } }));
  if (!f) return null;
  const pages = (f.pages ?? []) as FunnelPage[];
  const s = (f.settings ?? {}) as FunnelSettings;
  const tpl = TEMPLATES.find((t) => t.id === f.template) ?? TEMPLATES[0];
  const ids = [f.productId, s.upsellProductId, s.downsellProductId].filter(Boolean) as string[];
  const prods = ids.length ? await withSystem(() => prisma.product.findMany({ where: { id: { in: ids } } })) : [];
  const pay = (id?: string) => { const p = prods.find((x) => x.id === id); return p ? productPayUrl(p) : ""; };
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: f.organizationId }, select: { name: true, phone: true } }));
  return { funnel: f, pages, settings: s, steps: tpl.steps, orgName: org?.name ?? "", whatsapp: s.whatsapp || (org?.phone ?? "").replace(/\D/g, ""), pay: { main: pay(f.productId), upsell: pay(s.upsellProductId), downsell: pay(s.downsellProductId) } };
}

// Links reais de cada botão da página
export function pageLinks(d: NonNullable<Awaited<ReturnType<typeof publicFunnel>>>, page: FunnelPage) {
  const order = d.pages.map((p) => p.id);
  const i = order.indexOf(page.id);
  // Depois da página de vendas o próximo passo é o checkout; nas ofertas, "#next" pula para a página seguinte
  const nextPage = d.pages[i + 1];
  const checkout = page.kind === "upsell" ? d.pay.upsell : page.kind === "downsell" ? d.pay.downsell : d.pay.main;
  const wa = d.whatsapp ? `https://wa.me/${d.whatsapp.length <= 11 ? `55${d.whatsapp}` : d.whatsapp}` : "";
  const flow = d.settings.flow;
  if (flow?.mode === "chat") {
    const me = flow.nodes.find((n) => n.type === "page" && n.pageId === page.id);
    const nx = me?.next ? flow.nodes.find((n) => n.id === me.next) : undefined;
    const go = !nx ? "" : isChatNode(nx) ? `/f/${d.funnel.slug}/conversa?n=${nx.id}` : nx.type === "page" && nx.pageId ? `/f/${d.funnel.slug}/${nx.pageId}` : nx.type === "checkout" ? checkout : "";
    return { checkout: checkout || "#", next: go || (nextPage ? `/f/${d.funnel.slug}/${nextPage.id}` : checkout || "#"), whatsapp: wa || "#" };
  }
  return { checkout: checkout || "#", next: nextPage ? `/f/${d.funnel.slug}/${nextPage.id}` : checkout || "#", whatsapp: wa || "#" };
}

// ---------- Funil em conversa: lead salvo no CRM a cada captura (nome, WhatsApp, e-mail e respostas) ----------
export async function chatLead(slug: string, lead: { name: string; email: string; phone: string; answers: { q: string; a: string }[]; score: number; done: boolean }) {
  const d = await publicFunnel(slug);
  if (!d || (d.funnel.status !== "published")) throw new Error("Página indisponível.");
  const phone = lead.phone.replace(/\D/g, "");
  const full = phone.length === 10 || phone.length === 11 ? `55${phone}` : phone;
  if (!full && !lead.email) return { ok: false };
  await withOrg(d.funnel.organizationId, async () => {
    const { ensureStages, stageFor, ensureTags, mergeTags } = await import("./crm");
    await ensureStages();
    const tags = await ensureTags([`Funil: ${d.funnel.name}`.slice(0, 40), "Respondeu o funil em conversa"]);
    const notes = `Funil em conversa (${d.funnel.name}) · ${lead.score} pontos\n${lead.answers.slice(0, 20).map((x) => `${x.q} → ${x.a}`).join("\n")}`;
    const organizationId = d.funnel.organizationId;
    const ex = await prisma.contact.findFirst({ where: { organizationId, OR: [...(full ? [{ phone: full }, { externalId: `${full}@s.whatsapp.net` }] : []), ...(lead.email ? [{ email: lead.email }] : [])] } });
    if (ex) await prisma.contact.update({ where: { id: ex.id }, data: { tags: mergeTags(ex.tags, tags as string[]) as never, ...(lead.name && !ex.name ? { name: lead.name.slice(0, 80) } : {}), ...(lead.email && !ex.email ? { email: lead.email } : {}), notes: `${(ex.notes ?? "").replace(/\n*Funil em conversa \([^)]*\)[\s\S]*$/, "")}\n\n${notes}`.trim().slice(0, 4000) } });
    else {
      const st = await stageFor("new");
      await prisma.contact.create({ data: { organizationId, channel: "whatsapp", externalId: full ? `${full}@s.whatsapp.net` : `lead-${Date.now()}`, name: lead.name.slice(0, 80), phone: full, email: lead.email.slice(0, 120), stageId: st.id, tags: tags as never, notes, origin: `Funil: ${d.funnel.name}`.slice(0, 60) } as never });
      await logActivity("funis", `Novo lead no funil ${d.funnel.name}: ${lead.name} ${full || lead.email}`);
    }
  });
  return { ok: true };
}

// ---------- Captura de leads ----------
export async function captureLead(slug: string, pageId: string, lead: { name: string; email: string; phone: string; answers?: { q: string; a: string; stage?: string }[] }) {
  const d = await publicFunnel(slug);
  if (!d || d.funnel.status !== "published") throw new Error("Página indisponível.");
  const phone = lead.phone.replace(/\D/g, "");
  const full = phone.length === 10 || phone.length === 11 ? `55${phone}` : phone;
  await withOrg(d.funnel.organizationId, async () => {
    const { ensureStages, stageFor, ensureTags, mergeTags } = await import("./crm");
    await ensureStages();
    const tags = await ensureTags([`Funil: ${d.funnel.name}`.slice(0, 40), ...(lead.answers?.length ? ["Respondeu o quiz"] : [])]);
    const quiz = lead.answers?.length ? `\n\nRespostas do quiz (${d.funnel.name}):\n${lead.answers.slice(0, 15).map((x) => `${x.stage ? `[${x.stage}] ` : ""}${x.q} → ${x.a}`).join("\n")}` : "";
    const organizationId = d.funnel.organizationId;
    const ex = full ? await prisma.contact.findFirst({ where: { organizationId, channel: "whatsapp", OR: [{ phone: full }, { externalId: `${full}@s.whatsapp.net` }] } }) : null;
    if (ex) await prisma.contact.update({ where: { id: ex.id }, data: { tags: mergeTags(ex.tags, tags as string[]) as never, ...(lead.email && !ex.email ? { email: lead.email } : {}), ...(quiz ? { notes: `${ex.notes ?? ""}${quiz}`.slice(-8000) } : {}) } });
    else {
      const st = await stageFor("new");
      await prisma.contact.create({ data: { organizationId, channel: "whatsapp", externalId: full ? `${full}@s.whatsapp.net` : `lead-${Date.now()}`, name: lead.name.slice(0, 80), phone: full, email: lead.email.slice(0, 120), stageId: st.id, origin: "Funil", tags: tags as never, notes: `Lead do funil ${d.funnel.name} (${pageId})${quiz}` } });
    }
    await logActivity("funis", `Novo lead no funil ${d.funnel.name}: ${lead.name} ${lead.email} ${full}`);
  });
  const i = d.pages.findIndex((p) => p.id === pageId);
  const next = d.pages[i + 1];
  return next ? `/f/${d.funnel.slug}/${next.id}` : "";
}

// ---------- Remarketing do checkout abandonado (15 min, 24 h, 72 h) ----------
const REMARKET = [15 * 60_000, 24 * 3600_000, 72 * 3600_000];
function remarketText(step: number, name: string, product: string, link: string) {
  const n = name.trim().split(/\s+/)[0] || "Oi";
  if (step === 0) return `${n}, tudo bem? Vi que você começou o pedido de ${product} e não finalizou. Ficou alguma dúvida? Seu pedido continua reservado aqui: ${link}`;
  if (step === 1) return `${n}, passando para lembrar do seu pedido de ${product}. Ele ainda está disponível e leva menos de 1 minuto para concluir no Pix ou no cartão: ${link}\nSe preferir, me responda aqui que eu te ajudo.`;
  return `${n}, último aviso: o seu pedido de ${product} vai expirar. Se ainda fizer sentido para você, é só concluir por aqui: ${link}`;
}

export async function runCheckoutRemarketing(limit = 40) {
  const funnels = await withSystem(() => prisma.funnel.findMany({ where: { status: "published" }, select: { organizationId: true, productId: true, settings: true } }));
  const byOrg = new Map<string, Set<string>>();
  for (const f of funnels) {
    const s = (f.settings ?? {}) as FunnelSettings;
    if (s.remarketing === false) continue;
    const set = byOrg.get(f.organizationId) ?? new Set<string>();
    for (const id of [f.productId, s.upsellProductId, s.downsellProductId]) if (id) set.add(id);
    byOrg.set(f.organizationId, set);
  }
  let sent = 0;
  for (const [orgId, ids] of byOrg) {
    if (sent >= limit) break;
    const orders = await withSystem(() => prisma.productOrder.findMany({ where: { organizationId: orgId, productId: { in: [...ids] }, status: "pending", kind: "main", remarketStep: { lt: 3 }, createdAt: { gt: new Date(Date.now() - 5 * 86400_000) } }, take: 50 }));
    for (const o of orders) {
      if (sent >= limit) break;
      const due = o.createdAt.getTime() + REMARKET[o.remarketStep];
      if (Date.now() < due) continue;
      // Já comprou depois (outro pedido pago do mesmo produto com o mesmo e-mail/telefone)? Não incomoda.
      const paid = await withSystem(() => prisma.productOrder.findFirst({ where: { organizationId: orgId, productId: o.productId, status: "paid", OR: [{ email: o.email || "-" }, { phone: o.phone || "-" }] }, select: { id: true } }));
      await withSystem(() => prisma.productOrder.update({ where: { id: o.id }, data: { remarketStep: paid ? 3 : o.remarketStep + 1 } }));
      if (paid) continue;
      const prod = await withSystem(() => prisma.product.findUnique({ where: { id: o.productId }, select: { name: true } }));
      const link = `${appUrl()}/pedido/${o.id}`;
      const text = remarketText(o.remarketStep, o.name, prod?.name ?? "seu produto", link);
      await withOrg(orgId, async () => {
        const { sendWa, sendOrgEmail } = await import("./funnel");
        await sendWa(o.phone, text).catch(() => false);
        await sendOrgEmail(o.email, o.name, o.remarketStep === 0 ? `Seu pedido de ${prod?.name ?? ""} está reservado` : o.remarketStep === 1 ? "Ainda dá tempo de concluir o seu pedido" : "Último aviso sobre o seu pedido", text).catch(() => false);
        await logActivity("funis", `Remarketing ${o.remarketStep + 1}/3 enviado para ${o.name || o.phone} (${prod?.name ?? ""})`);
      });
      sent++;
    }
  }
  return sent;
}

// Fotos profissionais do segmento já nas páginas (topo e cartões); o cliente troca clicando na foto
export async function addStockPhotos(funnelId: string, about: string, context = "") {
  const { guessNiche, nichePhotos } = await import("./site-niches");
  const f = await prisma.funnel.findUnique({ where: { id: funnelId } });
  if (!f) return;
  const niche = guessNiche(about);
  let photos = niche.id === "outro" ? [] : nichePhotos(niche.id, 1400);
  // Produto que não é de nenhum nicho de loja (e-book, curso, software, serviço digital): a IA cria a imagem do próprio produto
  if (!photos.length) {
    try {
      const { generateImage } = await import("./ai");
      const g = await generateImage(`Fotografia publicitária profissional, realista, alta qualidade, sem texto escrito e sem logotipos, para a página de vendas deste produto: ${about.slice(0, 300)}. ${context.replace(/\s+/g, " ").slice(0, 400)}. Mostre a pessoa do público usando o produto ou o resultado que ele traz, iluminação bonita.`);
      const st = await prisma.storedImage.create({ data: { organizationId: f.organizationId, data: g.base64, mimeType: g.mimeType, prompt: `missao:funil:${funnelId}` } });
      photos = [`${appUrl()}/api/public/ig-image/${st.id}`];
    } catch (e) { console.warn("[funis] imagem do produto:", (e as Error).message); return; }
  }
  const onlyHero = niche.id === "outro";
  let n = 0;
  const pick = () => photos[n++ % photos.length];
  const pages = (f.pages as unknown as FunnelPage[]).map((p) => ({
    ...p,
    blocks: p.blocks.map((b) => {
      if (b.type === "hero" && !b.image && !b.video && p.kind !== "thanks" && p.kind !== "quiz") return { ...b, image: pick() };
      if (!onlyHero && b.type === "cards" && b.items.length >= 3 && b.items.length <= 6 && n < 6 && p.kind === "sales") return { ...b, items: b.items.map((it) => ({ ...it, image: it.image || pick() })) };
      return b;
    }),
  }));
  await prisma.funnel.update({ where: { id: funnelId }, data: { pages: pages as never } });
}
