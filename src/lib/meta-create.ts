// Gestor de Tráfego IA: o usuário escreve o pedido, a IA monta o plano da campanha (objetivo, público,
// verba, textos e imagem) e o painel cria tudo na Meta PAUSADO. Só vai ao ar quando o usuário clica em Publicar.
import { generateJSON, generateImage } from "./ai";
import { metaGraph, metaPost, metaTokenForAccount } from "./meta-ads";
import { appUrl, getConfig, saveSettings } from "./settings";
import { prisma } from "./db";
import { currentOrgId } from "./context";

export type Objetivo = "mensagens" | "trafego" | "leads";
export type AdPlan = {
  nome_campanha: string;
  objetivo: Objetivo;
  destino_mensagens?: "whatsapp" | "messenger" | "instagram";
  link?: string;
  whatsapp?: string;
  site?: string;
  orcamento_diario: number;
  publico: { cidades: string[]; estados: string[]; pais: string; raio_km: number; idade_min: number; idade_max: number; generos: "todos" | "mulheres" | "homens"; interesses: string[] };
  anuncios: { nome: string; texto_principal: string; titulo: string; descricao: string; prompt_imagem: string; imagem?: string }[];
  observacoes?: string;
};

const SYSTEM = `Você é um gestor de tráfego sênior de Meta Ads no Brasil. Transforme o pedido do usuário em um plano de campanha pronto para criar pela API.
Regras:
- whatsapp: número do WhatsApp com DDD, se o usuário informar; site: endereço do site, se informar.
- objetivo: "mensagens" (conversas no WhatsApp, Messenger ou Instagram Direct; o mais comum para negócios locais), "trafego" (cliques para um site ou link) ou "leads" (formulário de cadastro dentro do Facebook/Instagram).
- orcamento_diario em reais (número). Se o usuário não disser, use 30.
- publico: cidades e estados brasileiros por nome; raio_km entre 10 e 80 para negócio local (0 se for o estado ou o país todo); idade entre 18 e 65; generos "todos", "mulheres" ou "homens"; até 6 interesses simples em português que existam na Meta (ex.: "Estética", "Cuidados com a pele", "Academia").
- anuncios: 2 ou 3 variações. texto_principal com gancho forte, benefício, prova e chamada (até 400 caracteres, pode ter emojis com moderação); titulo até 40 caracteres; descricao até 30 caracteres; prompt_imagem descrevendo uma foto realista para o criativo, sem texto escrito na imagem e sem marcas.
- Não prometa resultados garantidos nem use afirmações proibidas pela Meta (ex.: "você está acima do peso?").
Devolva APENAS o JSON com: nome_campanha, objetivo, destino_mensagens (se objetivo for mensagens), link (se trafego), whatsapp, site, orcamento_diario, publico {cidades, estados, pais ("BR"), raio_km, idade_min, idade_max, generos, interesses}, anuncios [{nome, texto_principal, titulo, descricao, prompt_imagem}], observacoes (dicas curtas para o usuário).`;

export async function planCampaign(command: string): Promise<AdPlan> {
  const cfg = await getConfig();
  const ctx = [cfg.BUSINESS_NAME && `Empresa: ${cfg.BUSINESS_NAME}`, cfg.BUSINESS_DESCRIPTION && `Sobre: ${cfg.BUSINESS_DESCRIPTION}`].filter(Boolean).join("\n");
  const p = await generateJSON<AdPlan>({ system: SYSTEM, prompt: `${ctx ? `${ctx}\n\n` : ""}PEDIDO:\n${command}`, temperature: 0.5 });
  return sanitize(p);
}

