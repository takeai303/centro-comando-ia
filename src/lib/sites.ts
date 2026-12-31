// Clientes de Sites: site profissional criado automaticamente (rota pública /s/:slug) + assinatura Asaas
import { sitePayUrl, type PayMethod } from "./checkout";
import { prisma, logActivity } from "./db";
import { currentOrgId, withSystem } from "./context";
import { getConfig, appUrl } from "./settings";
import { findOrCreateCustomer, createSubscription, subscriptionPayments, createPaymentLink, cancelSubscription, createCharge, cancelCharge } from "./asaas";
import { guessNiche, NICHE_BY_ID, siteVariant, isLightFormat, formatMonthly } from "./site-niches";
import { downloadPlacePhoto } from "./places";
import { ensureStages, stageFor, ensureTags, mergeTags, addMessage } from "./crm";
import { sendText } from "./whatsapp";
import { defaultContent, generateSiteContent, nicheOf } from "./site-ai";
import type { PlaceResult } from "./places";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const SITE_STATUS: Record<string, string> = {
  preview: "Site no Ar - Prévia",
  pending: "Aguardando Pagamento",
  order: "Pedido pelo WhatsApp – aguardando pagamento",
  active: "Ativo - R$ 79,90/mês",
  overdue: "Inadimplente",
};


export function slugify(t: string) {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "empresa";
}

async function uniqueSlug(base: string) {
  const s = slugify(base);
  for (let i = 0; i < 50; i++) {
    const cand = i === 0 ? s : `${s}-${i + 1}`;
    const exists = await withSystem(() => prisma.siteClient.findUnique({ where: { slug: cand }, select: { id: true } }));
    if (!exists) return cand;
  }
  return `${s}-${Date.now().toString(36)}`;
}

export function siteUrl(slug: string) {
  return `${appUrl()}/s/${slug}`;
}

// Texto e serviços padrão por nicho (rápido e sem custo); a IA pode reescrever depois em "Editar"
export function defaultCopy(name: string, category: string, city: string) {
  const c = category.toLowerCase();
  const services =
    /pizz|restaur|lanch|hamburg|comida|bar|delivery|açaí|acai|padaria/.test(c) ? ["Cardápio completo", "Delivery e retirada", "Pedidos pelo WhatsApp", "Promoções da semana"]
    : /odonto|dentis/.test(c) ? ["Avaliação odontológica", "Limpeza e prevenção", "Clareamento", "Implantes e próteses"]
    : /clinic|médic|medic|saúde|saude|fisio|psic/.test(c) ? ["Consultas", "Exames e avaliações", "Atendimento humanizado", "Agendamento pelo WhatsApp"]
    : /salão|salao|beleza|estética|estetica|barbear|manicure|cabel/.test(c) ? ["Cortes e escova", "Coloração", "Unhas", "Tratamentos estéticos"]
    : /oficina|mecân|mecan|auto|pneu/.test(c) ? ["Revisão completa", "Troca de óleo", "Freios e suspensão", "Diagnóstico eletrônico"]
    : /academ|fitness|crossfit|pilates/.test(c) ? ["Musculação", "Aulas coletivas", "Avaliação física", "Planos mensais"]
    : /imobili|corretor/.test(c) ? ["Venda de imóveis", "Aluguel", "Avaliação de imóveis", "Financiamento"]
    : /advoga|jurid/.test(c) ? ["Consultoria jurídica", "Direito civil", "Direito trabalhista", "Atendimento online"]
    : ["Atendimento personalizado", "Orçamento sem compromisso", "Atendimento pelo WhatsApp", "Qualidade garantida"];
  const description = `${name} é referência em ${category || "atendimento"}${city ? ` em ${city}` : ""}. Atendimento de qualidade, preço justo e o cuidado que você merece. Fale com a gente pelo WhatsApp e tire suas dúvidas agora mesmo.`;
  return { description, services };
}

