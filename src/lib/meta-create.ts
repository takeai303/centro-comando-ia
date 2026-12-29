// Gestor de Tráfego IA: o usuário escreve o pedido, a IA monta o plano da campanha (objetivo, público,
// verba, textos e imagem) e o painel cria tudo na Meta PAUSADO. Só vai ao ar quando o usuário clica em Publicar.
import { generateJSON, generateImage } from "./ai";
import { metaDelete, metaGraph, metaPost, metaTokenForAccount } from "./meta-ads";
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
  anuncios: { nome: string; texto_principal: string; titulo: string; descricao: string; prompt_imagem: string; imagem?: string; video_url?: string }[];
  observacoes?: string;
  pagina_id?: string;
};

const SYSTEM = `Você é Rafael, gestor de tráfego sênior de Meta Ads no Brasil (mais de R$ 10 milhões gerenciados em negócios locais, e-commerce e infoprodutos). Transforme o pedido do usuário em um plano de campanha pronto para criar pela API, com as decisões que um especialista tomaria.
Regras de especialista:
- whatsapp: número do WhatsApp com DDD, se o usuário informar; site: endereço do site, se informar.
- objetivo: "mensagens" (conversas no WhatsApp, Messenger ou Instagram Direct; o melhor para negócios locais e serviços com atendimento), "trafego" (cliques para página de vendas, funil ou checkout) ou "leads" (formulário dentro do Facebook/Instagram, bom para B2B e orçamentos).
- orcamento_diario em reais (número). Se o usuário não disser: 30. Para teste, a verba diária deve permitir pelo menos 1 resultado por dia; avise nas observações se a verba for baixa demais para o objetivo.
- publico: negócio local = cidade com raio_km entre 5 e 30 (até 80 em cidade pequena) e idade/gênero do cliente real; venda online para o Brasil todo = público amplo (sem cidades, raio 0) e no máximo 3 interesses só se o nicho for muito específico, porque hoje a Meta encontra o comprador pelo criativo. Idade entre 18 e 65; generos "todos", "mulheres" ou "homens"; interesses simples em português que existam na Meta.
- anuncios: 3 variações com ângulos DIFERENTES (1: dor/problema, 2: desejo/resultado, 3: prova/identificação ou oferta). texto_principal: a 1ª linha é o gancho que para o scroll; depois benefício concreto, prova ou diferencial e uma chamada única (até 400 caracteres, emojis com moderação). titulo até 40 caracteres com o benefício; descricao até 30. prompt_imagem: foto realista e chamativa para o feed, que mostre o resultado, o produto em uso ou a pessoa do público, sem texto escrito e sem marcas.
- nome_campanha no padrão OBJETIVO_PÚBLICO_PRODUTO (ex.: MSG_Salvador_Clareamento).
- Políticas da Meta: não afirmar atributos pessoais do leitor ("você está acima do peso?"), não prometer resultados garantidos de renda, saúde ou corpo.
- observacoes: o que o dono deve acompanhar (ex.: analisar no dia 3 e no dia 7; pausar anúncio que gastar 2× o custo alvo sem resultado; escalar 20% a cada 48-72h o que estiver abaixo do alvo; trocar criativo quando a frequência passar de 3).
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
      // vídeo do anúncio: link público (enviado no painel, Reel da biblioteca ou link próprio)
      video_url: typeof a?.video_url === "string" && /^(https?:\/\/|\/)/.test(a.video_url) ? a.video_url.slice(0, 600) : undefined,
    })).filter((a) => a.texto_principal),
    observacoes: p.observacoes ? String(p.observacoes).slice(0, 1500) : undefined,
    pagina_id: p.pagina_id ? String(p.pagina_id).replace(/\D/g, "") : undefined,
  };
}

// Gera a imagem do criativo e devolve como data URL (para mostrar antes de criar)
export async function adImage(prompt: string): Promise<string> {
  if (!prompt.trim()) throw new Error("Descreva a imagem que a IA vai criar.");
  try {
    const img = await generateImage(`Foto realista e profissional para anúncio, sem texto escrito, sem logotipos. ${prompt}`);
    return `data:${img.mimeType || "image/png"};base64,${img.base64}`;
  } catch (e) {
    throw new Error(`A IA não conseguiu criar a imagem. Motivo: ${e instanceof Error ? e.message : e}`);
  }
}

// Páginas em que dá para anunciar com a conta escolhida (para o usuário escolher)
export async function adPages() {
  const cfg = await getConfig();
  if (!cfg.META_ADS_ACCOUNT_ID) return [];
  const token = await metaTokenForAccount(cfg.META_ADS_ACCOUNT_ID);
  const j = await metaGraph<{ data: Page[] }>("me/accounts", { fields: "id,name,tasks,instagram_business_account{username}", limit: "100" }, token);
  return (j.data ?? []).filter((x) => !x.tasks || x.tasks.includes("ADVERTISE")).map((x) => ({ id: x.id, name: x.name, ig: (x.instagram_business_account as { username?: string } | undefined)?.username ?? "", atual: x.id === cfg.FB_PAGE_ID }));
}

// Botão "Gerar imagem agora": tenta a IA; se não der, devolve o criativo com a foto da Página e explica
export async function adImagePreview(prompt: string): Promise<{ image: string; note?: string }> {
  return { image: await adImage(prompt) };
}

// ---------- Criação na Meta (tudo PAUSADO) ----------
type Page = { id: string; name: string; access_token?: string; tasks?: string[]; instagram_business_account?: { id: string } };

async function pickPage(token: string, pageId?: string): Promise<Page> {
  const j = await metaGraph<{ data: Page[] }>("me/accounts", { fields: "id,name,access_token,tasks,instagram_business_account{id}", limit: "100" }, token);
  const pages = j.data ?? [];
  const cfg = await getConfig();
  const canAd = (x: Page) => !x.tasks || x.tasks.includes("ADVERTISE");
  const p = pages.find((x) => x.id === (pageId || cfg.FB_PAGE_ID) && canAd(x)) ?? pages.find(canAd) ?? pages[0];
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

// Sobe o vídeo do anúncio na conta de anúncios (a Meta baixa pelo link) e espera ficar pronto
async function uploadAdVideo(act: string, token: string, url: string, name: string) {
  const abs = url.startsWith("http") ? url : `${appUrl()}${url}`;
  const up = await metaPost<{ id: string }>(`${act}/advideos`, { file_url: abs, name: name.slice(0, 80) }, token).catch((e) => { throw new Error(`a Meta recusou o vídeo (${e instanceof Error ? e.message : e})`); });
  const t0 = Date.now();
  while (Date.now() - t0 < 180_000) {
    const v = await metaGraph<{ status?: { video_status?: string; processing_phase?: { status?: string } }; picture?: string }>(up.id, { fields: "status,picture" }, token).catch(() => null);
    const st = v?.status?.video_status;
    if (st === "error") throw new Error("a Meta não conseguiu processar o vídeo (use MP4, até 4 GB, de preferência vertical 9:16 ou quadrado)");
    if (st === "ready") {
      const th = await metaGraph<{ data: { uri: string; is_preferred: boolean }[] }>(`${up.id}/thumbnails`, {}, token).catch(() => ({ data: [] as { uri: string; is_preferred: boolean }[] }));
      const thumb = th.data.find((x) => x.is_preferred)?.uri ?? th.data[0]?.uri ?? v?.picture ?? "";
      if (!thumb) throw new Error("a Meta não gerou a capa do vídeo, tente de novo");
      return { id: up.id, thumb };
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  throw new Error("o vídeo demorou demais para processar na Meta. Tente um vídeo menor ou crie de novo em alguns minutos");
}

export async function createCampaign(plan0: AdPlan, req?: Request) {
  await (await import("./beta")).assertNotBeta();
  const plan = sanitize(plan0);
  if (!plan.anuncios.length) throw new Error("O plano não tem anúncios.");
  const cfg = await getConfig();
  const act = cfg.META_ADS_ACCOUNT_ID;
  if (!act) throw new Error("Escolha a conta de anúncios em Tráfego Pago.");
  const token = await metaTokenForAccount(act);
  const page = await pickPage(token, plan.pagina_id);
  const conn = await prisma.waConnection.findFirst({ where: { organizationId: currentOrgId(), phone: { not: "" } }, select: { phone: true } }).catch(() => null);
  let wa = String(plan.whatsapp || conn?.phone || "").replace(/\D/g, "");
  if (wa && wa.length <= 11) wa = `55${wa}`;
  const site = plan.site || "";

  // 0) Vídeos e imagens primeiro: se algum falhar, nada é criado na Meta
  const hashes: { hash: string; url?: string }[] = [];
  const videos: ({ id: string; thumb: string } | null)[] = [];
  for (const [i, a] of plan.anuncios.entries()) {
    if (a.video_url) {
      videos.push(await uploadAdVideo(act, token, a.video_url, a.nome).catch((e) => { throw new Error(`Anúncio ${i + 1}: ${e instanceof Error ? e.message : e}`); }));
      hashes.push({ hash: "" });
      continue;
    }
    videos.push(null);
    const data = a.imagem || (await adImage(a.prompt_imagem).catch((e) => { throw new Error(`Anúncio ${i + 1}: ${e instanceof Error ? e.message : e}`); }));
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
  const adset = await metaPost<{ id: string }>(`${act}/adsets`, adsetParams, token).catch((e) => { throw new Error(`Etapa público/verba: ${e instanceof Error ? e.message : e}`); });

  // 3) Criativos (imagem gerada pela IA) e anúncios, todos pausados
  const adIds: string[] = [];
  const link = plan.objetivo === "trafego" ? (plan.link || site || (wa ? `https://wa.me/${wa}` : "")) : (wa ? `https://wa.me/${wa}` : `https://www.facebook.com/${page.id}`);
  if (plan.objetivo === "trafego" && !link) throw new Error("Informe o link de destino (site ou WhatsApp) no plano.");
  const firstPreview = hashes.find((h) => h.url)?.url ?? videos.find(Boolean)?.thumb ?? "";
  for (const [i, a] of plan.anuncios.entries()) {
    const image_hash = hashes[i].hash;
    const vid = videos[i];
    const cta = plan.objetivo === "mensagens"
      ? (plan.destino_mensagens === "whatsapp" || !plan.destino_mensagens ? { type: "WHATSAPP_MESSAGE", value: { app_destination: "WHATSAPP" } } : { type: "MESSAGE_PAGE", value: { app_destination: plan.destino_mensagens === "instagram" ? "INSTAGRAM_DIRECT" : "MESSENGER" } })
      : plan.objetivo === "leads" ? { type: "SIGN_UP", value: { lead_gen_form_id: leadFormId } } : { type: "LEARN_MORE", value: { link } };
    const spec = (withIg: boolean) => ({
      name: a.nome,
      object_story_spec: {
        page_id: page.id, ...(withIg && page.instagram_business_account ? { instagram_user_id: page.instagram_business_account.id } : {}),
        ...(vid
          ? { video_data: { video_id: vid.id, image_url: vid.thumb, title: a.titulo, message: a.texto_principal, link_description: a.descricao, call_to_action: cta } }
          : { link_data: { message: a.texto_principal, name: a.titulo, description: a.descricao, link: plan.objetivo === "leads" ? `https://www.facebook.com/${page.id}` : link, image_hash, call_to_action: cta } }),
      },
    });
    // Se a conta do Instagram não estiver liberada para esta conta de anúncios, cria só com a Página
    // (o anúncio continua aparecendo no Instagram usando a Página)
    // Tenta: com Instagram → só Página → com o token da Página (algumas contas só aceitam assim)
    const ptok = page.access_token;
    const creative = await metaPost<{ id: string }>(`${act}/adcreatives`, spec(true), token)
      .catch(async (e) => { if (!page.instagram_business_account || plan.destino_mensagens === "instagram") throw e; return metaPost<{ id: string }>(`${act}/adcreatives`, spec(false), token); })
      .catch(async (e) => { if (!ptok) throw e; return metaPost<{ id: string }>(`${act}/adcreatives`, spec(plan.destino_mensagens === "instagram"), ptok).catch(() => { throw e; }); }).catch(async (e) => {
      // Diagnóstico para saber exatamente o que falta liberar
      const perms = await metaGraph<{ data: { permission: string; status: string }[] }>("me/permissions", {}, token).then((r) => r.data.filter((x) => x.status === "granted").map((x) => x.permission)).catch(() => [] as string[]);
      const falta = ["pages_manage_ads", "pages_show_list", "ads_management", "business_management"].filter((x) => perms.length && !perms.includes(x));
      const dica = falta.length ? ` Faltou autorizar: ${falta.join(", ")}. Reconecte em Tráfego Pago e marque tudo.` : page.tasks && !page.tasks.includes("ADVERTISE") ? ` Seu usuário não tem a função "Anunciar" na Página ${page.name}.` : ` Permissões OK (${perms.length}); tarefas na Página: ${(page.tasks ?? []).join(", ") || "?"}. A conta de anúncios ${act} precisa ter permissão para anunciar pela Página ${page.name} (no Gerenciador de Negócios: Contas → Páginas → ${page.name} → Contas de anúncios conectadas).`;
      throw new Error(`Etapa criativo (Página ${page.name}): ${e instanceof Error ? e.message : e}.${dica}`);
    });
    const ad = await metaPost<{ id: string }>(`${act}/ads`, { name: a.nome, adset_id: adset.id, creative: { creative_id: creative.id }, status: "PAUSED" }, token).catch((e) => { throw new Error(`Etapa anúncio: ${e instanceof Error ? e.message : e}`); });
    adIds.push(ad.id);
  }

  const d: Draft = { id: camp.id, at: new Date().toISOString(), account: act, name: plan.nome_campanha, objective: plan.objetivo, budget: plan.orcamento_diario, campaignId: camp.id, adsetId: adset.id, adIds, status: "PAUSED", preview: firstPreview };
  await saveDrafts([d, ...(await drafts())]);
  return d;
  } catch (e) {
    // Não deixa campanha pela metade na conta do cliente
    await metaDelete(camp.id, token).catch(() => {});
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

// Apagar campanhas (a campanha apagada leva junto o conjunto e os anúncios dela)
export async function deleteCampaignById(campaignId: string) {
  const list = await drafts();
  const d = list.find((x) => x.campaignId === campaignId);
  const cfg = await getConfig();
  const token = await metaTokenForAccount(d?.account || cfg.META_ADS_ACCOUNT_ID);
  try { await metaDelete(campaignId, token); }
  catch (e) { if (!/does not exist|not exist|Unsupported|cannot be loaded|already been deleted/i.test((e as Error).message)) throw e; }
  await saveDrafts(list.filter((x) => x.campaignId !== campaignId));
  return { ok: true };
}

export async function deleteAllCreated() {
  const list = await drafts();
  let ok = 0; const fails: string[] = [];
  for (const d of list) {
    try { await deleteCampaignById(d.campaignId); ok++; }
    catch (e) { fails.push(`${d.name}: ${(e as Error).message}`); }
  }
  return { apagadas: ok, falhas: fails };
}

// Apaga TODAS as campanhas da conta de anúncios selecionada (inclusive as criadas no Gerenciador)
export async function deleteAllInAccount() {
  const cfg = await getConfig();
  const act = cfg.META_ADS_ACCOUNT_ID;
  if (!act) throw new Error("Escolha a conta de anúncios.");
  const token = await metaTokenForAccount(act);
  const r = await metaGraph<{ data: { id: string; name: string }[] }>(`${act}/campaigns`, { fields: "id,name", limit: "500" }, token);
  let ok = 0; const fails: string[] = [];
  for (const c of r.data ?? []) {
    try { await deleteCampaignById(c.id); ok++; } catch (e) { fails.push(`${c.name}: ${(e as Error).message}`); }
  }
  return { apagadas: ok, falhas: fails };
}
