// Missão do Time: o cliente escreve um objetivo ("quero vender um produto digital do zero") e o Atlas (Gerente do Time)
// escala os especialistas em etapas: o Radar garimpa oportunidades, Pedro cria o produto, a Vitrine gera o checkout,
// Lucas escreve a copy, Pedro monta a página, Bia faz os criativos, Rafael monta a campanha e o Thiago dá nota em tudo.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { prisma } from "./db";
import { currentOrgId, withOrg, withSystem } from "./context";
import { generateJSON, generateText, generateImage } from "./ai";
import { appUrl, getConfig } from "./settings";

export const STEPS = [
  { key: "radar", agent: "Nando · Espião de mercado + Thiago", title: "Garimpa as 3 melhores oportunidades" },
  { key: "produto", agent: "Pedro · Desenvolvedor Web", title: "Cria o produto" },
  { key: "vitrine", agent: "Vitrine", title: "Coloca o produto na vitrine com o seu checkout" },
  { key: "copy", agent: "Lucas · Copywriter", title: "Escreve a copy de vendas" },
  { key: "pagina", agent: "Pedro · Desenvolvedor Web", title: "Monta a página de vendas" },
  { key: "funil", agent: "Thiago · Estrategista", title: "Monta o funil completo (vendas, checkout, oferta extra e mais barata)" },
  { key: "criativos", agent: "Bia · Social Media", title: "Cria os criativos dos anúncios" },
  { key: "campanha", agent: "Rafael · Gestor de Tráfego", title: "Monta a campanha" },
  { key: "final", agent: "Thiago · Estrategista", title: "Revisa tudo e entrega" },
] as const;
// Etapas que param para o cliente aprovar ou pedir ajuste ("a aprovação é sua")
export const REVIEW = ["produto", "copy", "pagina", "funil", "criativos", "campanha"] as const;
type StepOut = { status: "done" | "error"; text?: string; video?: string; link?: string; links?: { label: string; url: string }[]; images?: string[]; preview?: string; nota?: number; motivo?: string; at?: string };
type Opp = { nome: string; formato: string; preco: number; publico: string; dor: string; promessa: string; por_que: string; nota: number; refs?: number[]; provas?: string[]; como_vender?: string };
export type Ref = { fonte: string; title: string; sub?: string; text?: string; price?: number; sold?: number; rating?: number; reviews?: number; days?: number; url?: string; img?: string; video?: string; images?: string[]; cta?: string; dest?: string; libUrl?: string; platforms?: string[]; variants?: number; pageAds?: number; pageTotal?: number; scale?: boolean; score?: number; heat?: string; sid?: string; idx?: number };
type Data = { checkoutUrl?: string; useInternal?: boolean; waitCheckout?: boolean; steps?: Record<string, StepOut>; opps?: Opp[]; chosen?: number; productId?: string; productUrl?: string; payUrl?: string; copy?: string; pageUrl?: string; funnelId?: string; funnelUrl?: string; review?: string; fb?: Record<string, string>; ads?: { titulo: string; texto: string; img?: string; story?: string }[]; campaignId?: string; budget?: number; live?: boolean; video?: string; gammaUrl?: string; refs?: Ref[]; doing?: string; mode?: "novo" | "existente"; coverId?: string; offers?: { up?: { name: string; price: number; description: string }; down?: { name: string; price: number; description: string } }; own?: { nome: string; preco: number; descricao: string; link?: string }; error?: string };

const business = (cfg: Record<string, string>) => [cfg.BUSINESS_NAME && `Empresa: ${cfg.BUSINESS_NAME}.`, cfg.BUSINESS_DESCRIPTION && `Sobre: ${cfg.BUSINESS_DESCRIPTION}`].filter(Boolean).join("\n");

export type OwnProduct = { productId?: string; nome?: string; preco?: number; descricao?: string; link?: string; checkout?: string };
export async function createMission(goal: string, own?: OwnProduct) {
  const { getProfile, profileReady } = await import("./business-profile");
  if (!profileReady(await getProfile())) throw new Error("Antes da primeira missão, responda as 5 perguntas do Thiago na Ficha do Negócio (logo acima).");
  if (goal.trim().length < 8) throw new Error("Conte o objetivo da missão (ex.: quero vender um produto digital de R$ 27 para donos de pet).");
  // Sem limite de missões: o time trabalha 2 por vez e as outras esperam na fila
  if (!own) return prisma.mission.create({ data: { organizationId: currentOrgId(), goal: goal.trim().slice(0, 1000), data: { mode: "novo" } } });
  // Produto que o cliente JÁ TEM: o time não cria produto, trabalha em cima do dele, do jeito que ele pediu
  const d: Data = { mode: "existente" };
  if (own.productId) {
    const p = await prisma.product.findFirst({ where: { id: own.productId } });
    if (!p) throw new Error("Produto da Vitrine não encontrado.");
    const { productPayUrl } = await import("./checkout");
    d.own = { nome: p.name, preco: p.price, descricao: [p.description, p.keywords].filter(Boolean).join("\n").slice(0, 3000), link: p.salesUrl || p.accessUrl || undefined };
    d.productId = p.id; d.payUrl = productPayUrl(p); d.productUrl = p.accessUrl || p.salesUrl || undefined;
  } else {
    if (!own.nome?.trim() || !own.descricao?.trim()) throw new Error("Conte o nome do seu produto e o que ele entrega.");
    d.own = { nome: own.nome.trim().slice(0, 120), preco: Number(own.preco) || 0, descricao: own.descricao.trim().slice(0, 3000), link: own.link?.trim() || undefined };
    d.productUrl = d.own.link;
    if (own.checkout?.trim()) d.checkoutUrl = own.checkout.trim();
  }
  return prisma.mission.create({ data: { organizationId: currentOrgId(), goal: goal.trim().slice(0, 1000), data: d as object } });
}
export const listMissions = () => prisma.mission.findMany({ orderBy: { createdAt: "desc" }, take: 20 });
export async function chooseOpportunity(id: string, index: number) {
  const m = await prisma.mission.findFirst({ where: { id } });
  if (!m || m.status !== "awaiting") throw new Error("Esta missão não está esperando escolha.");
  const d = m.data as Data;
  if (!d.opps?.[index]) throw new Error("Oportunidade não encontrada.");
  return prisma.mission.update({ where: { id }, data: { status: "queued", step: 1, data: { ...d, chosen: index } as object } });
}
// O cliente cola o link do checkout da plataforma dele (ou escolhe o checkout do painel) e a missão continua
export async function setCheckout(id: string, url: string, internal = false) {
  const m = await prisma.mission.findFirst({ where: { id } });
  const d = (m?.data ?? {}) as Data;
  if (!m || m.status !== "awaiting" || !d.waitCheckout) throw new Error("Esta missão não está esperando o checkout.");
  if (!internal && !/^https?:\/\/\S+\.\S+/.test(url.trim())) throw new Error("Cole o link completo do checkout (começa com https://).");
  return prisma.mission.update({ where: { id }, data: { status: "queued", data: { ...d, checkoutUrl: internal ? undefined : url.trim(), useInternal: internal } as object } });
}
// Aprovação é sua: aprova a entrega e o time segue, ou pede ajuste e o especialista refaz com o seu pedido
export async function reviewMission(id: string, approve: boolean, note = "") {
  const m = await prisma.mission.findFirst({ where: { id } });
  const d = (m?.data ?? {}) as Data;
  if (!m || m.status !== "awaiting" || !d.review) throw new Error("Esta missão não está esperando aprovação.");
  const key = d.review;
  if (approve) return prisma.mission.update({ where: { id }, data: { status: "queued", step: m.step + 1, data: { ...d, review: undefined } as object } });
  if (note.trim().length < 3) throw new Error("Diga o que você quer ajustar.");
  const steps = { ...(d.steps ?? {}) }; delete steps[key];
  return prisma.mission.update({ where: { id }, data: { status: "queued", data: { ...d, review: undefined, steps, fb: { ...(d.fb ?? {}), [key]: note.trim().slice(0, 800) } } as object } });
}
// Rejeitar/refazer QUALQUER etapa, a qualquer momento, com o comentário do cliente.
// As etapas seguintes dependem dela, então são refeitas também (na ordem).
export async function redoStep(id: string, key: string, note: string) {
  const m = await prisma.mission.findFirst({ where: { id } });
  if (!m) throw new Error("Missão não encontrada.");
  if (m.status === "running" || m.status === "queued") throw new Error("O time está trabalhando nesta missão agora. Espere terminar a etapa atual.");
  const idx = STEPS.findIndex((x) => x.key === key);
  if (idx < 0 || key === "final") throw new Error("Etapa inválida.");
  if (note.trim().length < 3) throw new Error("Diga o que ficou ruim ou o que você quer.");
  const d = { ...(m.data as Data) };
  const steps = { ...(d.steps ?? {}) };
  for (const s2 of STEPS.slice(idx)) delete steps[s2.key];
  if (idx === 0) { d.opps = undefined; d.chosen = undefined; d.refs = undefined; }
  if (idx <= STEPS.findIndex((x) => x.key === "campanha")) { d.campaignId = undefined; d.live = undefined; }
  return prisma.mission.update({ where: { id }, data: { status: "queued", step: idx, data: { ...d, steps, review: undefined, waitCheckout: false, error: undefined, fb: { ...(d.fb ?? {}), [key]: note.trim().slice(0, 800) } } as object } });
}
export async function deleteMission(id: string) { await prisma.mission.deleteMany({ where: { id } }); return { ok: true }; }

