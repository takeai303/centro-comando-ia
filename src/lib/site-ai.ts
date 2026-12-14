// Gerador de Sites com IA (gpt-4o-mini): textos, serviços com preço, depoimento, horários e paleta por nicho.
// Funciona sem OpenAI (usa a biblioteca de nichos) e sem Google Places.
import { prisma } from "./db";
import { getConfig } from "./settings";
import { openaiImageModels } from "./ai";
import { currentOrgId } from "./context";
import { NICHE_BY_ID, guessNiche, type Niche } from "./site-niches";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type SiteService = { name: string; description: string; price: string };
export type SiteContent = {
  headline: string; subtitle: string; about: string; cta: string; contactName: string;
  services: SiteService[]; testimonials: { name: string; text: string }[]; highlights: string[];
  faq: { q: string; a: string }[]; palette: { primary: string; secondary: string; accent: string };
  showTestimonials: boolean; // só exibe depoimentos quando o dono confirmar que são reais
  offer: { title: string; subtitle: string; price: string; oldPrice: string; benefits: string[]; bonus: string[]; guarantee: string; cta: string; checkoutUrl: string };
};

const HEX = /^#[0-9a-f]{6}$/i;
const str = (v: unknown, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const arr = <T,>(v: unknown, map: (x: any) => T | null, max = 8): T[] => (Array.isArray(v) ? v.map(map).filter((x): x is T => x !== null).slice(0, max) : []);

export function nicheOf(id: string, category = ""): Niche {
  return NICHE_BY_ID[id] ?? guessNiche(category || id);
}

export function defaultContent(niche: Niche, name: string, city = ""): SiteContent {
  return {
    headline: niche.headline, subtitle: niche.subtitle,
    about: niche.id === "outro"
      ? `A ${name} atende${city ? ` em ${city}` : ""} com qualidade, preço justo e o cuidado que você merece. Fale com a gente pelo WhatsApp e tire suas dúvidas na hora!`
      : `${name} é referência em ${niche.label.toLowerCase().replace(/ e .*$/, "")}${city ? ` em ${city}` : ""}. Atendimento de qualidade, preço justo e o cuidado que você merece. Fale com a gente pelo WhatsApp!`,
    cta: niche.cta, contactName: "", showTestimonials: false,
    services: niche.services, testimonials: [niche.testimonial], highlights: niche.highlights,
    faq: [
      { q: "Como faço para agendar?", a: "É só clicar no botão do WhatsApp e falar com a gente. Respondemos rapidinho!" },
      { q: "Quais as formas de pagamento?", a: "Pix, cartão de crédito e débito." },
    ],
    palette: niche.palette,
    offer: {
      title: niche.services[0]?.name ?? name, subtitle: niche.subtitle, price: niche.services[0]?.price ?? "", oldPrice: "",
      benefits: niche.highlights.concat(niche.services.slice(1, 3).map((s) => s.name)), bonus: [], guarantee: "Satisfação garantida ou seu dinheiro de volta em até 7 dias.", cta: "Quero aproveitar agora", checkoutUrl: "",
    },
  };
}

// Normaliza o que vier da IA (ou do editor) mantendo o padrão quando um campo vier vazio
export function sanitizeContent(raw: any, base: SiteContent): SiteContent {
  const r = raw && typeof raw === "object" ? raw : {};
  const services = arr(r.services, (x) => (x && str(x.name, 80) ? { name: str(x.name, 80), description: str(x.description, 200), price: str(x.price, 40) } : null), 8);
  const testimonials = arr(r.testimonials, (x) => (x && str(x.text, 400) ? { name: str(x.name, 60) || "Cliente", text: str(x.text, 400) } : null), 4);
  const faq = arr(r.faq, (x) => (x && str(x.q, 160) ? { q: str(x.q, 160), a: str(x.a, 400) } : null), 6);
  const p = r.palette ?? {};
  const o = r.offer ?? {};
  return {
    headline: str(r.headline, 120) || base.headline, subtitle: str(r.subtitle, 260) || base.subtitle, about: str(r.about, 800) || base.about,
    cta: str(r.cta, 40) || base.cta, contactName: r.contactName !== undefined ? str(r.contactName, 60) : base.contactName,
    showTestimonials: typeof r.showTestimonials === "boolean" ? r.showTestimonials : base.showTestimonials,
    services: services.length ? services : base.services, testimonials: testimonials.length ? testimonials : base.testimonials,
    highlights: arr(r.highlights, (x) => str(x, 80) || null, 6).length ? arr(r.highlights, (x) => str(x, 80) || null, 6) : base.highlights,
    faq: faq.length ? faq : base.faq,
    palette: {
      primary: HEX.test(p.primary) ? p.primary : base.palette.primary,
      secondary: HEX.test(p.secondary) ? p.secondary : base.palette.secondary,
      accent: HEX.test(p.accent) ? p.accent : base.palette.accent,
    },
    offer: {
      title: str(o.title, 120) || base.offer.title, subtitle: str(o.subtitle, 260) || base.offer.subtitle, price: o.price !== undefined ? str(o.price, 40) : base.offer.price,
      oldPrice: o.oldPrice !== undefined ? str(o.oldPrice, 40) : base.offer.oldPrice,
      benefits: arr(o.benefits, (x) => str(x, 140) || null, 8).length ? arr(o.benefits, (x) => str(x, 140) || null, 8) : base.offer.benefits,
      bonus: Array.isArray(o.bonus) ? arr(o.bonus, (x) => str(x, 140) || null, 5) : base.offer.bonus,
      guarantee: str(o.guarantee, 300) || base.offer.guarantee, cta: str(o.cta, 50) || base.offer.cta,
      checkoutUrl: o.checkoutUrl !== undefined ? str(o.checkoutUrl, 500) : base.offer.checkoutUrl,
    },
  };
}

// Conteúdo salvo no banco → completo (sites antigos têm só description/services)
export function contentOf(site: { content: unknown; niche: string; category: string; name: string; city: string; description: string; services: unknown; color: string }): SiteContent {
  const niche = nicheOf(site.niche, site.category);
  const base = defaultContent(niche, site.name, site.city);
  const legacy = Array.isArray(site.services) && (site.services as unknown[]).length && typeof (site.services as unknown[])[0] === "string"
    ? (site.services as string[]).map((name) => ({ name, description: "", price: "" })) : null;
  if (site.description) base.about = site.description;
  if (legacy) base.services = legacy;
  const c = sanitizeContent(site.content, base);
  if (HEX.test(site.color)) c.palette.primary = site.color;
  return c;
}

async function openaiJSON(system: string, user: string, temperature = 0.8) {
  const cfg = await getConfig();
  if (!cfg.OPENAI_API_KEY) return null;
  const res = await fetch(`${process.env.DRB_TEST_OPENAI_URL || "https://api.openai.com"}/v1/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-4o-mini", temperature, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
    signal: AbortSignal.timeout(22000),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`ChatGPT: ${data.error?.message ?? res.statusText}`);
  const txt = data.choices?.[0]?.message?.content ?? "{}";
  try { return JSON.parse(txt); } catch { const m = txt.match(/\{[\s\S]*\}/); return m ? JSON.parse(m[0]) : null; }
}

const SCHEMA = `{"headline":"até 8 palavras, persuasiva","subtitle":"1 frase","about":"2 a 3 frases sobre a empresa","cta":"texto do botão (ex.: Agendar no WhatsApp)",
"services":[{"name":"","description":"1 frase","price":"preço sugerido em reais (ex.: R$ 45) ou 'Agendar' / 'Sob avaliação'"}],
"testimonials":[{"name":"nome e inicial","text":"depoimento realista e específico"}],"highlights":["3 diferenciais curtos"],
"faq":[{"q":"","a":""}],"palette":{"primary":"#hex","secondary":"#hex escuro","accent":"#hex claro"},
"offer":{"title":"oferta principal","subtitle":"","price":"R$ ...","oldPrice":"R$ ... (preço de-por, opcional)","benefits":["4 a 6 benefícios"],"bonus":["bônus opcionais"],"guarantee":"garantia","cta":"texto do botão de compra"}}`;

export async function generateSiteContent(d: { niche: Niche; name: string; city?: string; info?: string; format?: string }): Promise<{ content: SiteContent; ai: boolean }> {
  const base = defaultContent(d.niche, d.name, d.city);
  const out = await openaiJSON(
    `Você é redator e designer de uma agência premium de sites no Brasil. Crie o conteúdo de um site profissional em português do Brasil, persuasivo, natural e sem exageros, com preços realistas para o mercado brasileiro. Responda SOMENTE em JSON neste formato: ${SCHEMA}
Regras: 3 a 4 serviços; 2 depoimentos; 3 diferenciais; 3 perguntas no FAQ; paleta harmoniosa e adequada ao nicho (contraste bom para texto branco sobre a cor primária). Não invente endereço, telefone nem prêmios.`,
    `Empresa: ${d.name}\nRamo: ${d.niche.label}\nCidade: ${d.city || "não informada"}\nFormato: ${d.format === "bio" ? "Link na Bio do Instagram" : d.format === "vendas" ? "Página de vendas de uma oferta" : "Site institucional completo"}\nInformações do cliente (use com prioridade): ${d.info?.trim() || "nenhuma"}\nReferência do nicho (adapte, não copie): ${JSON.stringify({ headline: base.headline, services: base.services, palette: base.palette })}`,
  ).catch(() => null);
  if (!out) return { content: base, ai: false };
  return { content: sanitizeContent(out, base), ai: true };
}

// "Pedir alteração por IA": recebe o site atual e uma instrução, devolve o site atualizado
export async function aiEditSite(siteId: string, instruction: string) {
  if (!instruction.trim()) throw new Error("Escreva o que deseja alterar.");
  const site = await prisma.siteClient.findUniqueOrThrow({ where: { id: siteId } });
  const content = contentOf(site);
  const current = {
    name: site.name, category: site.category, whatsapp: site.whatsapp, address: site.address, city: site.city, instagram: site.instagram,
    hours: Array.isArray(site.hours) ? site.hours : [], format: site.format, paymentLink: site.paymentLink ?? "", ...content,
  };
  const out = await openaiJSON(
    `Você edita sites de clientes. Receba o JSON atual do site e a instrução do usuário. Aplique SOMENTE o que foi pedido (mantenha todo o resto igual) e devolva o JSON COMPLETO atualizado, com as mesmas chaves. Cores sempre em #hex de 6 dígitos (ex.: dourado = #c9a227). "format" pode ser "site", "bio" ou "vendas". Textos em português do Brasil.`,
    `JSON atual:\n${JSON.stringify(current)}\n\nInstrução: ${instruction.trim()}`, 0.4,
  );
  if (!out) throw new Error("Cadastre a OpenAI API Key em Configurações para usar a edição por IA.");
  const next = sanitizeContent(out, content);
  const data: Record<string, unknown> = { content: next, color: next.palette.primary };
  for (const k of ["name", "category", "address", "city", "instagram"] as const) if (typeof out[k] === "string" && out[k].trim()) data[k] = out[k].trim().slice(0, 200);
  if (typeof out.whatsapp === "string") { const w = out.whatsapp.replace(/\D/g, ""); if (w.length >= 10) data.whatsapp = w.startsWith("55") ? w : `55${w}`; }
  if (Array.isArray(out.hours)) data.hours = out.hours.map(String).filter(Boolean).slice(0, 7);
  if (["site", "bio", "vendas"].includes(out.format)) data.format = out.format;
  if (typeof out.paymentLink === "string") data.paymentLink = out.paymentLink.trim();
  data.description = next.about;
  data.services = next.services.map((s) => s.name);
  return prisma.siteClient.update({ where: { id: siteId }, data });
}

// Foto profissional gerada por IA: tenta Google Gemini (Nano Banana / Imagen) e depois os modelos de imagem da OpenAI
async function geminiPhoto(key: string, prompt: string, model: string, aspect = "16:9") {
  const base = "https://generativelanguage.googleapis.com/v1beta/models";
  const headers = { "x-goog-api-key": key, "Content-Type": "application/json" };
  if (model.startsWith("imagen")) {
    const res = await fetch(`${base}/${model}:predict`, { method: "POST", headers, body: JSON.stringify({ instances: [{ prompt }], parameters: { sampleCount: 1, aspectRatio: aspect } }), signal: AbortSignal.timeout(22000) });
    const d: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error?.message ?? res.statusText);
    const p = d.predictions?.[0];
    if (!p?.bytesBase64Encoded) throw new Error("sem imagem");
    return { b64: p.bytesBase64Encoded as string, mime: (p.mimeType as string) || "image/png" };
  }
  const res = await fetch(`${base}/${model}:generateContent`, {
    method: "POST", headers,
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: aspect } } }),
    signal: AbortSignal.timeout(22000),
  });
  const d: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error?.message ?? res.statusText);
  const part = (d.candidates?.[0]?.content?.parts ?? []).find((x: any) => x.inlineData?.data);
  if (!part) throw new Error("sem imagem");
  return { b64: part.inlineData.data as string, mime: (part.inlineData.mimeType as string) || "image/png" };
}