// Variações de um telefone brasileiro para conferir no WhatsApp (com e sem o 9; fixo com WhatsApp Business também vale)
function waVariants(raw?: string | null) {
  let d = String(raw ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.length < 10) return [];
  if (!d.startsWith("55") || d.length <= 11) d = `55${d}`;
  const out = new Set<string>([d]);
  if (d.length === 12 && /^[6-9]$/.test(d[4])) out.add(`${d.slice(0, 4)}9${d.slice(4)}`);
  if (d.length === 13 && d[4] === "9") out.add(`${d.slice(0, 4)}${d.slice(5)}`);
  return [...out];
}
// Para cada empresa (lista de telefones), devolve o número que REALMENTE tem WhatsApp ("" = não tem). Confere em lotes no WhatsApp conectado.
export async function resolveWhatsappMany(groups: (string | null | undefined)[][]): Promise<string[]> {
  const vars = groups.map((g) => g.flatMap((n) => waVariants(n)));
  const all = [...new Set(vars.flat())];
  if (!all.length) return groups.map(() => "");
  try {
    const { checkWhatsappNumbers } = await import("./whatsapp");
    const res = await checkWhatsappNumbers(all);
    const ok = new Set(res.filter((r) => r.exists).map((r) => r.number));
    return vars.map((v) => v.find((n) => ok.has(n)) ?? "");
  } catch {
    // WhatsApp desconectado: sem como conferir, aceita só celular (fixo não recebe)
    const { isMobileBR } = await import("./places");
    return vars.map((v) => v.find((n) => isMobileBR(n)) ?? "");
  }
}

export async function createSiteFromPlace(p: PlaceResult, city = "", opts: { niche?: string; batch?: string; contactName?: string; owners?: string[]; funnel?: string; verified?: boolean } = {}) {
  // Desligado: site agora só é feito pelos especialistas, quando o cliente pede ou pelo plano dele
  if ((await getConfig()).SITES_FROM_GOOGLE !== "on") throw new Error("A criação automática de site pelo Google foi desligada. Os sites agora são feitos pelos especialistas (Camila e Pedro), quando o cliente pede.");
  const organizationId = currentOrgId();
  // Só cria o site se a empresa tiver WhatsApp de verdade (senão a prévia nunca chega ao dono)
  if (!opts.verified) {
    const [wa] = await resolveWhatsappMany([[p.whatsapp, p.phone]]);
    if (!wa) throw new Error("Este número não tem WhatsApp: o site não foi criado.");
    p = { ...p, whatsapp: wa };
  }
  if (p.placeId) {
    const ex = await prisma.siteClient.findFirst({ where: { organizationId, placeId: p.placeId } });
    if (ex) return { site: ex, created: false };
  }
  const cfg = await getConfig();
  const niche = (opts.niche && NICHE_BY_ID[opts.niche]) || guessNiche(`${p.category} ${p.name}`);
  const vr = siteVariant(niche, city);
  const content = { ...defaultContent(niche, p.name, city), waOk: true, palette: vr.palette, headline: vr.headline, photoShift: vr.photoShift, variant: vr.variant, ...(p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : {}), ...(p.website ? { siteAtual: p.website } : {}), ...(opts.contactName ? { contactName: opts.contactName } : {}), ...(opts.owners?.length ? { owners: opts.owners } : {}), ...(opts.funnel ? { funnel: opts.funnel } : {}) };
  // Capa com a foto real da empresa no Google (quando houver)
  // Fotos reais da empresa no Google (até 4): capa, sobre e galeria
  const images = await storePlacePhotos(organizationId, (p.photo ? (p.photos?.length ? p.photos : [p.photo]) : []), p.placeId);
  const site = await prisma.siteClient.create({
    data: {
      organizationId, slug: await uniqueSlug(p.name), name: p.name, category: p.category, description: content.about, services: content.services.map((x) => x.name),
      niche: niche.id, format: "site", content, images, batch: opts.batch ?? "", score: Math.round(p.score ?? 0),
      phone: p.phone, whatsapp: p.whatsapp, address: p.address, city, rating: p.rating, ratingCount: p.ratingCount, hours: p.hours,
      placeId: p.placeId || null, color: vr.palette.primary, price: Number(cfg.SITE_MONTHLY_PRICE || 79.9) || 79.9,
    },
  });
  void import("./site-video").then((m) => m.ensureThemeVideo(site.id)).catch((e) => console.error("[site-video]", e?.message));
  return { site, created: true };
}