// Manda para o WhatsApp de aprovações (texto ou imagem com legenda)
async function sendOwner(text: string, image?: { base64: string; mime: string; kind?: "image" | "video" }) {
  const cfg = await getConfig();
  const phones = String(cfg.AUTOPILOT_PHONE || "").split(/[,;\s]+/).map((p) => p.replace(/\D/g, "")).filter((p) => p.length >= 10);
  const { sendText, sendMedia } = await import("./whatsapp");
  for (const p of phones) {
    await (image ? sendMedia(p, { mediatype: image.kind ?? "image", mimetype: image.mime, base64: image.base64, fileName: image.kind === "video" ? "anuncio.mp4" : "criativo.jpg", caption: text.slice(0, 1000) }) : sendText(p, text)).catch((e) => console.warn("[missao] whatsapp", e?.message));
  }
}

// O dono responde no WhatsApp: escolhe a oportunidade (1, 2, 3), cola o link do checkout, aprova (SIM),
// pede ajuste (AJUSTE: ...) ou liga a campanha (LIGAR). Devolve a confirmação, ou null se não era sobre a missão.
export async function handleMissionReply(raw: string): Promise<string | null> {
  const t = raw.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[!.\s]+$/g, "");
  const kick = () => { void runMissions().catch(() => {}); };
  const m = await prisma.mission.findFirst({ where: { status: "awaiting" }, orderBy: { updatedAt: "desc" } });
  if (m) {
    const d = m.data as Data;
    if (d.review) {
      if (/^(sim|s|aprovar|aprovado|aprovo|pode|ok|okay|manda|segue|👍)$/.test(t)) { await reviewMission(m.id, true); kick(); return "✅ Aprovado! O time já seguiu para a próxima etapa."; }
      const adj = raw.trim().match(/^(ajuste|ajustar|ajusta|muda|mude|mudar|refaz|refaca|refazer|troca|troque)\s*[:,-]?\s*(.+)$/i) ?? raw.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/^(refaca)\s*[:,-]?\s*(.+)$/i);
      if (adj && adj[2].trim().length >= 3) { await reviewMission(m.id, false, adj[2]); kick(); return "✍️ Anotado! O especialista vai refazer com o seu pedido e te mando de novo para aprovar."; }
      return null;
    }
    if (d.waitCheckout) {
      const url = raw.match(/https?:\/\/\S+\.\S+/)?.[0];
      if (url) { await setCheckout(m.id, url); kick(); return "🛒 Checkout recebido! O time continua: copy, página, funil, criativos e campanha."; }
      if (/^(painel|checkout do painel|usar o painel)$/.test(t)) { await setCheckout(m.id, "", true); kick(); return "🛒 Combinado, vamos usar o checkout do painel. O time continua."; }
      return null;
    }
    const none = raw.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/^(nenhuma|nenhum|nao gostei|garimpar de novo)\s*[:,-]?\s*(.*)$/i);
    if (d.opps?.length && none) { await redoStep(m.id, "radar", none[2].trim().length >= 3 ? none[2] : "Nenhuma das 3 serviu. Traga oportunidades diferentes e mais fortes."); kick(); return "🔎 Certo! O Nando vai garimpar de novo com o seu comentário e eu te mando novas opções."; }
    if (d.opps?.length && /^[1-3]$/.test(t) && d.opps[Number(t) - 1]) { await chooseOpportunity(m.id, Number(t) - 1); kick(); return `👍 Escolhida: ${d.opps[Number(t) - 1].nome}. O Pedro já começa a criar o produto.`; }
    return null;
  }
  if (/^(ligar|liga|ligar campanha|pode ligar|ativar|ativa)$/.test(t)) {
    const done = await prisma.mission.findFirst({ where: { status: "done" }, orderBy: { updatedAt: "desc" } });
    const d = (done?.data ?? {}) as Data;
    if (!done || !d.campaignId || d.live) return null;
    const { publishCampaign } = await import("./meta-create");
    const c = await publishCampaign(d.campaignId, true);
    await prisma.mission.update({ where: { id: done.id }, data: { data: { ...d, live: true } as object } });
    return `🚀 Campanha no ar: ${c.name}, R$ ${c.budget} por dia. O Rafael acompanha e você vê tudo em Tráfego Pago.`;
  }
  return null;
}