async function openaiPhoto(key: string, prompt: string, model: string, square = false) {
  try { return await openaiPhotoRaw(key, prompt, model, square, true); }
  catch (e) { if (/param|unknown|unrecognized|invalid value|quality|output_/i.test(String((e as Error).message))) return openaiPhotoRaw(key, prompt, model, square, false); throw e; }
}

async function openaiPhotoRaw(key: string, prompt: string, model: string, square: boolean, extras: boolean) {
  const res = await fetch(`${process.env.DRB_TEST_OPENAI_URL || "https://api.openai.com"}/v1/images/generations`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(model.startsWith("dall-e")
      ? { model, prompt, n: 1, size: square ? "1024x1024" : "1792x1024", response_format: "b64_json" }
      : extras ? { model, prompt, n: 1, size: square ? "1024x1024" : "1536x1024", quality: "low", output_format: "jpeg", output_compression: 82 } : { model, prompt, n: 1, size: square ? "1024x1024" : "1536x1024" }),
    signal: AbortSignal.timeout(22000),
  });
  const d: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error?.message ?? res.statusText);
  const b64 = d.data?.[0]?.b64_json;
  if (!b64) throw new Error("sem imagem");
  return { b64: b64 as string, mime: model.startsWith("dall-e") || !extras ? "image/png" : "image/jpeg" };
}