// Baixa até 6 fotos (Google Places ou capturadas pela extensão do Maps) e guarda como imagens públicas do site
async function storePlacePhotos(organizationId: string, names: string[], tag = "") {
  const got = await Promise.all(names.slice(0, 6).map((n) => downloadPlacePhoto(n).catch(() => null)));
  const images: string[] = [];
  for (const photo of got) {
    if (!photo) continue;
    const img = await prisma.storedImage.create({ data: { organizationId, data: photo.base64, mimeType: photo.mime, prompt: `site:google:${tag}` } });
    images.push(`/api/public/site-image/${img.id}`);
  }
  return images;
}

// Prévia que já existia sem fotos (capturada antes): recebe as fotos do Google na nova captura
export async function attachPlacePhotos(site: { id: string; organizationId: string; images: unknown; status: string }, names: string[]) {
  const cur = (Array.isArray(site.images) ? site.images : []) as string[];
  if (cur.length || !names.length || site.status === "active") return 0;
  const images = await storePlacePhotos(site.organizationId, names, site.id);
  if (images.length) await prisma.siteClient.update({ where: { id: site.id }, data: { images } });
  return images.length;
}

// Preço da criação (pagamento único) do site: o definido no painel ou o sugerido para o nicho. 0 = só mensalidade.
export function siteSetup(site: { niche: string; rating: number | null; ratingCount: number | null; score: number; status: string; content: unknown; format?: string }) {
  if (isLightFormat(site.format)) return 0; // Página de Vendas e Link na Bio: só a mensalidade
  const c = (site.content ?? {}) as { setupPrice?: number; paidAt?: string };
  if (c.paidAt || site.status === "active" || site.status === "overdue") return 0;
  // Padrão: sem taxa de criação, só a mensalidade. Só cobra criação se alguém definir manualmente no editor (setupManual).
  const m = c as { setupPrice?: number; setupManual?: boolean };
  if (m.setupManual && typeof m.setupPrice === "number") return Math.max(0, m.setupPrice);
  return 0;
}

// Recaptura de um negócio que já tinha prévia: completa localização e preço sugerido que faltavam
export async function enrichSite(site: { id: string; content: unknown; niche: string; score: number }, p: { lat?: number | null; lng?: number | null; rating: number | null; ratingCount: number | null }) {
  const c = (site.content ?? {}) as Record<string, unknown>;
  const add: Record<string, unknown> = {};
  if (c.lat == null && p.lat != null && p.lng != null) { add.lat = p.lat; add.lng = p.lng; }
  if (Object.keys(add).length) await prisma.siteClient.update({ where: { id: site.id }, data: { content: { ...c, ...add } as never } });
}

export type ManualSiteInput = {
  name: string; niche?: string; format?: string; category?: string; phone?: string; email?: string; address?: string; city?: string;
  instagram?: string; info?: string; contactName?: string; paymentLink?: string; useAi?: boolean; hours?: string[];
};

// Gerador de Sites Manual: nicho + formato; a IA (gpt-4o-mini) escreve tudo. Sem chave OpenAI usa o modelo do nicho.
export async function createSiteManual(d: ManualSiteInput) {
  const cfg = await getConfig();
  const niche = nicheOf(d.niche ?? "", d.category ?? "");
  const format = ["site", "bio", "vendas"].includes(String(d.format)) ? String(d.format) : "site";
  const gen = d.useAi === false ? { content: defaultContent(niche, d.name, d.city), ai: false } : await generateSiteContent({ niche, name: d.name, city: d.city, info: d.info, format });
  const lux = siteVariant(niche, d.city ?? "");
  const content = { ...gen.content, palette: lux.palette, photoShift: lux.photoShift, variant: lux.variant, contactName: d.contactName?.trim() ?? "", offer: { ...gen.content.offer, checkoutUrl: d.paymentLink?.trim() ?? "" } };
  const wa = String(d.phone ?? "").replace(/\D/g, "");
  const site = await prisma.siteClient.create({
    data: {
      organizationId: currentOrgId(), slug: await uniqueSlug(d.name), name: d.name.trim(), category: d.category?.trim() || niche.label, niche: niche.id, format,
      description: content.about, services: content.services.map((x) => x.name), content, color: content.palette.primary,
      hours: d.hours?.length ? d.hours : niche.hours, instagram: (d.instagram ?? "").replace(/^@/, "").trim(), paymentLink: d.paymentLink?.trim() || undefined,
      phone: d.phone ?? "", whatsapp: wa && !wa.startsWith("55") ? `55${wa}` : wa, email: d.email ?? "", address: d.address ?? "", city: d.city ?? "",
      price: formatMonthly(format, Number(cfg.SITE_MONTHLY_PRICE || 79.9) || 79.9),
    },
  });
  void import("./site-video").then((m) => m.ensureThemeVideo(site.id)).catch((e) => console.error("[site-video]", e?.message));
  return { ...site, ai: gen.ai };
}