// Termos de busca curtos (a Biblioteca da Meta não acha nada com frases longas ou listas): tenta um por vez
async function searchTerms(about: string) {
  const raw = await gT({ prompt: `${about}\nResponda com 3 termos de busca DIFERENTES, um por linha, cada um com 1 a 3 palavras em português, do jeito que aparecem em anúncios do nicho (ex.: emagrecer / dieta / receitas fit). Sem números, aspas, vírgulas ou explicação.`, temperature: 0.3 });
  return [...new Set(raw.split(/\n|,|;|\//).map((x) => x.replace(/["'*\-\d.]/g, "").trim().toLowerCase()).filter((x) => x.length >= 3 && x.split(/\s+/).length <= 3))].slice(0, 3);
}
async function findAds(terms: string[], want: number, doing: (t: string) => Promise<void>) {
  const { runIntel } = await import("./intel");
  const refs: Ref[] = []; const seen = new Set<string>();
  for (const kw of terms) {
    if (refs.length >= want) break;
    await doing(`Nando está pesquisando anúncios ativos na Biblioteca de Anúncios da Meta sobre "${kw}"... (${refs.length} encontrados até agora)`);
    try {
      const r = await runIntel("metaads", kw);
      (r.items as Ref[]).forEach((a, i) => { const k = (a.libUrl ?? "") + a.title + (a.text ?? "").slice(0, 40); if (!seen.has(k) && (a.text || a.img || a.video)) { seen.add(k); refs.push({ ...a, fonte: "Anúncio da Meta", sid: r.id, idx: i }); } });
    } catch (e) { console.warn("[missao] anuncios:", (e as Error).message); }
  }
  return refs.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 12);
}
// Manda no WhatsApp os anúncios que o Nando achou: o vídeo ou a imagem de verdade, com os números (não só link)
async function sendAdsToOwner(refs: Ref[], max = 4) {
  const ads = refs.filter((r) => r.fonte?.includes("Meta")).slice(0, max);
  for (const [i, a] of ads.entries()) {
    const cap = `📣 *Anúncio ${i + 1} · ${a.title}*${a.sub ? ` – ${a.sub}` : ""}\n${a.heat ?? ""} · nota ${a.score ?? 0}/100${a.scale ? " · 📈 *dá para escalar*" : ""}\n⏱️ No ar há ${a.days ?? "?"} dias\n🧬 ${a.variants ?? 1} anúncios com este criativo\n📊 A página tem ${a.pageTotal != null ? (a.pageTotal >= 60 ? "60+" : a.pageTotal) : a.pageAds ?? 1} anúncios ativos${a.cta ? `\n🔘 Botão: ${a.cta}` : ""}${a.dest ? ` · leva para ${a.dest}` : ""}\n\n${(a.text ?? "").slice(0, 600)}`;
    let sent = false;
    for (const [url, kind] of [[a.video, "video"], [a.img, "image"]] as const) {
      if (!url || sent) continue;
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
        const len = Number(r.headers.get("content-length") || 0);
        if (!r.ok || (kind === "video" && len > 15_000_000)) continue;
        const buf = Buffer.from(await r.arrayBuffer());
        if (kind === "video" && buf.length > 15_000_000) continue;
        await sendOwner(cap, { base64: buf.toString("base64"), mime: kind === "video" ? "video/mp4" : (r.headers.get("content-type") || "image/jpeg"), kind });
        sent = true;
      } catch { /* tenta a próxima mídia */ }
    }
    if (!sent) await sendOwner(cap).catch(() => {});
  }
}

// Só vale o que existe: tira referências e provas que citam números de referência que não existem
function honest(o: Opp, total: number) {
  o.refs = (o.refs ?? []).filter((n) => Number.isInteger(n) && n >= 1 && n <= total);
  o.provas = (o.provas ?? []).filter((p) => { const ns = [...p.matchAll(/\[(\d+)\]/g)].map((x) => Number(x[1])); return total > 0 && ns.length > 0 && ns.every((n) => n >= 1 && n <= total); });
  return o;
}

// Uma linha por referência com os sinais que mostram que vende (para o Thiago justificar a escolha)
const refLine = (x: Ref, i: number) => `[${i + 1}] ${x.fonte}: ${x.title}${x.sub ? ` – ${x.sub}` : ""}${x.price ? ` · R$ ${x.price}` : ""}${x.sold ? ` · ${x.sold} vendidos` : ""}${x.rating ? ` · nota ${x.rating}` : ""}${x.days != null ? ` · no ar há ${x.days} dias` : ""}${(x.variants ?? 1) > 1 ? ` · ${x.variants} versões do criativo rodando` : ""}${x.pageTotal != null ? ` · a página tem ${x.pageTotal} anúncios ativos` : (x.pageAds ?? 1) > 1 ? ` · ${x.pageAds} anúncios da página` : ""}${x.scale ? " · dá para escalar" : ""}${x.score != null ? ` · nota de anúncio quente ${x.score}/100` : ""}${x.cta ? ` · botão "${x.cta}"` : ""}${x.dest ? ` · leva para ${x.dest}` : ""}${x.text ? ` · copy: "${x.text.slice(0, 220).replace(/\s+/g, " ")}"` : ""}`;

// O Thiago avalia SÓ a etapa (o resto do pedido é feito pelas próximas etapas do time)
const supervised: typeof supervisedRaw = (sp, label, ask, produce, ...rest) => supervisedRaw(sp, label, `${ask}\n\nIMPORTANTE PARA A NOTA: avalie somente o trabalho desta etapa (${label}). Funil, página, criativos, campanha e outras partes do pedido são feitos pelas próximas etapas do time e não contam aqui.`, produce, ...rest);

// Toda IA da missão trabalha só com o produto da missão (sem misturar com os outros produtos da empresa)
const gT = (o: Parameters<typeof generateText>[0]) => generateText({ ...o, noBusiness: true });
const gJ = <T,>(o: Parameters<typeof generateJSON>[0]) => generateJSON<T>({ ...o, noBusiness: true });
// Código (produto e página): Claude
const gC = async (o: { system?: string; prompt: string; temperature?: number; pro?: boolean }) => (await import("./ai")).generateCode({ system: o.system ?? "", prompt: o.prompt });

async function supervisedRaw(specialist: string, label: string, ask: string, produce: (fb: string) => Promise<string>, snapshot?: (o: string) => string) {
  const { supervise } = await import("./supervisor");
  return supervise({ specialist, label, ask, produce, snapshot });
}

async function runStep(m: { id: string; goal: string; step: number; data: unknown }): Promise<{ data: Data; pause?: boolean }> {
  const cfg = await getConfig();
  const d = { ...(m.data as Data) }; d.steps = { ...(d.steps ?? {}) };
  const key = STEPS[m.step].key;
  const { getProfile } = await import("./business-profile");
  const pf = await getProfile().catch(() => ({} as Record<string, string>));
  const biz = [
    "QUEM VENDE (use só o tom e as regras; o produto desta missão é o descrito no OBJETIVO/PRODUTO, não fale dos outros produtos ou serviços da empresa):",
    cfg.BUSINESS_NAME && `- Marca: ${cfg.BUSINESS_NAME}`,
    pf.compram && `- Como os clientes compram: ${pf.compram}`,
    pf.jeito && `- Tom de voz: ${pf.jeito}`,
    pf.proibido && `- NUNCA dizer ou prometer: ${pf.proibido}`,
  ].filter(Boolean).join("\n");
  void business;
  const doing = async (t: string) => { d.doing = t; await prisma.mission.update({ where: { id: m.id }, data: { data: d as object } }).catch(() => {}); };
  const adj = d.fb?.[key] ? `\n\nAJUSTE PEDIDO PELO CLIENTE (obrigatório seguir): ${d.fb[key]}` : "";
  const opp = d.opps?.[d.chosen ?? 0];
  const brief = opp ? `OBJETIVO DO CLIENTE: ${m.goal}\nPRODUTO: ${opp.nome} (${opp.formato}), preço R$ ${opp.preco}. Público: ${opp.publico}. Dor: ${opp.dor}. Promessa: ${opp.promessa}. Por que vende: ${opp.por_que}` : `OBJETIVO DO CLIENTE: ${m.goal}`;
  const now = new Date().toISOString();

  if (key === "radar" && d.mode === "existente" && d.own) {
    const own = d.own;
    // Produto do cliente: Nando espiona os concorrentes e o Thiago monta o raio-x do produto para o cliente conferir
    const refs = await findAds(await searchTerms(`Produto: ${own.nome}\n${own.descricao.slice(0, 800)}\nPedido: ${m.goal}\nQue termos o público e os concorrentes usam nos anúncios deste nicho?`), 10, doing);
    d.refs = refs;
    await doing("Thiago está montando o raio-x do seu produto (público, dor, promessa e diferencial)...");
    const lista = refs.map(refLine).join("\n");
    const r = await supervised("estrategista", "Thiago (raio-x do produto)", `${biz}\nPEDIDO DO CLIENTE: ${m.goal}${adj}\nPRODUTO DO CLIENTE: ${own.nome} · R$ ${own.preco}\n${own.descricao}`, async (fb) => JSON.stringify(await gJ<Opp>({
      system: `Você é Thiago, estrategista. O cliente JÁ TEM este produto; não invente outro produto, não mude o que ele entrega nem o preço. Monte o raio-x de marketing dele para o time trabalhar: {"nome" (o nome do produto do cliente),"formato","preco" (o preço informado),"publico" (público ideal bem específico),"dor","promessa" (concreta, sem garantia de resultado),"por_que" (diferencial frente aos concorrentes das referências e o ângulo de venda),"nota" (0 a 10, força da oferta hoje),"refs" (números das referências de concorrentes usadas),"provas" (3 a 5 frases curtas citando os sinais reais das referências, ex.: "[3] Fulano roda este anúncio há 128 dias com 12 versões: o ângulo de antes e depois está dando retorno"),"como_vender" (o plano de ataque em 2 frases: ângulo, formato do criativo e oferta, baseado no que funciona nos concorrentes)}. JSON. Português do Brasil.`,
      prompt: `${biz}\nPEDIDO DO CLIENTE: ${m.goal}${adj}\nPRODUTO: ${own.nome} · R$ ${own.preco}${own.link ? ` · ${own.link}` : ""}\n${own.descricao}\n\nCONCORRENTES ENCONTRADOS:\n${lista || "(nenhum: NÃO invente provas nem cite referências; deixe provas vazio e diga em por_que que a pesquisa não achou anúncios ativos)"}${fb ? `\n\n${fb}` : ""}`, temperature: 0.5,
    })));
    const o = honest(JSON.parse(r.output) as Opp, refs.length); o.nome = own.nome; if (own.preco) o.preco = own.preco;
    d.opps = [o]; d.chosen = 0; d.doing = undefined;
    d.steps.radar = { status: "done", text: `Raio-x do seu produto:\nPúblico: ${o.publico}\nDor: ${o.dor}\nPromessa: ${o.promessa}\nÂngulo de venda: ${o.por_que}${o.como_vender ? `\nComo vender: ${o.como_vender}` : ""}${o.provas?.length ? `\n\nO que os concorrentes mostram:\n${o.provas.map((x) => `• ${x}`).join("\n")}` : ""}`, nota: r.review?.nota, motivo: r.review?.motivo, at: now };
    d.review = "radar";
    await sendAdsToOwner(refs).catch(() => {});
    await sendOwner(`🧭 *Missão do Time* – o Nando espionou ${refs.length} anúncios de concorrentes e o Thiago montou o raio-x do *${own.nome}*:\n\n${d.steps.radar.text}\n\n✅ Responda *SIM* se entendemos bem o seu produto, ou *AJUSTE:* e o que corrigir.`).catch(() => {});
    return { data: d, pause: true };
  }
  if (key === "radar") {
    // Nando garimpa referências REAIS (anúncios no ar há mais tempo e produtos que mais vendem) e mostra tudo no painel
    const terms = await searchTerms(`Objetivo: ${m.goal}${adj}`);
    const kw = terms[0] ?? m.goal.slice(0, 30);
    const refs = await findAds(terms, 9, doing);
    await doing(`Nando está garimpando os produtos mais vendidos sobre "${kw}" na Shopee, no Mercado Livre e na Amazon...`);
    try {
      const { mineProducts } = await import("./intel"); const r = await mineProducts(kw);
      for (const p of (r.items as (Ref & { market?: string })[]).slice(0, 9)) refs.push({ ...p, fonte: String(p.market ?? "Marketplace") });
    } catch (e) { console.warn("[missao] produtos:", (e as Error).message); }
    d.refs = refs;
    await doing(refs.length ? `Nando achou ${refs.length} referências. Thiago está escolhendo as 3 melhores oportunidades...` : "Não encontrei referências agora. Thiago está montando as oportunidades com o que sabe do mercado...");
    const lista = refs.map(refLine).join("\n");
    const r = await supervised("estrategista", "Nando e Thiago (oportunidades)", `${biz}\nObjetivo: ${m.goal}${adj}\n\nREFERÊNCIAS:\n${lista}`, async (fb) => JSON.stringify(await gJ<{ opps: Opp[] }>({
      system: `Você é Thiago, estrategista, com o Nando (espião de mercado). Com base no OBJETIVO e nas REFERÊNCIAS reais (anúncios no ar há mais tempo dão lucro; produtos com mais vendas mostram demanda), proponha as 3 MELHORES oportunidades de produto para o cliente vender. Prefira produtos digitais simples de criar e entregar (e-book/guia, planilha, checklist, desafio, mini curso) ou serviços, coerentes com o objetivo e a faixa de preço pedida. Cada oportunidade precisa ser ESPECÍFICA (nome que vende, público bem definido, dor real, promessa concreta sem garantia de resultado) e citar as referências que a sustentam pelos números entre colchetes. JSON {"opps":[{"nome","formato","preco" (número em reais),"publico","dor","promessa","por_que" (cite os sinais das referências),"nota" (0 a 10, chance de vender),"refs" (lista dos números das referências usadas),"provas" (3 a 5 frases curtas com os sinais REAIS das referências que provam a demanda, ex.: "[2] 1.240 vendidos no Mercado Livre a R$ 19,90", "[5] anúncio no ar há 94 dias com 8 versões"),"como_vender" (ângulo, formato do criativo e oferta em 2 frases, inspirado no que já funciona)}]}. Use só números que aparecem nas referências. Português do Brasil.`,
      prompt: `${biz}\nOBJETIVO: ${m.goal}${adj}\n\nREFERÊNCIAS ENCONTRADAS:\n${lista || "(nenhuma: NÃO invente provas nem cite referências; deixe provas e refs vazios)"}${fb ? `\n\n${fb}` : ""}`, temperature: 0.7,
    })));
    d.opps = ((JSON.parse(r.output).opps ?? []) as Opp[]).slice(0, 3).map((o) => honest(o, refs.length));
    d.chosen = undefined; d.doing = undefined;
    d.steps.radar = { status: "done", text: d.opps!.map((o, i) => `${i + 1}. ${o.nome} · R$ ${o.preco} · nota ${o.nota}/10`).join("\n"), nota: r.review?.nota, motivo: r.review?.motivo, at: now };
    await sendAdsToOwner(refs).catch(() => {});
    await sendOwner(`🧭 *Missão do Time* – o Nando garimpou ${refs.length} referências e o Thiago separou 3 oportunidades para: "${m.goal.slice(0, 80)}"\n\n${d.opps!.map((o, i) => `*${i + 1}. ${o.nome}* · R$ ${o.preco} · nota ${o.nota}/10\n${o.por_que}${o.provas?.length ? `\n${o.provas.slice(0, 3).map((x) => `• ${x}`).join("\n")}` : ""}`).join("\n\n")}\n\nResponda *1*, *2* ou *3* para escolher. Se nenhuma servir, responda *NENHUMA:* e o que você quer (ex.: _nenhuma: quero algo para mulheres acima de 40_). As referências estão no painel, em Escritório → Missão do Time.`).catch(() => {});
    return { data: d, pause: true };
  }
  if (key === "produto" && d.mode === "existente") {
    d.steps.produto = { status: "done", text: `Produto do cliente: ${d.own?.nome ?? ""} (o time não cria outro produto).`, link: d.productUrl, at: now };
    return { data: d };
  }
  if (key === "produto") {
    // Conteúdo escrito pela IA (completo, de verdade) dentro do modelo de e-book com design profissional e capa
    const { renderEbook } = await import("./ebook");
    const r = await supervised("dev", "Pedro (produto: e-book/guia)", `Criar o produto: ${brief}`, async (fb) => JSON.stringify(await gJ<import("./ebook").Ebook>({
      system: `Você é Pedro com o Lucas: escreva o CONTEÚDO COMPLETO do produto digital que o cliente vai vender (e-book/guia). É o que o comprador recebe, então precisa entregar de verdade: prático, específico, com passos aplicáveis, exemplos reais do dia a dia do público e linguagem simples. Nada de texto genérico ou enrolação. Entre 5 e 8 capítulos; cada capítulo com 3 a 6 parágrafos substanciais, 3 a 7 passos práticos, 1 exemplo e 1 dica. Checklist com 8 a 12 itens. Respeite as regras do nicho (saúde: sem promessa de resultado garantido, sem substituir profissional). JSON {"titulo","subtitulo","autor" (rótulo curto, ex.: "Guia prático"),"cor" (hex que combina com o nicho),"introducao","capitulos":[{"titulo","resumo","texto":[parágrafos],"passos":[...],"exemplo","dica"}],"checklist":[...],"bonus":{"titulo","itens":[...]},"conclusao","aviso"}. Português do Brasil.`,
      prompt: `${biz}\n${brief}${adj}${fb ? `\n\n${fb}` : ""}`, temperature: 0.6, pro: true,
    })), (j) => `Conteúdo do produto (JSON):\n${j.slice(0, 14000)}`);
    const eb = JSON.parse(r.output) as import("./ebook").Ebook;
    await doing("Bia está criando a capa do produto...");
    let cover: string | undefined, coverId: string | undefined;
    try {
      const g = await generateImage(`Capa de e-book profissional, fotografia editorial de alta qualidade, sem texto escrito, sem logotipos, tema: ${eb.titulo}. ${opp?.publico ?? ""}. Iluminação bonita, cores harmoniosas com ${eb.cor ?? "roxo"}.`);
      const st = await prisma.storedImage.create({ data: { organizationId: currentOrgId(), data: g.base64, mimeType: g.mimeType, prompt: `missao:${m.id}:capa` } });
      coverId = st.id; d.coverId = st.id; cover = `${appUrl()}/api/public/ig-image/${st.id}`;
    } catch (e) { console.warn("[missao] capa:", (e as Error).message); }
    const app = await prisma.devApp.create({ data: { organizationId: currentOrgId(), name: (eb.titulo || opp?.nome || "Produto").slice(0, 80), request: brief.slice(0, 2000), html: renderEbook(eb, cover) } });
    const { devAppUrl } = await import("./dev");
    d.productUrl = devAppUrl(app.id);
    // Com a chave do Gamma: o Gamma diagrama o e-book e o comprador recebe o PDF (se o Gamma falhar, fica o e-book do painel)
    let gammaNote = "";
    const gm = await import("./gamma");
    if (await gm.gammaEnabled()) {
      try {
        await doing("O Gamma está diagramando o e-book...");
        const g = await gm.gammaGenerate({ inputText: gm.ebookToGammaText(eb), title: eb.titulo, format: "document", instructions: `E-book profissional para vender, em português do Brasil. Capa marcante, títulos fortes, cor principal ${eb.cor ?? "roxo"}. Mantenha todo o texto.`, doing });
        if (g.pdfUrl) { d.productUrl = `${appUrl()}${g.pdfUrl}`; d.gammaUrl = g.gammaUrl; gammaNote = `\nDiagramado pelo Gamma (PDF)${g.gammaUrl ? ` · editar no Gamma: ${g.gammaUrl}` : ""}`; }
      } catch (e) { gammaNote = `\n(O Gamma não respondeu: ${(e as Error).message.slice(0, 140)}. Ficou o e-book do painel.)`; }
    }
    d.steps.produto = { status: "done", text: `Produto pronto: ${eb.titulo}\n${eb.subtitulo}\n\n${eb.capitulos.map((c, i) => `${i + 1}. ${c.titulo}`).join("\n")}${eb.checklist?.length ? `\n+ Checklist com ${eb.checklist.length} itens` : ""}${eb.bonus?.itens?.length ? `\n+ Bônus: ${eb.bonus.titulo}` : ""}${gammaNote}`, link: d.productUrl, images: coverId ? [`/api/images/${coverId}`] : undefined, preview: d.productUrl, nota: r.review?.nota, motivo: r.review?.motivo, at: now };
    if (coverId) {
      const img = await prisma.storedImage.findFirst({ where: { id: coverId } });
      if (img) await sendOwner(`📘 *Produto pronto para você ver:* ${eb.titulo}\n${eb.subtitulo}\n\n${eb.capitulos.map((c, i) => `${i + 1}. ${c.titulo}`).join("\n")}\n\n👉 Abra e leia: ${d.productUrl}`, { base64: img.data, mime: img.mimeType }).catch(() => {});
    }
  }
  if (key === "vitrine" && d.productId && d.payUrl) {
    d.steps.vitrine = { status: "done", text: "Produto já está na sua Vitrine, com o checkout que você usa.", link: d.payUrl, at: now };
    return { data: d };
  }
  if (key === "vitrine") {
    // Checkout de qualquer plataforma (Kiwify, Hotmart, Ticto, Eduzz...): o time espera o cliente colar o link
    if (!d.checkoutUrl && !d.useInternal) {
      d.waitCheckout = true;
      const { notifyOwner } = await import("./dev");
      await notifyOwner(`🛒 *Missão do Time* – o produto "${opp?.nome ?? ""}" está pronto: ${d.productUrl}\n\nCadastre ele na sua plataforma de vendas (Kiwify, Hotmart, Ticto, Eduzz ou a que você usa) e me mande aqui o link do checkout (ou cole no painel, em Escritório → Missão do Time). Se preferir usar o checkout do próprio painel, responda *PAINEL*.`).catch(() => {});
      return { data: d, pause: true };
    }
    d.waitCheckout = false;
    const p = await prisma.product.create({ data: { organizationId: currentOrgId(), name: opp?.nome.slice(0, 120) ?? "Produto", description: `${opp?.promessa ?? ""}\n\nPara: ${opp?.publico ?? ""}`.trim(), price: Number(opp?.preco) || 27, paymentLink: d.checkoutUrl ?? "", accessUrl: d.productUrl ?? "", keywords: (opp?.nome ?? "").toLowerCase(), active: true } });
    const { productPayUrl } = await import("./checkout");
    d.productId = p.id; d.payUrl = productPayUrl(p);
    d.steps.vitrine = { status: "done", text: `Produto na Vitrine por R$ ${p.price.toFixed(2).replace(".", ",")}, com ${d.checkoutUrl ? "o checkout da sua plataforma" : "o checkout do painel"}. A IA de atendimento já manda esse link para quem quiser comprar.`, link: d.payUrl, links: [{ label: "Checkout", url: d.payUrl }], at: now };
  }
  if (key === "copy") {
    const { specialistReplyFull } = await import("./specialists");
    const r = await specialistReplyFull("copywriter", [{ role: "user", text: `Escreva a copy COMPLETA da página de vendas deste produto (headline, subheadline, dores, solução, o que tem dentro, para quem é, bônus, garantia de 7 dias, FAQ com 5 perguntas e chamada final). ${brief}${adj}` }], "", { context: biz });
    d.copy = r.text;
    d.steps.copy = { status: "done", text: r.text, nota: r.review?.nota, motivo: r.review?.motivo, at: now };
  }
  // Página de vendas e funil: feitos no MESMO construtor de funis do painel (páginas bonitas, com fotos, vídeo,
  // contagem, oferta e checkout), não em HTML solto. A página de vendas já é a 1ª página do funil.
  const buildFunnel = async (extra = "") => {
    const offers = await gJ<{ upsell: { name: string; price: number; description: string }; downsell: { name: string; price: number; description: string } }>({
      system: `Você é o Thiago, estrategista digital. Monte a escada de valor do funil deste produto: uma OFERTA EXTRA (upsell) que complementa o produto principal e custa entre 1,5 e 3 vezes o preço dele, e uma OFERTA MAIS BARATA (downsell) para quem recusar a extra, custando entre 40% e 70% do preço da extra. Os dois precisam ser fáceis de entregar (versão completa, bônus, kit, acompanhamento). JSON {"upsell":{"name","price","description"},"downsell":{"name","price","description"}}. Preço em número (reais). Português do Brasil, sem promessa de ganho garantido.`,
      prompt: `${biz}\n${brief}${extra}`, temperature: 0.6,
    });
    const { createFunnelWithAI, funnelUrl } = await import("./funnels");
    const f = await createFunnelWithAI({
      template: "upsell", name: `Funil · ${opp?.nome ?? "Missão"}`.slice(0, 80), product: { id: d.productId, name: opp?.nome, price: Number(opp?.preco) || 27 },
      upsell: offers.upsell?.name ? { name: offers.upsell.name, price: Number(offers.upsell.price) || 0, description: offers.upsell.description } : undefined,
      downsell: offers.downsell?.name ? { name: offers.downsell.name, price: Number(offers.downsell.price) || 0, description: offers.downsell.description } : undefined,
      briefing: `${biz}\n${brief}\n\nCOPY APROVADA (use exatamente esta linha, headline e argumentos):\n${(d.copy ?? "").slice(0, 3500)}${extra}`,
    });
    // Publica na hora (rascunho dá 404 para quem abre)
    await prisma.funnel.update({ where: { id: f.id }, data: { status: "published" } }).catch(() => {}); await (await import("./funnels")).linkProducts(f.id).catch(() => {});
    d.funnelId = f.id; d.funnelUrl = funnelUrl(f.slug); d.pageUrl = d.funnelUrl;
    d.offers = { up: offers.upsell, down: offers.downsell };
    if (d.productId) await prisma.product.update({ where: { id: d.productId }, data: { salesUrl: d.pageUrl } }).catch(() => {});
    return f;
  };
  if (key === "pagina") {
    await doing("Pedro está montando a página de vendas no construtor de funis (com fotos, vídeo, oferta e checkout)...");
    const f = await buildFunnel(adj);
    d.steps.pagina = { status: "done", text: "Página de vendas pronta, no mesmo padrão das páginas do construtor de funis: fotos, vídeo, contagem, oferta com o preço girando e botões indo para o checkout.", link: d.pageUrl, preview: d.pageUrl, links: [{ label: "Editar a página", url: `/funis/${f.id}` }], at: now };
    await sendOwner(`📄 *Página de vendas pronta para você ver:* ${opp?.nome ?? ""}\n👉 ${d.pageUrl}`).catch(() => {});
  }
  if (key === "funil") {
    // Funil no estilo das plataformas (página de vendas → checkout → oferta extra → oferta mais barata → obrigado)
    if (!d.funnelId || d.fb?.funil) await buildFunnel(adj);
    else await prisma.funnel.update({ where: { id: d.funnelId }, data: { status: "published" } }).then(() => import("./funnels")).then((x) => x.linkProducts(d.funnelId!)).catch(() => {});
    const money = (v: unknown) => `R$ ${(Number(v) || 0).toFixed(2).replace(".", ",")}`;
    d.steps.funil = { status: "done", text: `Funil montado:\n1. Página de vendas\n2. Checkout${d.checkoutUrl ? " (da sua plataforma)" : ""}\n3. Oferta extra: ${d.offers?.up?.name ?? "-"} (${money(d.offers?.up?.price)})\n4. Oferta mais barata: ${d.offers?.down?.name ?? "-"} (${money(d.offers?.down?.price)})\n5. Página de obrigado\n\nO Rafael vai mandar o tráfego para a primeira página do funil.`, link: d.funnelUrl, preview: d.funnelUrl, links: [{ label: "Ver e editar o funil no quadro", url: `/funis/${d.funnelId}` }], at: now };
  }
  if (key === "criativos") {
    // Anúncio de verdade, no estilo dos anúncios quentes que o Nando achou: headline, destaque, selo, botão e mockup do produto
    const hot = (d.refs ?? []).map((r, i) => ({ r, n: i + 1 })).filter((x) => x.r.fonte?.includes("Meta")).slice(0, 5);
    const refTxt = hot.map(({ r, n }) => `[${n}] ${r.title}${r.sub ? ` – ${r.sub}` : ""} · ${r.video ? "vídeo" : (r.images?.length ?? 0) > 1 ? "carrossel" : "imagem"} · no ar há ${r.days ?? "?"} dias · ${r.variants ?? 1} versões · botão "${r.cta ?? "-"}"\nCOPY: ${(r.text ?? "").slice(0, 500).replace(/\s+/g, " ")}`).join("\n\n");
    await doing("Bia está estudando os anúncios quentes dos concorrentes e criando os seus no mesmo estilo...");
    const ai = await gJ<{ criativos: { ref?: number; angulo: string; headline: string; destaque: string; sub: string; cta: string; selo: string; titulo: string; texto: string; imagem: string; cor: string; por_que: string }[] }>({
      system: `Você é a Bia, diretora de arte de anúncios de alta conversão, com o Lucas (copy). Crie 3 ANÚNCIOS completos para o produto, cada um MODELADO em um dos anúncios quentes dos concorrentes (mesmo ângulo, mesma estrutura de gancho e oferta, mesmo tipo de promessa), mas com texto ORIGINAL, sobre o produto do cliente, sem copiar frases, marcas ou promessas proibidas. Se não houver referências, use 3 ângulos: dor, desejo e prova.
Para cada anúncio: "ref" (número da referência em que se baseou ou 0),"angulo","headline" (o texto GRANDE da arte: 4 a 9 palavras, forte, para parar o scroll),"destaque" (1 a 3 palavras da headline para pintar de amarelo),"sub" (frase curta embaixo da headline, até 12 palavras),"cta" (botão da arte, 2 ou 3 palavras),"selo" (etiqueta curta no topo, ex.: "E-book", "Só hoje", "Método SPIN", até 3 palavras; não invente preço que não foi informado),"titulo" (título do anúncio na Meta, até 40 caracteres),"texto" (texto principal: gancho na 1ª linha, 2 a 4 linhas, CTA),"imagem" (FOTO de fundo realista: pessoa do público na situação do ângulo ou o resultado; composição com espaço vazio embaixo para o texto; SEM texto e SEM logos),"cor" (hex da cor principal da marca/nicho),"por_que" (em 1 frase: o que você pegou do anúncio de referência e por que funciona)}. JSON {"criativos":[...]}. Português do Brasil, dentro das regras da Meta.`,
      prompt: `${biz}\n${brief}${adj}\n\nANÚNCIOS QUENTES DOS CONCORRENTES:\n${refTxt || "(nenhum encontrado)"}`, temperature: 0.8,
    });
    const { composeAd } = await import("./ad-creative");
    const coverImg = d.coverId ? await prisma.storedImage.findFirst({ where: { id: d.coverId } }) : null;
    const imgs: string[] = []; const lines: string[] = []; d.ads = []; d.video = undefined; const photos: Buffer[] = [];
    for (const [i, c] of (ai.criativos ?? []).slice(0, 3).entries()) {
      await doing(`Bia está montando o anúncio ${i + 1} de 3...`);
      const ad: { titulo: string; texto: string; img?: string; story?: string } = { titulo: String(c.titulo ?? "").slice(0, 40), texto: String(c.texto ?? "").slice(0, 500) };
      const refName = c.ref && hot.find((h) => h.n === c.ref) ? ` (modelado no anúncio [${c.ref}] ${hot.find((h) => h.n === c.ref)!.r.title})` : "";
      lines.push(`ANÚNCIO ${i + 1} · ${c.angulo}${refName}\nArte: "${c.headline}" / ${c.sub} / botão "${c.cta}"\nTítulo: ${ad.titulo}\nTexto: ${ad.texto}${c.por_que ? `\nPor quê: ${c.por_que}` : ""}`);
      try {
        const g = await generateImage(`Fotografia publicitária realista para anúncio vertical no Instagram, alta qualidade, sem nenhum texto escrito, sem logotipos. Deixe a metade de baixo da imagem mais limpa para receber texto. ${c.imagem}`);
        photos.push(Buffer.from(g.base64, "base64"));
        const spec = { headline: c.headline, destaque: c.destaque, sub: c.sub, cta: c.cta, selo: c.selo, marca: cfg.BUSINESS_NAME || undefined, primary: c.cor, accent: "#facc15", produto: opp?.nome };
        const cov = coverImg ? { base64: coverImg.data } : undefined;
        const feed = await composeAd({ base64: g.base64 }, spec, "feed", cov);
        const story = await composeAd({ base64: g.base64 }, spec, "story", cov);
        const sf = await prisma.storedImage.create({ data: { organizationId: currentOrgId(), data: feed, mimeType: "image/jpeg", prompt: `missao:${m.id}:anuncio${i + 1}` } });
        const ss = await prisma.storedImage.create({ data: { organizationId: currentOrgId(), data: story, mimeType: "image/jpeg", prompt: `missao:${m.id}:story${i + 1}` } });
        imgs.push(`/api/images/${sf.id}`, `/api/images/${ss.id}`); ad.img = sf.id; ad.story = ss.id;
      } catch (e) { console.warn("[missao] anúncio:", (e as Error).message); }
      d.ads.push(ad);
    }
    // Anúncio em VÍDEO (Reels/Stories 9:16): roteiro curto, cenas animadas com as fotos dos anúncios, narração e legenda
    let videoTxt = "";
    if (photos.length) {
      try {
        await doing("Bia está montando o anúncio em vídeo (narração, cenas animadas e legenda)...");
        const sc = await gJ<{ cenas: { fala: string; titulo: string; destaque: string }[] }>({
          system: `Você é a Bia com o Lucas. Escreva o roteiro de um anúncio em VÍDEO de 20 a 35 segundos para Reels/Stories, modelado no anúncio quente de melhor desempenho (mesmo gancho e estrutura), com texto original. 5 ou 6 cenas: 1ª = gancho que para o scroll (dor ou curiosidade), depois problema, solução (o produto), benefício/prova e a última = chamada para ação. Cada cena: "fala" (o que o narrador fala, 8 a 18 palavras, natural, falado), "titulo" (texto grande na tela, 2 a 6 palavras), "destaque" (1 ou 2 palavras do título para pintar de amarelo). Não invente preço que não foi informado. JSON {"cenas":[...]}. Português do Brasil.`,
          prompt: `${biz}\n${brief}${adj}\n\nANÚNCIOS QUENTES DOS CONCORRENTES:\n${refTxt || "(nenhum)"}\n\nANÚNCIOS DE IMAGEM QUE VOCÊ JÁ FEZ:\n${lines.join("\n\n").slice(0, 2500)}`, temperature: 0.8,
        });
        const cenas = (sc.cenas ?? []).filter((c) => c.fala && c.titulo).slice(0, 6);
        if (cenas.length >= 3) {
          const { renderMotion } = await import("./motion");
          const { generateSpeech } = await import("./elevenlabs");
          const org = currentOrgId();
          const vid = await renderMotion(cenas.map((c, i) => ({ fala: String(c.fala), titulo: String(c.titulo), destaque: c.destaque, img: photos[i % photos.length] })), { tts: (t) => generateSpeech(t, org), marca: cfg.BUSINESS_NAME || undefined });
          const media = await prisma.productMedia.create({ data: { organizationId: org, productId: `missao:${m.id}`, kind: "video", mime: "video/mp4", name: `anuncio-video-${m.id}.mp4`, size: vid.length, chunks: 0, ready: false } });
          const CH = 2 * 1024 * 1024; let ix = 0;
          for (let o = 0; o < vid.length; o += CH) await prisma.mediaChunk.create({ data: { organizationId: org, mediaId: media.id, idx: ix++, data: vid.subarray(o, o + CH).toString("base64") } });
          await prisma.productMedia.update({ where: { id: media.id }, data: { chunks: ix, ready: true } });
          d.video = `/api/public/media/${media.id}`;
          videoTxt = `\n\nANÚNCIO EM VÍDEO (Reels/Stories)\n${cenas.map((c, i) => `${i + 1}. ${c.fala}`).join("\n")}`;
        }
      } catch (e) { videoTxt = `\n\n(O anúncio em vídeo não saiu desta vez: ${(e as Error).message.slice(0, 160)})`; }
    }
    d.steps.criativos = { status: "done", text: lines.join("\n\n") + videoTxt, images: imgs, video: d.video, at: now };
  }
  if (key === "campanha") {
    const { specialistReplyFull } = await import("./specialists");
    const r = await specialistReplyFull("trafego", [{ role: "user", text: `Monte a campanha na Meta para vender este produto pelo funil ${d.funnelUrl ?? d.pageUrl}: objetivo, público (interesses e idade), verba diária de teste começando em R$ 20 a R$ 30, estrutura de campanha/conjuntos/anúncios usando os 3 criativos abaixo, e as regras de quando pausar e quando escalar. ${brief}\n\nCRIATIVOS:\n${d.steps.criativos?.text ?? ""}${adj}` }], "", { context: biz });
    let meta = "";
    if (cfg.META_ADS_ACCOUNT_ID && d.ads?.length) {
      // Conta da Meta conectada: o Rafael já cria a campanha lá, PAUSADA. Só vai ao ar quando o cliente mandar LIGAR.
      try {
        const { planCampaign, createCampaign } = await import("./meta-create");
        const link = d.funnelUrl ?? d.pageUrl ?? "";
        const plan = await planCampaign(`Campanha de TRÁFEGO (cliques para o link ${link}) para vender o produto ${opp?.nome ?? ""} por R$ ${opp?.preco ?? ""}. Público: ${opp?.publico ?? ""}. Verba diária de teste: R$ 30. Brasil inteiro.\n${biz}\n\nESTRATÉGIA DO RAFAEL:\n${r.text.slice(0, 2500)}`);
        plan.objetivo = "trafego"; plan.link = link; plan.site = link;
        plan.anuncios = [];
        for (const [i, a] of d.ads.entries()) {
          const img = a.img ? await prisma.storedImage.findFirst({ where: { id: a.img } }) : null;
          plan.anuncios.push({ nome: `Anúncio ${i + 1}`, texto_principal: a.texto, titulo: a.titulo, descricao: "", prompt_imagem: a.titulo, imagem: img ? `data:${img.mimeType};base64,${img.data}` : undefined });
        }
        const c = await createCampaign(plan);
        d.campaignId = c.campaignId; d.budget = c.budget;
        meta = `\n\n✅ Campanha criada na sua conta da Meta (pausada): ${c.name}, R$ ${c.budget} por dia, ${c.adIds.length} anúncios.`;
      } catch (e) { meta = `\n\n⚠️ Não consegui criar a campanha na Meta: ${(e as Error).message}`; }
    } else meta = "\n\nPara o Rafael criar a campanha direto na Meta, conecte a conta de anúncios em Tráfego Pago.";
    d.steps.campanha = { status: "done", text: r.text + meta, nota: r.review?.nota, motivo: r.review?.motivo, links: [{ label: "Abrir Tráfego Pago", url: "/trafego" }], at: now };
  }
  if (key === "final") {
    const notas = Object.values(d.steps).map((s) => s.nota).filter((n): n is number => typeof n === "number");
    const media = notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : null;
    const next = d.campaignId ? `A campanha já está criada na Meta, pausada, com R$ ${d.budget} por dia. Responda *LIGAR* no WhatsApp para colocar no ar.` : "Próximo passo: ligar a campanha em Tráfego Pago com a verba de teste.";
    const text = `Missão concluída${media != null ? ` com média ${media.toFixed(1)}/10 nas revisões` : ""}.\nProduto: ${d.productUrl}\nPágina de vendas: ${d.pageUrl}\nFunil: ${d.funnelUrl ?? "-"}\nCheckout: ${d.payUrl}\n${next}`;
    d.steps.final = { status: "done", text, nota: media != null ? Math.round(media) : undefined, at: now };
    await sendOwner(`✅ *Missão do Time concluída*: ${opp?.nome ?? m.goal.slice(0, 60)}\n\nO time deixou tudo pronto:\n🎁 Produto: ${d.productUrl}\n📄 Página de vendas: ${d.pageUrl}\n🧭 Funil completo: ${d.funnelUrl ?? "-"}\n🛒 Checkout: ${d.payUrl}\n📣 ${next}`).catch(() => {});
  }
  if ((REVIEW as readonly string[]).includes(key) && d.steps[key]?.status === "done") {
    d.review = key;
    const who = STEPS[m.step].agent.split(" · ")[0];
    const st = d.steps[key];
    const thiago = st?.nota != null ? `\n\n🧭 Nota do Thiago: ${st.nota}/10${st.nota < 7 ? " (ele não aprovou: " + (st.motivo ?? "") + ")" : ""}` : "";
    const how = `${thiago}\n\n✅ Responda *SIM* para aprovar, ou *AJUSTE:* e o que mudar (ex.: _ajuste: deixe a página mais bonita e com mais prova_). Também dá para aprovar, rejeitar e comentar no painel, em Escritório → Missão do Time.`;
    if (key === "criativos" && d.ads?.length) {
      for (const [i, a] of d.ads.entries()) {
        const img = a.img ? await prisma.storedImage.findFirst({ where: { id: a.img } }) : null;
        await sendOwner(`🎨 *Criativo ${i + 1}* · ${a.titulo}\n${a.texto}`, img ? { base64: img.data, mime: img.mimeType } : undefined).catch(() => {});
      }
      if (d.video) {
        const vm = await prisma.productMedia.findFirst({ where: { id: d.video.split("/").pop() } });
        if (vm && vm.size < 15 * 1024 * 1024) {
          const { mediaBase64 } = await import("./product-media");
          await sendOwner("🎬 *Anúncio em vídeo* (Reels/Stories)", { base64: await mediaBase64(vm.id), mime: "video/mp4", kind: "video" }).catch(() => {});
        }
      }
      await sendOwner(`👀 *Missão do Time* – ${who} fez os ${d.ads.length} criativos dos anúncios${d.video ? " e o anúncio em vídeo" : ""}.${how}`).catch(() => {});
    } else {
      const o = d.steps[key];
      await sendOwner(`👀 *Missão do Time* – ${who} terminou: ${STEPS[m.step].title.toLowerCase()}.\n\n${(o?.text ?? "").slice(0, 2800)}${o?.link ? `\n\n🔗 ${o.link}` : ""}${how}`).catch(() => {});
    }
    return { data: d, pause: true };
  }
  return { data: d };
}

// Cron: avança uma etapa de cada missão por vez (as etapas levam alguns minutos)
export async function runMissions() {
  await withSystem(() => prisma.mission.updateMany({ where: { status: "running", updatedAt: { lt: new Date(Date.now() - 20 * 60_000) } }, data: { status: "queued" } }));
  const rows = await withSystem(() => prisma.mission.findMany({ where: { status: "queued" }, orderBy: { updatedAt: "asc" }, take: 2, select: { id: true, organizationId: true } }));
  let n = 0;
  for (const r of rows) {
    await withOrg(r.organizationId, async () => {
      const lock = await prisma.mission.updateMany({ where: { id: r.id, status: "queued" }, data: { status: "running" } });
      if (!lock.count) return;
      const m = await prisma.mission.findUniqueOrThrow({ where: { id: r.id } });
      try {
        const out = await runStep(m);
        out.data.doing = undefined;
        const next = m.step + 1;
        await prisma.mission.update({ where: { id: m.id }, data: { data: out.data as object, step: out.pause ? m.step : next, status: out.pause ? "awaiting" : next >= STEPS.length ? "done" : "queued" } });
        n++;
      } catch (e) {
        const d = { ...(m.data as Data) }; d.error = (e as Error).message.slice(0, 400);
        d.steps = { ...(d.steps ?? {}), [STEPS[m.step].key]: { status: "error", text: d.error } };
        await prisma.mission.update({ where: { id: m.id }, data: { status: "error", data: d as object } });
      }
    });
  }
  return { missions: n };
}
export async function retryMission(id: string) {
  const m = await prisma.mission.findFirst({ where: { id } });
  if (!m || m.status !== "error") throw new Error("Só dá para tentar de novo uma missão com erro.");
  return prisma.mission.update({ where: { id }, data: { status: "queued" } });
}