export async function generateSitePhoto(siteId: string, extra = "") {
  const cfg = await getConfig();
  if (!cfg.GEMINI_API_KEY && !cfg.OPENAI_API_KEY) throw new Error("Cadastre a chave do Google Gemini ou da OpenAI em Configurações → IA para gerar fotos.");
  const site = await prisma.siteClient.findUniqueOrThrow({ where: { id: siteId } });
  const niche = nicheOf(site.niche, site.category);
  const prompt = `Professional high-end commercial photograph for the website of a Brazilian business (${niche.label}, ${site.name}): ${extra.trim() || niche.photo}. Photorealistic, real people and real environment, natural light, shallow depth of field, premium advertising style, wide 16:9 composition, no text, no logos, no watermarks.`;
  const tries: [string, () => Promise<{ b64: string; mime: string }>][] = [];
  if (cfg.GEMINI_API_KEY) {
    const g = cfg.GEMINI_API_KEY.trim();
    const pref = cfg.GEMINI_IMAGE_MODEL?.trim();
    for (const m of [...new Set(["gemini-2.5-flash-image", pref, "imagen-4.0-fast-generate-001", "imagen-4.0-generate-001", "gemini-2.0-flash-preview-image-generation"].filter(Boolean) as string[])]) tries.push([`Gemini ${m}`, () => geminiPhoto(g, prompt, m)]);
  }
  if (cfg.OPENAI_API_KEY) {
    const k = cfg.OPENAI_API_KEY.trim();
    const pref = cfg.OPENAI_IMAGE_MODEL?.trim();
    for (const m of await openaiImageModels(k, pref && pref !== "gpt-image-1" ? pref : "")) tries.push([`OpenAI ${m}`, () => openaiPhoto(k, prompt, m)]);
  }
  const started = Date.now();
  const errors: string[] = [];
  for (const [label, run] of tries) {
    if (Date.now() - started > 21000) break;
    try {
      const img = await run();
      return addSiteImage(siteId, img.b64, img.mime, "gallery", `${label}: ${prompt}`);
    } catch (e) { errors.push(`${label}: ${(e as Error).message.slice(0, 120)}`); }
  }
  throw new Error(`Não foi possível gerar a foto. ${errors.slice(0, 3).join(" · ")}${cfg.GEMINI_API_KEY ? "" : " — Dica: cadastre a chave do Google Gemini (aistudio.google.com) em Configurações → IA."}`);
}