// Passo 1 da abordagem: pedir permissão antes de mandar o link
export function stepOneMessage(site: { name: string; content: unknown }) {
  const c = (site.content ?? {}) as { contactName?: string };
  const nome = c.contactName?.trim() || "";
  if (!nome) return `Olá! Falo com o proprietário da ${site.name}? Vi que vocês ainda não têm site e montei uma prévia exclusiva já no ar. Posso te mandar o link para você ver como ficou?`;
  return `Olá ${nome}! Vi o perfil da ${site.name} e montei uma prévia exclusiva do site de vocês já no ar. Posso te mandar o link para você ver como ficou?`;
}

// Link de ativação (R$ 79,90/mês) pelo checkout próprio: Pix Automático ou cartão de crédito, sem boleto
export async function ensureActivationLink(siteId: string) {
  const site = await prisma.siteClient.findUniqueOrThrow({ where: { id: siteId } });
  const url = sitePayUrl(siteId);
  if (site.asaasLinkUrl === url) return site;
  const cfg = await getConfig();
  if (!cfg.ASAAS_API_KEY) throw new Error("Cadastre a chave do Asaas em Configurações → Pagamentos para gerar o link de ativação.");
  return prisma.siteClient.update({ where: { id: siteId }, data: { asaasLinkUrl: url, status: site.status === "active" ? "active" : site.status === "order" ? "order" : "pending" } });
}

// Passo 2: link do site + link de ativação Asaas
export function stepTwoMessage(site: { id?: string; name: string; slug: string; price: number; asaasLinkUrl: string | null; invoiceUrl: string | null }) {
  const pay = site.id ? sitePayUrl(site.id) : site.asaasLinkUrl || site.invoiceUrl;
  return `Aqui está a prévia do site da ${site.name} 👇\n${siteUrl(site.slug)}\n\n⏳ A prévia fica disponível por 1 minuto depois que você abrir.\n\nPara deixar ele no ar definitivamente, com hospedagem, domínio no ar 24h e botão de WhatsApp para seus clientes, é só R$ ${(site.price || 79.9).toFixed(2).replace(".", ",")}/mês.${pay ? `\n\nAtive por aqui (Pix ou cartão):\n${pay}` : ""}\n\nQualquer ajuste no texto, fotos ou serviços é só me pedir! 😉`;
}

