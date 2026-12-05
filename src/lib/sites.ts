// Clientes de Sites: site profissional criado automaticamente (rota pública /s/:slug) + assinatura Asaas
import { prisma } from "./db";
import { currentOrgId, withSystem } from "./context";
import { getConfig, appUrl } from "./settings";
import { findOrCreateCustomer, createSubscription, subscriptionPayments } from "./asaas";
import type { PlaceResult } from "./places";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const SITE_STATUS: Record<string, string> = {
  preview: "Site no Ar - Prévia",
  pending: "Aguardando Pagamento",
  active: "Ativo - R$ 39,90/mês",
  overdue: "Inadimplente",
};

const COLORS = ["#16a34a", "#0ea5e9", "#7c3aed", "#e11d48", "#f97316", "#0d9488", "#2563eb", "#ca8a04"];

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

export async function createSiteFromPlace(p: PlaceResult, city = "") {
  const organizationId = currentOrgId();
  if (p.placeId) {
    const ex = await prisma.siteClient.findFirst({ where: { organizationId, placeId: p.placeId } });
    if (ex) return { site: ex, created: false };
  }
  const cfg = await getConfig();
  const copy = defaultCopy(p.name, p.category, city);
  const site = await prisma.siteClient.create({
    data: {
      organizationId, slug: await uniqueSlug(p.name), name: p.name, category: p.category, description: copy.description, services: copy.services,
      phone: p.phone, whatsapp: p.whatsapp, address: p.address, city, rating: p.rating, ratingCount: p.ratingCount, hours: p.hours,
      placeId: p.placeId || null, color: COLORS[Math.floor(Math.random() * COLORS.length)], price: Number(cfg.SITE_MONTHLY_PRICE || 39.9) || 39.9,
    },
  });
  return { site, created: true };
}

export async function createSiteManual(d: { name: string; category?: string; phone?: string; email?: string; address?: string; city?: string }) {
  const cfg = await getConfig();
  const copy = defaultCopy(d.name, d.category ?? "", d.city ?? "");
  const wa = String(d.phone ?? "").replace(/\D/g, "");
  return prisma.siteClient.create({
    data: {
      organizationId: currentOrgId(), slug: await uniqueSlug(d.name), name: d.name, category: d.category ?? "", description: copy.description, services: copy.services,
      phone: d.phone ?? "", whatsapp: wa && !wa.startsWith("55") ? `55${wa}` : wa, email: d.email ?? "", address: d.address ?? "", city: d.city ?? "",
      price: Number(cfg.SITE_MONTHLY_PRICE || 39.9) || 39.9,
    },
  });
}

// Assinatura mensal no Asaas (Pix, cartão ou boleto) e link da 1ª cobrança
export async function createSiteSubscription(siteId: string, d: { document?: string; email?: string } = {}) {
  const site = await prisma.siteClient.findUniqueOrThrow({ where: { id: siteId } });
  const document = String(d.document ?? site.document ?? "").replace(/\D/g, "");
  const email = String(d.email ?? site.email ?? "").trim().toLowerCase();
  if (document.length !== 11 && document.length !== 14) throw new Error("Informe o CPF (11 dígitos) ou CNPJ (14 dígitos) do cliente.");
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Informe um e-mail válido do cliente.");
  if (site.asaasSubscriptionId && site.invoiceUrl && site.status !== "overdue") return { invoiceUrl: site.invoiceUrl, site };
  const customer = await findOrCreateCustomer({ name: site.name, cpfCnpj: document, email, mobilePhone: site.whatsapp.replace(/^55/, "") });
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const sub: any = await createSubscription({ customerId: customer.id, billingType: "UNDEFINED", value: site.price || 39.9, cycle: "MONTHLY", nextDueDate: today, description: "Assinatura Mensal - Site Profissional + Hospedagem" });
  let invoiceUrl: string | null = null;
  for (let i = 0; i < 3 && !invoiceUrl; i++) {
    const pays = await subscriptionPayments(sub.id).catch(() => []);
    invoiceUrl = pays[0]?.invoiceUrl ?? null;
    if (!invoiceUrl) await new Promise((r) => setTimeout(r, 800));
  }
  const updated = await prisma.siteClient.update({
    where: { id: site.id },
    data: { document, email, asaasCustomerId: customer.id, asaasSubscriptionId: sub.id, invoiceUrl, status: site.status === "active" ? "active" : "pending" },
  });
  return { invoiceUrl, site: updated };
}

export function siteWhatsappMessage(site: { name: string; city: string; rating: number | null; slug: string; price: number }) {
  const first = site.name.split(" ")[0];
  return `Olá ${first}! Tudo bem? Encontrei o perfil da sua empresa no Google Meu Negócio${site.city ? ` aqui em ${site.city}` : ""}${site.rating ? ` (parabéns pela nota de ${site.rating.toLocaleString("pt-BR")} estrelas!)` : ""}, mas vi que no botão 'Site' do Google vocês ainda não têm nenhum link — e muita gente acaba fechando com o concorrente por não encontrar um site antes de chamar. Para mostrar na prática como fica, já criamos e colocamos no ar uma página profissional para vocês: ${siteUrl(site.slug)}. Dá uma olhada! Se quiser atualizar qualquer dado que não estava no Google, me avisa. Para manter ele ativo no ar com hospedagem e botão de pagamento direto para seus clientes, custa só R$ ${site.price.toFixed(2).replace(".", ",")}/mês. Quer que eu já te mande o link de ativação?`;
}