// Rosto realista para um Agente de IA (foto de perfil quadrada) — mesma cadeia de modelos Gemini → OpenAI
export async function generatePortrait(prompt: string) {
  const cfg = await getConfig();
  if (!cfg.GEMINI_API_KEY && !cfg.OPENAI_API_KEY) throw new Error("Cadastre a chave do Google Gemini ou da OpenAI em Configurações → IA para gerar o rosto.");
  const tries: [string, () => Promise<{ b64: string; mime: string }>][] = [];
  if (cfg.GEMINI_API_KEY) {
    const g = cfg.GEMINI_API_KEY.trim();
    const pref = cfg.GEMINI_IMAGE_MODEL?.trim();
    for (const m of [...new Set(["gemini-2.5-flash-image", pref, "imagen-4.0-fast-generate-001", "imagen-4.0-generate-001"].filter(Boolean) as string[])]) tries.push([`Gemini ${m}`, () => geminiPhoto(g, prompt, m, "1:1")]);
  }
  if (cfg.OPENAI_API_KEY) {
    const k = cfg.OPENAI_API_KEY.trim();
    const pref = cfg.OPENAI_IMAGE_MODEL?.trim();
    for (const m of await openaiImageModels(k, pref && pref !== "gpt-image-1" ? pref : "")) tries.push([`OpenAI ${m}`, () => openaiPhoto(k, prompt, m, true)]);
  }
  const started = Date.now();
  const errors: string[] = [];
  for (const [label, run] of tries) {
    if (Date.now() - started > 21000) break;
    try { return await run(); } catch (e) { errors.push(`${label}: ${(e as Error).message.slice(0, 120)}`); }
  }
  throw new Error(`Não foi possível gerar o rosto. ${errors.slice(0, 3).join(" · ")}`);
}

export async function addSiteImage(siteId: string, base64: string, mime: string, kind: "hero" | "gallery" | "logo", prompt = "upload") {
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(mime)) throw new Error("Formato de imagem inválido (use JPG, PNG ou WEBP).");
  if (base64.length > 7_000_000) throw new Error("Imagem muito grande (máx. ~5 MB).");
  const site = await prisma.siteClient.findUniqueOrThrow({ where: { id: siteId } });
  const img = await prisma.storedImage.create({ data: { organizationId: currentOrgId(), data: base64, mimeType: mime, prompt: `site:${siteId}:${prompt}`.slice(0, 900) } });
  const url = `/api/public/site-image/${img.id}`;
  if (kind === "logo") return prisma.siteClient.update({ where: { id: siteId }, data: { logoUrl: url } });
  const images = (Array.isArray(site.images) ? site.images : []) as string[];
  return prisma.siteClient.update({ where: { id: siteId }, data: { images: kind === "hero" ? [url, ...images] : [...images, url].slice(0, 12) } });
}