// Assinatura mensal no Asaas (Pix Automático ou cartão de crédito) e link da 1ª cobrança
export async function createSiteSubscription(siteId: string, d: { document?: string; email?: string; method?: PayMethod } = {}) {
  const site = await prisma.siteClient.findUniqueOrThrow({ where: { id: siteId } });
  const document = String(d.document ?? site.document ?? "").replace(/\D/g, "");
  const email = String(d.email ?? site.email ?? "").trim().toLowerCase();
  if (document.length !== 11 && document.length !== 14) throw new Error("Informe o CPF (11 dígitos) ou CNPJ (14 dígitos) do cliente.");
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Informe um e-mail válido do cliente.");
  if (site.asaasSubscriptionId && site.invoiceUrl && site.status !== "overdue" && !d.method) return { invoiceUrl: site.invoiceUrl, site };
  // Nova escolha de pagamento: cancela a assinatura anterior que ainda não foi paga (evita cobrança em dobro e fatura velha)
  if (site.asaasSubscriptionId && site.status !== "active") await cancelSubscription(site.asaasSubscriptionId).catch(() => {});
  const customer = await findOrCreateCustomer({ name: site.name, cpfCnpj: document, email, mobilePhone: site.whatsapp.replace(/^55/, "") });
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const setup = siteSetup(site);
  let invoiceUrl: string | null = null;
  // Com criação (pagamento único): cobra a criação hoje e a mensalidade começa daqui a 1 mês
  if (setup > 0) {
    const next = new Date(Date.now() + 30 * 86400000).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
    const prevCharge = ((site.content ?? {}) as { setupChargeId?: string }).setupChargeId;
    if (prevCharge) await cancelCharge(prevCharge).catch(() => {}); // nova escolha: cancela a criação anterior não paga
    const ch = await createCharge({ customerId: customer.id, billingType: d.method ?? "PIX", value: setup, dueDate: today, description: `Criação do site profissional – ${site.name}`, externalReference: `site:${site.id}` });
    invoiceUrl = ch.payment.invoiceUrl ?? null;
    const sub: any = await createSubscription({ customerId: customer.id, billingType: d.method ?? "PIX", value: site.price || 79.9, cycle: "MONTHLY", nextDueDate: next, description: "Assinatura Mensal - Hospedagem do Site Profissional" });
    const updated = await prisma.siteClient.update({
      where: { id: site.id },
      data: { document, email, asaasCustomerId: customer.id, asaasSubscriptionId: sub.id, invoiceUrl, status: site.status === "order" ? "order" : "pending", content: { ...((site.content ?? {}) as object), setupChargeId: ch.payment.id, setupValue: setup } as never },
    });
    return { invoiceUrl, site: updated };
  }
  const oldCharge = ((site.content ?? {}) as { setupChargeId?: string }).setupChargeId;
  if (oldCharge && isLightFormat(site.format) && !((site.content ?? {}) as { paidAt?: string }).paidAt) await cancelCharge(oldCharge).catch(() => {}); // trocou para um formato sem criação: cancela a criação pendente
  const fmtName = site.format === "bio" ? "Link na Bio" : site.format === "vendas" ? "Página de Vendas" : "Site Profissional";
  const sub: any = await createSubscription({ customerId: customer.id, billingType: d.method ?? "PIX", value: site.price || 79.9, cycle: "MONTHLY", nextDueDate: today, description: `Assinatura Mensal - ${fmtName} + Hospedagem` });
  for (let i = 0; i < 3 && !invoiceUrl; i++) {
    const pays = await subscriptionPayments(sub.id).catch(() => []);
    invoiceUrl = pays[0]?.invoiceUrl ?? null;
    if (!invoiceUrl) await new Promise((r) => setTimeout(r, 800));
  }
  const updated = await prisma.siteClient.update({
    where: { id: site.id },
    data: { document, email, asaasCustomerId: customer.id, asaasSubscriptionId: sub.id, invoiceUrl, status: site.status === "active" ? "active" : site.status === "order" ? "order" : "pending" },
  });
  return { invoiceUrl, site: updated };
}

export function siteWhatsappMessage(site: { name: string; city: string; rating: number | null; slug: string; price: number }) {
  const first = site.name.split(" ")[0];
  return `Olá ${first}! Tudo bem? Encontrei o perfil da sua empresa no Google Meu Negócio${site.city ? ` aqui em ${site.city}` : ""}${site.rating ? ` (parabéns pela nota de ${site.rating.toLocaleString("pt-BR")} estrelas!)` : ""}, mas vi que no botão 'Site' do Google vocês ainda não têm nenhum link — e muita gente acaba fechando com o concorrente por não encontrar um site antes de chamar. Para mostrar na prática como fica, já criamos e colocamos no ar uma página profissional para vocês: ${siteUrl(site.slug)}. Dá uma olhada! Se quiser atualizar qualquer dado que não estava no Google, me avisa. Para manter ele ativo no ar com hospedagem e botão de pagamento direto para seus clientes, custa só R$ ${site.price.toFixed(2).replace(".", ",")}/mês. Quer que eu já te mande o link de ativação?`;
}