function sanitize(p: Partial<AdPlan>): AdPlan {
  const pub = (p.publico ?? {}) as Partial<AdPlan["publico"]>;
  const arr = (v: unknown) => (Array.isArray(v) ? v.map(String).map((x) => x.trim()).filter(Boolean) : []);
  const obj: Objetivo = p.objetivo === "trafego" || p.objetivo === "leads" ? p.objetivo : "mensagens";
  return {
    nome_campanha: String(p.nome_campanha || "Campanha criada pela IA").slice(0, 100),
    objetivo: obj,
    destino_mensagens: obj === "mensagens" ? (p.destino_mensagens === "messenger" || p.destino_mensagens === "instagram" ? p.destino_mensagens : "whatsapp") : undefined,
    link: p.link ? String(p.link) : undefined,
    whatsapp: p.whatsapp ? String(p.whatsapp).replace(/\D/g, "").slice(0, 15) : undefined,
    site: p.site ? String(p.site).slice(0, 300) : undefined,
    orcamento_diario: Math.max(6, Math.min(5000, Number(p.orcamento_diario) || 30)),
    publico: {
      cidades: arr(pub.cidades).slice(0, 10), estados: arr(pub.estados).slice(0, 10), pais: "BR",
      raio_km: Math.max(0, Math.min(80, Number(pub.raio_km) || 0)),
      idade_min: Math.max(18, Math.min(65, Number(pub.idade_min) || 18)), idade_max: Math.max(18, Math.min(65, Number(pub.idade_max) || 65)),
      generos: pub.generos === "mulheres" || pub.generos === "homens" ? pub.generos : "todos",
      interesses: arr(pub.interesses).slice(0, 8),
    },
    anuncios: (Array.isArray(p.anuncios) ? p.anuncios : []).slice(0, 3).map((a, i) => ({
      nome: String(a?.nome || `Anúncio ${i + 1}`).slice(0, 80), texto_principal: String(a?.texto_principal || "").slice(0, 1500),
      titulo: String(a?.titulo || "").slice(0, 60), descricao: String(a?.descricao || "").slice(0, 60), prompt_imagem: String(a?.prompt_imagem || "").slice(0, 800),
      // imagem pronta (enviada pelo usuário ou gerada antes): data URL base64
      imagem: typeof a?.imagem === "string" && /^data:image\/(png|jpe?g|webp);base64,/.test(a.imagem) && a.imagem.length < 12_000_000 ? a.imagem : undefined,
    })).filter((a) => a.texto_principal),
    observacoes: p.observacoes ? String(p.observacoes).slice(0, 1500) : undefined,
  };
}

// Gera a imagem do criativo e devolve como data URL (para mostrar antes de criar)
export async function adImage(prompt: string): Promise<string> {
  if (!prompt.trim()) throw new Error("Descreva a imagem que a IA vai criar.");
  try {
    const img = await generateImage(`Foto realista e profissional para anúncio, sem texto escrito, sem logotipos. ${prompt}`);
    return `data:${img.mimeType || "image/png"};base64,${img.base64}`;
  } catch (e) {
    throw new Error(`A IA não conseguiu criar a imagem: ${e instanceof Error ? e.message : e}. Envie uma imagem sua no anúncio ou confira a chave de imagens em Configurações → IA.`);
  }
}

