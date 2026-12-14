import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { createSiteSubscription, siteSetup, siteUrl, siteWhatsappMessage, stepOneMessage, stepTwoMessage, ensureActivationLink, previewMessage, markContacted, sendPreview, dispatchSites } from "@/lib/sites";
import { sitePayUrl } from "@/lib/checkout";
import { aiEditSite, generateSitePhoto, generateSiteContent, addSiteImage, contentOf, sanitizeContent, nicheOf } from "@/lib/site-ai";
import { sendText } from "@/lib/whatsapp";
import { formatMonthly, isLightFormat } from "@/lib/site-niches";
import { getConfig } from "@/lib/settings";
import { removeSiteVideo, siteVideoStatus, startSiteVideo } from "@/lib/site-video";

export const maxDuration = 26;

type Action = "subscribe" | "whatsapp" | "send_invoice" | "step1" | "step2" | "step2_text" | "ai_edit" | "ai_regen" | "ai_photo" | "upload" | "preview_text" | "preview_send" | "mark_contacted" | "send_to" | "ai_video" | "ai_video_status" | "ai_video_remove";

const EDITABLE = ["name", "category", "description", "phone", "whatsapp", "email", "document", "address", "city", "color", "paymentLink", "status", "price", "niche", "format", "logoUrl", "instagram"] as const;

export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<Record<string, unknown>>(req);
  const data: Record<string, unknown> = {};
  for (const k of EDITABLE) if (b[k] !== undefined) data[k] = k === "price" ? Number(b[k]) || 79.9 : typeof b[k] === "string" ? String(b[k]).trim() : b[k];
  if (Array.isArray(b.services)) data.services = (b.services as unknown[]).map(String).filter(Boolean).slice(0, 12);
  if (Array.isArray(b.hours)) data.hours = (b.hours as unknown[]).map(String).filter(Boolean).slice(0, 7);
  if (Array.isArray(b.images)) data.images = (b.images as unknown[]).map(String).filter(Boolean).slice(0, 12);
  if (data.format !== undefined && !["site", "bio", "vendas"].includes(String(data.format))) delete data.format;
  // Trocou o formato e não mandou preço: aplica a mensalidade do formato (Página de Vendas R$ 47,00 · Link na Bio R$ 27,00)
  if (typeof data.format === "string" && b.price === undefined) {
    const cur = await prisma.siteClient.findUnique({ where: { id }, select: { format: true, price: true } });
    if (cur && cur.format !== data.format) data.price = formatMonthly(data.format as string, isLightFormat(cur.format) ? Number((await getConfig()).SITE_MONTHLY_PRICE || 79.9) || 79.9 : cur.price);
  }
  if (typeof data.instagram === "string") data.instagram = (data.instagram as string).replace(/^@/, "");
  if (b.content && typeof b.content === "object") {
    const site = await prisma.siteClient.findUniqueOrThrow({ where: { id } });
    const c = sanitizeContent(b.content, contentOf({ ...site, ...(data as object) } as typeof site));
    if (typeof data.color === "string" && /^#[0-9a-f]{6}$/i.test(data.color as string)) c.palette.primary = data.color as string;
    data.content = { ...((site.content ?? {}) as object), ...c }; // mantém dados internos (fotos, preço de criação, prospecção…)
    data.description = c.about;
    data.services = c.services.map((x) => x.name);
  }
  // Preço da criação (pagamento único) negociado com o cliente; 0 = só mensalidade
  // Visual do site: "" (premium para prévias; sites já ativos ficam no clássico), "premium" ou "classico"
  if (typeof b.layout === "string" && ["", "premium", "classico"].includes(b.layout)) {
    const site = await prisma.siteClient.findUniqueOrThrow({ where: { id } });
    const cur = (data.content ?? site.content ?? {}) as Record<string, unknown>;
    data.content = { ...cur, layout: b.layout };
  }
  if (b.setupPrice !== undefined) {
    const site = await prisma.siteClient.findUniqueOrThrow({ where: { id } });
    const cur = (data.content ?? site.content ?? {}) as Record<string, unknown>;
    data.content = { ...cur, setupPrice: Math.max(0, Math.round(Number(b.setupPrice) || 0)), setupManual: true };
  }
  if (typeof data.whatsapp === "string") { const w = (data.whatsapp as string).replace(/\D/g, ""); data.whatsapp = w && !w.startsWith("55") ? `55${w}` : w; }
  return prisma.siteClient.update({ where: { id }, data });
}, { module: "sites" });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  await prisma.siteClient.delete({ where: { id } });
  return { ok: true };
}, { module: "sites" });