// Mensagem da remessa (prévia direta com o link) – o dono abre o site do próprio negócio
export function previewMessage(site: { name: string; slug: string; content: unknown }) {
  const c = (site.content ?? {}) as { contactName?: string };
  const nome = c.contactName?.trim();
  return `${nome ? `Olá ${nome}! Vi a ${site.name} no Google` : `Olá! Falo com o proprietário da ${site.name}? Vi a ${site.name} no Google, reparei que vocês ainda não têm site`} e montei uma prévia de site para vocês verem:\n${siteUrl(site.slug)}\n\n⏳ A prévia fica disponível por 1 minuto depois que você abrir.\n\nJá está funcionando no celular, com botão de WhatsApp e mapa. Fiz sem compromisso, só queria saber a opinião de vocês: o que acharam?`;
}

// Marca como contatado e coloca o dono no CRM (etapa Novo Lead, etiqueta "Prévia de site") para a conversa seguir no Kanban
export async function markContacted(siteId: string) {
  const site = await prisma.siteClient.update({ where: { id: siteId }, data: { contactedAt: new Date() } });
  if (!site.whatsapp) return site;
  const organizationId = currentOrgId();
  await ensureStages();
  const externalId = `${site.whatsapp}@s.whatsapp.net`;
  const tags = await ensureTags(["Prévia de site"]);
  const ex = await prisma.contact.findFirst({ where: { organizationId, channel: "whatsapp", OR: [{ externalId }, { phone: site.whatsapp }] } });
  if (ex) await prisma.contact.update({ where: { id: ex.id }, data: { tags: mergeTags(ex.tags, tags as string[]) as never } });
  else {
    const st = await stageFor("new");
    await prisma.contact.create({ data: { organizationId, channel: "whatsapp", externalId, name: site.name, phone: site.whatsapp, stageId: st.id, origin: "Site", tags: tags as never, notes: `Prévia enviada: ${siteUrl(site.slug)}` } });
  }
  return site;
}

export async function sendPreview(siteId: string, text?: string) {
  const site = await prisma.siteClient.findUniqueOrThrow({ where: { id: siteId } });
  if (!site.whatsapp) throw new Error("Esta empresa não tem WhatsApp cadastrado.");
  const msg = text?.trim() || previewMessage(site);
  await sendText(site.whatsapp, msg);
  // Prévia reenviada: o cliente ganha mais 1 minuto para ver
  const c = (site.content ?? {}) as Record<string, unknown>;
  if (c.previewSeenAt && !c.paidAt) await prisma.siteClient.update({ where: { id: siteId }, data: { content: { ...c, previewSeenAt: null } as never } });
  const done = await markContacted(siteId);
  // A mensagem enviada aparece na conversa do CRM
  const ct = await prisma.contact.findFirst({ where: { organizationId: currentOrgId(), channel: "whatsapp", OR: [{ phone: site.whatsapp }, { externalId: `${site.whatsapp}@s.whatsapp.net` }] } });
  if (ct) await addMessage(ct.id, { direction: "out", author: "human", text: msg }).catch(() => null);
  return done;
}

// ===== Abordagem estratégica em massa (remessa) =====
// 1ª mensagem NÃO fala de site: só confirma se está falando com o dono/responsável.
// Quando a pessoa responde, a IA do WhatsApp confirma o responsável e só então apresenta a prévia (ver prompt CLIENTE DE SITE).
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
export const ownerFirst = (n: string) => cap(String(n ?? "").replace(/[\d.\-/]/g, " ").trim().split(/\s+/)[0] ?? "");

// "João" · "João ou a Maria"… → para a pergunta "Falo com {quem}?"
export function whoToAsk(site: { content: unknown }) {
  const c = (site.content ?? {}) as { contactName?: string; owners?: string[] };
  const owners = (c.owners ?? []).map(ownerFirst).filter(Boolean);
  const uniq = [...new Set(owners)];
  if (uniq.length === 2) return `${uniq[0]} ou com ${uniq[1]}`;
  if (uniq.length > 2) return "o responsável";
  const one = ownerFirst(c.contactName ?? "") || uniq[0];
  return one || "o proprietário";
}