// Reserva final: se nenhuma IA de imagem funcionar, monta um criativo com a foto da Página sobre um fundo
// degradê (sem texto, para não depender de fontes no servidor). Assim a campanha sempre é criada.
async function pageCard(page: { id: string; access_token?: string }, token: string): Promise<string> {
  const sharp = (await import("sharp")).default;
  const W = 1080;
  const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b3d91"/><stop offset="0.55" stop-color="#1287c7"/><stop offset="1" stop-color="#19c37d"/></linearGradient><radialGradient id="r" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="#ffffff" stop-opacity="0.22"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs><rect width="${W}" height="${W}" fill="url(#g)"/><rect width="${W}" height="${W}" fill="url(#r)"/><circle cx="${W / 2}" cy="${W / 2}" r="330" fill="#ffffff" fill-opacity="0.95"/></svg>`);
  const layers: { input: Buffer; top: number; left: number }[] = [];
  try {
    const pic = await metaGraph<{ data?: { url?: string } }>(`${page.id}/picture`, { width: "640", height: "640", redirect: "false" }, page.access_token || token);
    if (pic.data?.url) {
      const raw = Buffer.from(await (await fetch(pic.data.url)).arrayBuffer());
      const S = 600;
      const mask = Buffer.from(`<svg width="${S}" height="${S}"><circle cx="${S / 2}" cy="${S / 2}" r="${S / 2}" fill="#fff"/></svg>`);
      const round = await sharp(raw).resize(S, S, { fit: "cover" }).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
      layers.push({ input: round, top: (W - S) / 2, left: (W - S) / 2 });
    }
  } catch { /* sem foto da Página: fica só o fundo */ }
  const png = await sharp(bg).composite(layers).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

// Botão "Gerar imagem agora": tenta a IA; se não der, devolve o criativo com a foto da Página e explica
export async function adImagePreview(prompt: string): Promise<{ image: string; note?: string }> {
  try { return { image: await adImage(prompt) }; } catch (e) {
    const cfg = await getConfig();
    if (!cfg.META_ADS_ACCOUNT_ID) throw e;
    const token = await metaTokenForAccount(cfg.META_ADS_ACCOUNT_ID);
    const page = await pickPage(token);
    return { image: await pageCard(page, token), note: "A IA de imagens não está disponível na sua chave agora, então usei a foto da sua Página como imagem. Você pode trocar por uma foto sua em \"Enviar minha imagem\"." };
  }
}

// ---------- Criação na Meta (tudo PAUSADO) ----------
type Page = { id: string; name: string; access_token?: string; instagram_business_account?: { id: string } };

async function pickPage(token: string, pageId?: string): Promise<Page> {
  const j = await metaGraph<{ data: Page[] }>("me/accounts", { fields: "id,name,access_token,instagram_business_account{id}", limit: "100" }, token);
  const pages = j.data ?? [];
  const cfg = await getConfig();
  const p = pages.find((x) => x.id === (pageId || cfg.FB_PAGE_ID)) ?? pages[0];
  if (!p) throw new Error("Nenhuma Página do Facebook encontrada nesta conexão. O anúncio precisa sair em nome de uma Página.");
  return p;
}

async function geo(token: string, pub: AdPlan["publico"]) {
  const cities: { key: string; radius?: number; distance_unit?: string }[] = [];
  const regions: { key: string }[] = [];
  for (const c of pub.cidades) {
    const r = await metaGraph<{ data: { key: string; name: string; country_code: string; type: string }[] }>("search", { type: "adgeolocation", q: c, location_types: JSON.stringify(["city"]), country_code: "BR", limit: "1" }, token).catch(() => ({ data: [] }));
    const hit = r.data?.[0];
    if (hit) cities.push(pub.raio_km ? { key: hit.key, radius: Math.max(17, pub.raio_km), distance_unit: "kilometer" } : { key: hit.key });
  }
  for (const e of pub.estados) {
    const r = await metaGraph<{ data: { key: string }[] }>("search", { type: "adgeolocation", q: e, location_types: JSON.stringify(["region"]), country_code: "BR", limit: "1" }, token).catch(() => ({ data: [] }));
    if (r.data?.[0]) regions.push({ key: r.data[0].key });
  }
  if (!cities.length && !regions.length) return { countries: ["BR"] };
  return { ...(cities.length ? { cities } : {}), ...(regions.length ? { regions } : {}) };
}

async function interests(token: string, list: string[]) {
  const out: { id: string; name: string }[] = [];
  for (const q of list) {
    const r = await metaGraph<{ data: { id: string; name: string }[] }>("search", { type: "adinterest", q, limit: "1", locale: "pt_BR" }, token).catch(() => ({ data: [] }));
    if (r.data?.[0] && !out.some((x) => x.id === r.data[0].id)) out.push({ id: r.data[0].id, name: r.data[0].name });
  }
  return out;
}

export type Draft = { id: string; at: string; account: string; name: string; objective: Objetivo; budget: number; campaignId: string; adsetId: string; adIds: string[]; status: "PAUSED" | "ACTIVE"; preview?: string };

async function drafts(): Promise<Draft[]> {
  try { const v = JSON.parse((await getConfig()).META_ADS_DRAFTS || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
async function saveDrafts(list: Draft[]) { await saveSettings({ META_ADS_DRAFTS: JSON.stringify(list.slice(0, 100)) }); }
export const listDrafts = drafts;

export async function createCampaign(plan0: AdPlan, req?: Request) {
  const plan = sanitize(plan0);
  if (!plan.anuncios.length) throw new Error("O plano não tem anúncios.");
  const cfg = await getConfig();
  const act = cfg.META_ADS_ACCOUNT_ID;
  if (!act) throw new Error("Escolha a conta de anúncios em Tráfego Pago.");
  const token = await metaTokenForAccount(act);
  const page = await pickPage(token);
  const conn = await prisma.waConnection.findFirst({ where: { organizationId: currentOrgId(), phone: { not: "" } }, select: { phone: true } }).catch(() => null);
  let wa = String(plan.whatsapp || conn?.phone || "").replace(/\D/g, "");
  if (wa && wa.length <= 11) wa = `55${wa}`;
  const site = plan.site || "";

  // 0) Imagens primeiro: se alguma falhar, nada é criado na Meta
  const hashes: { hash: string; url?: string }[] = [];
  for (const [i, a] of plan.anuncios.entries()) {
    const data = a.imagem || (await adImage(a.prompt_imagem).catch(() => pageCard(page, token)));
    const b64 = data.split(",")[1] ?? "";
    try {
      const up = await metaPost<{ images: Record<string, { hash: string; url?: string }> }>(`${act}/adimages`, { bytes: b64 }, token);
      const first = Object.values(up.images ?? {})[0];
      if (!first?.hash) throw new Error("a Meta não devolveu a imagem");
      hashes.push(first);
    } catch (e) {
      throw new Error(`Anúncio ${i + 1}: a Meta recusou a imagem (${e instanceof Error ? e.message : e}).`);
    }
  }

  // 1) Campanha (pausada)
  const OBJ = { mensagens: "OUTCOME_ENGAGEMENT", trafego: "OUTCOME_TRAFFIC", leads: "OUTCOME_LEADS" } as const;
  const camp = await metaPost<{ id: string }>(`${act}/campaigns`, { name: plan.nome_campanha, objective: OBJ[plan.objetivo], status: "PAUSED", special_ad_categories: [], buying_type: "AUCTION", is_adset_budget_sharing_enabled: false }, token);

  try {
  // 2) Conjunto: público, verba e otimização
  const geo_locations = await geo(token, plan.publico);
  const ints = await interests(token, plan.publico.interesses);
  const targeting: Record<string, unknown> = {
    geo_locations, age_min: plan.publico.idade_min, age_max: plan.publico.idade_max,
    ...(plan.publico.generos === "mulheres" ? { genders: [2] } : plan.publico.generos === "homens" ? { genders: [1] } : {}),
    ...(ints.length ? { flexible_spec: [{ interests: ints }] } : {}),
    targeting_automation: { advantage_audience: 0 },
  };
  let adsetParams: Record<string, unknown> = { name: `${plan.nome_campanha} · Público`, campaign_id: camp.id, daily_budget: Math.round(plan.orcamento_diario * 100), billing_event: "IMPRESSIONS", bid_strategy: "LOWEST_COST_WITHOUT_CAP", targeting, status: "PAUSED" };
  let leadFormId = "";
  if (plan.objetivo === "mensagens") {
    const dest = plan.destino_mensagens === "messenger" ? "MESSENGER" : plan.destino_mensagens === "instagram" ? "INSTAGRAM_DIRECT" : "WHATSAPP";
    adsetParams = { ...adsetParams, optimization_goal: "CONVERSATIONS", destination_type: dest, promoted_object: { page_id: page.id } };
  } else if (plan.objetivo === "trafego") {
    adsetParams = { ...adsetParams, optimization_goal: "LINK_CLICKS", destination_type: "WEBSITE" };
  } else {
    // Formulário de cadastro na própria Meta
    const ptok = page.access_token;
    if (!ptok) throw new Error("Não consegui acessar a Página para criar o formulário de cadastro. Reconecte e aceite as permissões da Página.");
    const form = await metaPost<{ id: string }>(`${page.id}/leadgen_forms`, {
      name: `${plan.nome_campanha} · Formulário`, locale: "pt_BR",
      questions: [{ type: "FULL_NAME" }, { type: "PHONE" }, { type: "EMAIL" }],
      privacy_policy: { url: site || `${appUrl(req)}/privacidade`, link_text: "Política de Privacidade" },
      follow_up_action_url: site || `${appUrl(req)}/privacidade`,
    }, ptok);
    leadFormId = form.id;
    adsetParams = { ...adsetParams, optimization_goal: "LEAD_GENERATION", destination_type: "ON_AD", promoted_object: { page_id: page.id } };
  }
  const adset = await metaPost<{ id: string }>(`${act}/adsets`, adsetParams, token);

  // 3) Criativos (imagem gerada pela IA) e anúncios, todos pausados
  const adIds: string[] = [];
  const link = plan.objetivo === "trafego" ? (plan.link || site || (wa ? `https://wa.me/${wa}` : "")) : (wa ? `https://wa.me/${wa}` : `https://www.facebook.com/${page.id}`);
  if (plan.objetivo === "trafego" && !link) throw new Error("Informe o link de destino (site ou WhatsApp) no plano.");
  const firstPreview = hashes[0]?.url ?? "";
  for (const [i, a] of plan.anuncios.entries()) {
    const image_hash = hashes[i].hash;
    const cta = plan.objetivo === "mensagens"
      ? (plan.destino_mensagens === "whatsapp" || !plan.destino_mensagens ? { type: "WHATSAPP_MESSAGE", value: { app_destination: "WHATSAPP" } } : { type: "MESSAGE_PAGE", value: { app_destination: plan.destino_mensagens === "instagram" ? "INSTAGRAM_DIRECT" : "MESSENGER" } })
      : plan.objetivo === "leads" ? { type: "SIGN_UP", value: { lead_gen_form_id: leadFormId } } : { type: "LEARN_MORE", value: { link } };
    const creative = await metaPost<{ id: string }>(`${act}/adcreatives`, {
      name: a.nome,
      object_story_spec: {
        page_id: page.id, ...(page.instagram_business_account ? { instagram_user_id: page.instagram_business_account.id } : {}),
        link_data: { message: a.texto_principal, name: a.titulo, description: a.descricao, link: plan.objetivo === "leads" ? `https://www.facebook.com/${page.id}` : link, image_hash, call_to_action: cta },
      },
    }, token);
    const ad = await metaPost<{ id: string }>(`${act}/ads`, { name: a.nome, adset_id: adset.id, creative: { creative_id: creative.id }, status: "PAUSED" }, token);
    adIds.push(ad.id);
  }

  const d: Draft = { id: camp.id, at: new Date().toISOString(), account: act, name: plan.nome_campanha, objective: plan.objetivo, budget: plan.orcamento_diario, campaignId: camp.id, adsetId: adset.id, adIds, status: "PAUSED", preview: firstPreview };
  await saveDrafts([d, ...(await drafts())]);
  return d;
  } catch (e) {
    // Não deixa campanha pela metade na conta do cliente
    await metaPost(camp.id, { status: "DELETED" }, token).catch(() => {});
    throw e;
  }
}

// "Pode publicar": ativa campanha, conjunto e anúncios
export async function publishCampaign(campaignId: string, active = true) {
  const list = await drafts();
  const d = list.find((x) => x.campaignId === campaignId);
  if (!d) throw new Error("Campanha não encontrada entre as criadas pela IA.");
  const token = await metaTokenForAccount(d.account);
  const status = active ? "ACTIVE" : "PAUSED";
  for (const id of d.adIds) await metaPost(`${id}`, { status }, token);
  await metaPost(`${d.adsetId}`, { status }, token);
  await metaPost(`${d.campaignId}`, { status }, token);
  d.status = status;
  await saveDrafts(list);
  return d;
}