// subscribe: gera a assinatura Asaas R$ 39,90 · whatsapp: envia a abordagem com o link do site
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ action: Action; document?: string; email?: string; text?: string; instruction?: string; prompt?: string; data?: string; mime?: string; kind?: "hero" | "gallery" | "logo"; info?: string; phone?: string; mode?: "preview" | "ai" }>(req);
  const site = await prisma.siteClient.findUniqueOrThrow({ where: { id } });
  if (b.action === "subscribe") return createSiteSubscription(id, { document: b.document, email: b.email });
  if (b.action === "ai_edit") return aiEditSite(id, b.instruction ?? "");
  if (b.action === "preview_text") return { text: previewMessage(site), wa: site.whatsapp ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(previewMessage(site))}` : null };
  if (b.action === "mark_contacted") return markContacted(id);
  if (b.action === "preview_send") return sendPreview(id, b.text);
  // Enviar para UM WhatsApp direto do editor: link da prévia agora, ou abordagem da IA (pergunta pelo dono)
  if (b.action === "send_to") {
    let w = String(b.phone ?? site.whatsapp ?? "").replace(/\D/g, "");
    if (w.length === 10 || w.length === 11) w = `55${w}`;
    if (w.length < 12) throw new Error("Informe o WhatsApp com DDD (ex.: 71 99999-9999).");
    if (w !== site.whatsapp) await prisma.siteClient.update({ where: { id }, data: { whatsapp: w } });
    if (b.mode === "ai") return dispatchSites({ siteIds: [id], funnel: "site", minDelay: 1, maxDelay: 5, resend: true, now: true });
    return sendPreview(id);
  }
  if (b.action === "ai_photo") return generateSitePhoto(id, b.prompt ?? "");
  if (b.action === "ai_video") return startSiteVideo(id, b.prompt ?? "");
  if (b.action === "ai_video_status") return siteVideoStatus(id);
  if (b.action === "ai_video_remove") return removeSiteVideo(id);
  if (b.action === "upload") return addSiteImage(id, String(b.data ?? "").replace(/^data:[^,]+,/, ""), b.mime ?? "image/jpeg", b.kind ?? "gallery");
  if (b.action === "ai_regen") {
    const cur = contentOf(site);
    const g = await generateSiteContent({ niche: nicheOf(site.niche, site.category), name: site.name, city: site.city, info: b.info, format: site.format });
    if (!g.ai) throw new Error("Cadastre a OpenAI API Key em Configurações para gerar os textos com IA.");
    const content = { ...g.content, contactName: cur.contactName, offer: { ...g.content.offer, checkoutUrl: cur.offer.checkoutUrl } };
    return prisma.siteClient.update({ where: { id }, data: { content, color: content.palette.primary, description: content.about, services: content.services.map((x) => x.name) } });
  }
  if (b.action === "step2_text") {
    const s2 = await ensureActivationLink(id);
    return { text: stepTwoMessage(s2), link: s2.asaasLinkUrl, url: siteUrl(s2.slug) };
  }
  if (b.action === "step1") {
    if (!site.whatsapp) throw new Error("Esta empresa não tem WhatsApp cadastrado.");
    await sendText(site.whatsapp, b.text?.trim() || stepOneMessage(site));
    return { ok: true };
  }
  if (b.action === "step2") {
    if (!site.whatsapp) throw new Error("Esta empresa não tem WhatsApp cadastrado.");
    const s2 = await ensureActivationLink(id);
    await sendText(site.whatsapp, stepTwoMessage(s2));
    return { ok: true, link: s2.asaasLinkUrl };
  }
  if (!site.whatsapp) throw new Error("Esta empresa não tem WhatsApp cadastrado.");
  if (b.action === "send_invoice") {
    await ensureActivationLink(id);
    await sendText(site.whatsapp, `Segue o link para ativar o seu site (${siteUrl(site.slug)}): ${(() => { const v = siteSetup(site); const m = `R$ ${site.price.toFixed(2).replace(".", ",")}`; return v ? `criação de R$ ${v.toFixed(2).replace(".", ",")} (pagamento único) + ${m}/mês de hospedagem a partir do mês que vem` : `${m}/mês`; })()} – Pix ou cartão:\n${sitePayUrl(site.id)}`);
    return { ok: true };
  }
  await sendText(site.whatsapp, b.text?.trim() || siteWhatsappMessage(site));
  return { ok: true };
}, { module: "sites" });