// Funil Plataforma (Matriz, prospecção por CNPJ/CNAE): a IA se apresenta pela Scala AI e pede o proprietário
// 1ª mensagem do SDR Scala AI (simples, só para o cliente responder): "Oi Paulo, boa tarde! Espero que esteja tudo certo por aí…"
export const PLATFORM_OPENERS = [
  "Espero que esteja tudo certo por aí. Estou falando com o responsável pela {empresa}?",
  "Espero que esteja tudo bem por aí. Estou falando com o responsável pela {empresa}?",
  "Espero que esteja tudo certo por aí. Por gentileza, estou falando com o responsável pela {empresa}?",
];
export const OPENER_VARIANTS = [
  "{saudacao}! Tudo bem? Falo com {quem}, da {empresa}?",
  "{saudacao}, tudo certo? Por gentileza, estou falando com {quem} da {empresa}?",
  "{saudacao}! Esse é o WhatsApp da {empresa}? Consigo falar com {quem}?",
];

// Funil da empresa: Plataforma (vende a Scala AI primeiro, só na Matriz) ou Site (vende o site primeiro)
export function funnelOf(s: { content: unknown }, forced?: string) {
  if (forced === "plataforma" || forced === "site") return currentOrgId() === "org_matriz" || forced === "site" ? forced : "site";
  const f = ((s.content ?? {}) as { funnel?: string }).funnel;
  return f === "plataforma" && currentOrgId() === "org_matriz" ? "plataforma" : "site";
}

// Nome da IA que atende o WhatsApp (agente ligado à instância ou o nome configurado)
async function activeAgentName() {
  const cfg = await getConfig();
  const id = cfg.WA_MAIN_AGENT_ID || (await prisma.waConnection.findFirst({ where: { organizationId: currentOrgId(), agentId: { not: null } }, select: { agentId: true } }).catch(() => null))?.agentId;
  const ag = id ? await prisma.aiAgent.findFirst({ where: { id, organizationId: currentOrgId() } }).catch(() => null) : null;
  return ((ag?.name ?? cfg.AGENT_NAME ?? "") as string).split(/[–-]/)[0].trim();
}

export async function dispatchSites(o: { batch?: string; siteIds?: string[]; minDelay?: number; maxDelay?: number; resend?: boolean; funnel?: "site" | "plataforma"; now?: boolean; withPreview?: boolean }) {
  const organizationId = currentOrgId();
  const where = o.siteIds?.length ? { organizationId, id: { in: o.siteIds } } : { organizationId, batch: o.batch ?? "" };
  const all = await prisma.siteClient.findMany({ where, orderBy: { score: "desc" } });
  const { isMobileBR } = await import("./places");
  const list = all.filter((s) => s.whatsapp && (isMobileBR(s.whatsapp) || (s.content as { waOk?: boolean } | null)?.waOk) && (o.resend || !s.contactedAt) && s.status !== "active");
  if (!list.length) throw new Error("Nenhuma empresa para disparar: todas já foram contatadas ou não têm WhatsApp.");
  const { createCampaign } = await import("./broadcast");
  const agentName = await activeAgentName().catch(() => "");
  // Com a prévia junto: pergunta pelo proprietário (pelo nome da loja), diz que viu que não tem site e já manda o link
  if (o.withPreview) {
    const camp = await createCampaign({
      name: `Prévias de site · ${o.batch || "seleção"} · ${new Date().toLocaleDateString("pt-BR")}`,
      message: "{saudacao}! {abertura}", useAi: false, minDelay: o.minDelay ?? 45, maxDelay: o.maxDelay ?? 120,
      recipients: list.map((s) => {
        const quem = whoToAsk(s);
        const ab = `Falo com ${quem === "o proprietário" ? "o proprietário" : quem} da ${s.name}? Vi a ${s.name} no Google e reparei que vocês ainda não têm site, então montei uma prévia exclusiva para vocês verem:\n${siteUrl(s.slug)}\n\nJá funciona no celular, com botão de WhatsApp e mapa. Fiz sem compromisso: o que achou?`;
        return { phone: s.whatsapp, name: quem, company: s.name, vars: { abertura: ab, quem, link_site: siteUrl(s.slug), cidade: s.city } };
      }),
    });
    await prisma.broadcastCampaign.update({ where: { id: camp.id }, data: { status: "running", nextSendAt: new Date() } });
    for (const s of list) {
      const c = (s.content ?? {}) as Record<string, unknown>;
      await prisma.siteClient.update({ where: { id: s.id }, data: { content: { ...c, outreach: "preview", funnel: "site", outreachAt: new Date().toISOString() } as never } });
      await markContacted(s.id).catch(() => null);
    }
    await logActivity("sites", `🚀 Disparo de prévias de site: ${list.length} empresas (pergunta pelo proprietário e manda a prévia)`);
    return { campaignId: camp.id, total: list.length };
  }
  const camp = await createCampaign({
    name: `Sites · ${o.batch || "seleção"} · ${new Date().toLocaleDateString("pt-BR")}`,
    // Cada empresa recebe a abertura do seu funil: Site (pergunta pelo dono) ou Plataforma (IA se apresenta pela Scala AI)
    message: "{saudacao}{abertura}", useAi: true, minDelay: o.minDelay ?? 45, maxDelay: o.maxDelay ?? 120,
    recipients: list.map((s, i) => {
      const plat = funnelOf(s, o.funnel) === "plataforma";
      if (plat) {
        // Abertura do SDR Scala AI: saudação + nome do dono + pergunta pelo responsável da empresa
        const q = whoToAsk(s);
        const dono = q === "o proprietário" || q === "o responsável" || q.includes(" ou com ") ? "" : q;
        const ab = `${dono ? `, ${dono}` : ""}! ${PLATFORM_OPENERS[i % PLATFORM_OPENERS.length].replace(/\{empresa\}/g, s.name)}`;
        return { phone: s.whatsapp, name: q, company: s.name, vars: { abertura: ab, quem: q, link_site: siteUrl(s.slug), cidade: s.city } };
      }
      const pool = OPENER_VARIANTS.map((v) => v.replace(/^\{saudacao\}[!,]?\s*/, ""));
      const abertura = pool[i % pool.length].replace("{eu}", agentName ? `Eu sou ${agentName} e ` : "Aqui é da equipe e ");
      const ab = abertura.replace(/\{quem\}/g, whoToAsk(s)).replace(/\{empresa\}/g, s.name);
      return { phone: s.whatsapp, name: whoToAsk(s), company: s.name, vars: { abertura: `! ${ab.charAt(0).toUpperCase() + ab.slice(1)}`, quem: whoToAsk(s), link_site: siteUrl(s.slug), cidade: s.city } };
    }),
  });
  await prisma.broadcastCampaign.update({ where: { id: camp.id }, data: { status: "running", nextSendAt: new Date() } });
  for (const s of list) {
    const c = (s.content ?? {}) as Record<string, unknown>;
    await prisma.siteClient.update({ where: { id: s.id }, data: { content: { ...c, outreach: "opener", funnel: funnelOf(s, o.funnel), outreachAt: new Date().toISOString() } as never } });
    await markContacted(s.id).catch(() => null);
  }
  await logActivity("sites", `🚀 Disparo estratégico da remessa "${o.batch || "seleção"}": ${list.length} empresas (pergunta pelo dono antes de oferecer o site)`);
  // Envio individual (Alfred / botão do editor): manda a 1ª mensagem NA HORA, sem esperar a fila; erro do WhatsApp volta para quem pediu
  if (o.now) {
    const { tickCampaign } = await import("./broadcast");
    const r = (await tickCampaign(camp.id)) as { sent?: boolean; error?: string; reason?: string };
    if (!r.sent) throw new Error(`O WhatsApp não enviou: ${r.error ?? r.reason ?? "motivo desconhecido"}. Confira se o WhatsApp do painel está conectado.`);
    return { campaignId: camp.id, total: list.length, enviadoAgora: true };
  }
  return { campaignId: camp.id, total: list.length };
}
