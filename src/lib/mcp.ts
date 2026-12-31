// Conector do Scala AI para o Claude (MCP remoto): o cliente cola o link no Claude dele
// e o Claude executa no painel (tráfego pago, criativos, disparos, sites, funis, CRM, e-mail).
import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { prisma, logActivity } from "./db";
import { withOrg, ALL_MODULES, type ModuleId } from "./context";
import { getConfig, saveSettings, appUrl } from "./settings";
import { alfredTools } from "./alfred-tools";
import type { AppContext } from "./auth";
import { metaStatus, metaCampaigns, metaDeepData, metaPost, metaTokenForAccount } from "./meta-ads";
import { metaAnalyze } from "./meta-ads-ai";
import { createCampaign as createAdCampaign, publishCampaign, listDrafts, type AdPlan } from "./meta-create";
import { sendText } from "./whatsapp";

/* eslint-disable @typescript-eslint/no-explicit-any */
const sha = (v: string) => createHash("sha256").update(v).digest("hex");

// Chave: sk_<orgId>.<segredo>  (no banco fica só o hash)
export async function mcpGenerate() {
  const { currentOrgId } = await import("./context");
  const org = currentOrgId();
  const secret = randomBytes(24).toString("base64url");
  const key = `sk_${org}.${secret}`;
  await saveSettings({ MCP_KEY_HASH: sha(key), MCP_KEY_HINT: secret.slice(-4), MCP_KEY_AT: new Date().toISOString() });
  return { key, url: `${appUrl()}/api/mcp/${key}` };
}
export async function mcpRevoke() { await saveSettings({ MCP_KEY_HASH: "", MCP_KEY_HINT: "", MCP_KEY_AT: "" }); }
export async function mcpInfo() { const c = await getConfig(); return { active: Boolean(c.MCP_KEY_HASH), hint: c.MCP_KEY_HINT, at: c.MCP_KEY_AT }; }

export async function orgFromKey(key: string): Promise<string | null> {
  const m = /^sk_(.+)\.([A-Za-z0-9_-]{20,})$/.exec(key || "");
  if (!m) return null;
  const orgId = m[1];
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { status: true } }).catch(() => null);
  if (!org || org.status !== "ACTIVE") return null;
  const hash = await withOrg(orgId, async () => (await getConfig()).MCP_KEY_HASH);
  if (!hash) return null;
  const a = Buffer.from(hash), b = Buffer.from(sha(key));
  return a.length === b.length && timingSafeEqual(a, b) ? orgId : null;
}

async function orgContext(orgId: string): Promise<AppContext> {
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
  const mods = Array.isArray(org.modules) ? (org.modules as string[]).filter((x) => ALL_MODULES.includes(x as ModuleId)) as ModuleId[] : ALL_MODULES;
  return { userId: "mcp", email: "", name: "Claude", role: "cliente", isSuperAdmin: false, impersonating: false, orgId, orgName: org.name, modules: org.isMaster ? ALL_MODULES : mods, isMasterOrg: org.isMaster, hasLogo: false, logoVersion: "" };
}

type Tool = { name: string; description: string; inputSchema: any; module?: string; run: (a: any) => Promise<unknown> };
const S = (props: Record<string, any>, required: string[] = []) => ({ type: "object", properties: props, required });
const str = (description: string) => ({ type: "string", description });
const PERIOD = { type: "string", enum: ["hoje", "ontem", "7d", "14d", "30d", "mes", "90d", "ano", "max"], description: "período (padrão 30d)" };

async function toDataUrl(url: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`Não consegui baixar a imagem (${r.status}): ${url}`);
  const type = r.headers.get("content-type") || "image/jpeg";
  if (!type.startsWith("image/")) throw new Error(`O link não é uma imagem: ${url}`);
  return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
}

function extraTools(): Tool[] {
  return [
    {
      name: "trafego_status", module: "trafego",
      description: "Mostra se a conta da Meta (Facebook/Instagram Ads) está conectada no painel, qual conta de anúncios está selecionada e as contas disponíveis. Chame antes de criar ou mexer em campanhas.",
      inputSchema: S({}),
      run: async () => { const s: any = await metaStatus(); return s.connected ? { conectado: true, conta_selecionada: s.accountName ? `${s.accountName} (${s.accountId})` : "nenhuma (escolha em Tráfego Pago no painel)", moeda: s.currency, dias_para_expirar_conexao: s.daysLeft, contas: (s.accounts ?? []).map((a: any) => ({ id: a.id, nome: a.name, status: a.status, gasto_total: a.spent })), erro: s.error || undefined } : { conectado: false, instrucao: "Conecte o Facebook em Tráfego Pago no painel." }; },
    },
    {
      name: "trafego_metricas", module: "trafego",
      description: "Métricas por campanha da conta de anúncios selecionada (gasto, resultados, custo por resultado, CTR, CPC, CPM, frequência, ROAS, status, orçamento e alertas).",
      inputSchema: S({ periodo: PERIOD }),
      run: async (a) => { const r: any = await metaCampaigns(a.periodo || "30d"); return { periodo: r.period, conta: r.accountName, moeda: r.currency, totais: r.totals, campanhas: r.campaigns }; },
    },
    {
      name: "trafego_dados_completos", module: "trafego",
      description: "Dados detalhados da conta (campanhas, conjuntos e anúncios com métricas) para VOCÊ analisar e recomendar o que escalar, otimizar ou pausar.",
      inputSchema: S({ periodo: PERIOD }),
      run: async (a) => { const d: any = await metaDeepData(a.periodo || "30d"); return { ...d, conjuntos: [...(d.conjuntos ?? [])].sort((x: any, y: any) => y.gasto - x.gasto).slice(0, 60), anuncios: [...(d.anuncios ?? [])].sort((x: any, y: any) => y.gasto - x.gasto).slice(0, 60).map(({ miniatura, ...x }: any) => x) }; }, // eslint-disable-line @typescript-eslint/no-unused-vars
    },
    {
      name: "trafego_analise_painel", module: "trafego",
      description: "Roda a análise do gestor de tráfego IA do próprio painel e salva o relatório na tela de Tráfego Pago.",
      inputSchema: S({ pedido: str("o que analisar, ex.: 'quais campanhas devo pausar?'"), periodo: PERIOD }, ["pedido"]),
      run: async (a) => metaAnalyze(a.pedido, a.periodo || "30d"),
    },
    {
      name: "trafego_criar_campanha", module: "trafego",
      description: "Cria uma campanha completa na Meta (campanha, conjunto com público e 1 a 3 anúncios com criativo) com o plano que VOCÊ escreveu. Ela é criada PAUSADA; depois de mostrar ao usuário, use trafego_publicar para ativar. Criativo de cada anúncio: vídeo (video_url público ou reel = nome de um Reel da biblioteca), imagem_url (JPG/PNG) ou prompt_imagem para o painel gerar a imagem.",
      inputSchema: S({
        nome_campanha: str("nome da campanha"),
        objetivo: { type: "string", enum: ["mensagens", "trafego", "leads"], description: "mensagens = conversas no WhatsApp/Direct/Messenger; trafego = cliques para site; leads = formulário" },
        destino_mensagens: { type: "string", enum: ["whatsapp", "messenger", "instagram"] },
        whatsapp: str("WhatsApp com DDD (objetivo mensagens/whatsapp; se vazio usa o do painel)"),
        link: str("link de destino (objetivo trafego)"),
        orcamento_diario: { type: "number", description: "em reais por dia" },
        publico: S({ cidades: { type: "array", items: { type: "string" } }, estados: { type: "array", items: { type: "string" } }, raio_km: { type: "number" }, idade_min: { type: "number" }, idade_max: { type: "number" }, generos: { type: "string", enum: ["todos", "mulheres", "homens"] }, interesses: { type: "array", items: { type: "string" }, description: "interesses em português que existam na Meta" } }),
        anuncios: { type: "array", minItems: 1, maxItems: 3, items: S({ nome: str("nome do anúncio"), texto_principal: str("texto principal (até 400 caracteres)"), titulo: str("título (até 40)"), descricao: str("descrição (até 30)"), imagem_url: str("link público da imagem do criativo (opcional)"), video_url: str("link público de um vídeo MP4 para o anúncio (opcional; vertical 9:16 ou quadrado)"), reel: str("nome de um Reel da biblioteca do painel para usar como vídeo (opcional)"), prompt_imagem: str("descrição da foto para o painel gerar, sem texto na imagem (se não houver imagem_url)") }, ["texto_principal", "titulo"]) },
      }, ["nome_campanha", "objetivo", "orcamento_diario", "anuncios"]),
      run: async (a) => {
        const anuncios = [];
        for (const [i, x] of (a.anuncios ?? []).entries()) {
          let video_url: string | undefined = x.video_url || undefined;
          if (!video_url && x.reel) { const r = await prisma.reel.findFirst({ where: { title: { contains: String(x.reel), mode: "insensitive" }, videoUrl: { not: "" } } }); if (!r) throw new Error(`Reel "${x.reel}" não encontrado na biblioteca.`); video_url = r.videoUrl; }
          anuncios.push({ nome: x.nome || `Anúncio ${i + 1}`, texto_principal: x.texto_principal, titulo: x.titulo, descricao: x.descricao ?? "", prompt_imagem: x.prompt_imagem || a.nome_campanha, video_url, imagem: !video_url && x.imagem_url ? await toDataUrl(x.imagem_url) : undefined });
        }
        const p = a.publico ?? {};
        const plan: AdPlan = { nome_campanha: a.nome_campanha, objetivo: a.objetivo, destino_mensagens: a.destino_mensagens ?? (a.objetivo === "mensagens" ? "whatsapp" : undefined), link: a.link, whatsapp: a.whatsapp, site: a.link, orcamento_diario: Number(a.orcamento_diario) || 30, publico: { cidades: p.cidades ?? [], estados: p.estados ?? [], pais: "BR", raio_km: p.raio_km ?? 0, idade_min: p.idade_min ?? 18, idade_max: p.idade_max ?? 65, generos: p.generos ?? "todos", interesses: p.interesses ?? [] }, anuncios };
        const d = await createAdCampaign(plan);
        return { ok: true, campanha_id: d.campaignId, nome: d.name, orcamento_diario: d.budget, anuncios: d.adIds.length, status: "PAUSADA — mostre ao usuário e use trafego_publicar para ativar", painel: `${appUrl()}/trafego` };
      },
    },
    {
      name: "trafego_publicar", module: "trafego",
      description: "Ativa ou pausa uma campanha, um conjunto ou um anúncio (pelo id; use trafego_listar para achar). Só ative depois que o usuário confirmar.",
      inputSchema: S({ campanha_id: str("id da campanha"), ativar: { type: "boolean", description: "true = ativar, false = pausar" } }, ["campanha_id", "ativar"]),
      run: async (a) => {
        const mine = (await listDrafts()).some((d) => d.campaignId === a.campanha_id);
        if (mine) { const d = await publishCampaign(a.campanha_id, Boolean(a.ativar)); return { ok: true, campanha: d.name, status: d.status }; }
        const act = (await getConfig()).META_ADS_ACCOUNT_ID;
        await metaPost(String(a.campanha_id), { status: a.ativar ? "ACTIVE" : "PAUSED" }, await metaTokenForAccount(act));
        return { ok: true, status: a.ativar ? "ACTIVE" : "PAUSED" };
      },
    },
    {
      name: "trafego_listar", module: "trafego",
      description: "Lista campanhas, conjuntos ou anúncios da conta de anúncios selecionada, do mais recente ao mais antigo, com id, status (ACTIVE, PAUSED…), data de criação e campanha. Use antes de pausar, ativar ou excluir para saber exatamente quais são.",
      inputSchema: S({ nivel: { type: "string", enum: ["campanhas", "conjuntos", "anuncios"] }, status: str("opcional: ACTIVE, PAUSED, CAMPAIGN_PAUSED, ADSET_PAUSED, ARCHIVED… (separe por vírgula)") }, ["nivel"]),
      run: async (a) => { const { metaListObjects } = await import("./meta-ads"); const list = await metaListObjects(a.nivel, a.status || ""); return { total: list.length, itens: list }; },
    },
    {
      name: "trafego_excluir", module: "trafego",
      description: "EXCLUI campanhas, conjuntos ou anúncios da Meta pelos ids. Não dá para desfazer. Antes: use trafego_listar, mostre ao usuário a lista exata (nome, status, data) do que vai ser apagado e do que vai ficar, e só chame com confirmado=true depois que ele confirmar.",
      inputSchema: S({ ids: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 100 }, confirmado: { type: "boolean", description: "true só depois que o usuário confirmou a lista" } }, ["ids", "confirmado"]),
      run: async (a) => {
        if (!a.confirmado) throw new Error("Mostre a lista ao usuário e peça a confirmação antes de excluir.");
        const { metaDelete } = await import("./meta-ads");
        const act = (await getConfig()).META_ADS_ACCOUNT_ID;
        const token = await metaTokenForAccount(act);
        const ok: string[] = [], falhas: { id: string; erro: string }[] = [];
        for (const id of (a.ids as string[]).map(String)) { try { await metaDelete(id, token); ok.push(id); } catch (e) { falhas.push({ id, erro: (e as Error).message.slice(0, 200) }); } }
        await logActivity("claude", `Claude excluiu ${ok.length} item(ns) da Meta: ${ok.join(", ")}`).catch(() => {});
        return { excluidos: ok.length, ids_excluidos: ok, falhas };
      },
    },
    {
      name: "trafego_orcamento", module: "trafego",
      description: "Muda o orçamento diário (em reais) de uma campanha (orçamento na campanha) ou de um conjunto de anúncios (passe o id do conjunto). Confirme o valor com o usuário antes.",
      inputSchema: S({ id: str("id da campanha ou do conjunto"), orcamento_diario: { type: "number", description: "reais por dia" } }, ["id", "orcamento_diario"]),
      run: async (a) => {
        const v = Number(a.orcamento_diario);
        if (!(v >= 6)) throw new Error("Orçamento diário mínimo de R$ 6.");
        const act = (await getConfig()).META_ADS_ACCOUNT_ID;
        await metaPost(String(a.id), { daily_budget: Math.round(v * 100) }, await metaTokenForAccount(act));
        return { ok: true, orcamento_diario: v };
      },
    },
    {
      name: "estoque_ver", module: "vitrine",
      description: "Mostra o estoque dos produtos FÍSICOS da vitrine (digitais/SaaS/serviços são ilimitados) (quantidade, mínimo, esgotados e baixos) e a lista de produtos com id.",
      inputSchema: S({}),
      run: async () => {
        const { stockOverview } = await import("./stock");
        const all = await prisma.product.findMany({ select: { id: true, name: true, price: true, active: true, trackStock: true, stock: true }, orderBy: { position: "asc" } });
        return { ...(await stockOverview()), todos_os_produtos: all };
      },
    },
    {
      name: "estoque_movimentar", module: "vitrine",
      description: "Registra entrada de mercadoria, saída manual ou contagem (define o número exato) de um produto FÍSICO. Produtos digitais, SaaS, sites, cursos e mentorias são ilimitados e não têm estoque.",
      inputSchema: S({ produto_id: str("id do produto (use estoque_ver)"), acao: { type: "string", enum: ["entrada", "saida", "contagem"] }, quantidade: { type: "number" }, observacao: str("opcional"), produto_fisico: { type: "boolean", description: "true só se o usuário confirmou que é produto físico e quer ligar o estoque" } }, ["produto_id", "acao", "quantidade"]),
      run: async (a) => {
        const { moveStock, setStock } = await import("./stock");
        const prod = await prisma.product.findFirst({ where: { id: String(a.produto_id) } });
        if (!prod) throw new Error("Produto não encontrado.");
        if (!prod.trackStock) {
          if (!a.produto_fisico) throw new Error(`"${prod.name}" está cadastrado como digital/serviço (ilimitado, sem estoque). Só controle estoque se for produto físico: confirme com o usuário e chame de novo com produto_fisico=true.`);
          await prisma.product.update({ where: { id: prod.id }, data: { trackStock: true } });
        }
        const q = Math.round(Number(a.quantidade) || 0);
        const stock = a.acao === "contagem" ? await setStock(a.produto_id, Math.max(0, q), a.observacao) : await moveStock(a.produto_id, a.acao === "saida" ? -Math.abs(q) : Math.abs(q), a.acao === "saida" ? "ajuste" : "entrada", a.observacao ?? "");
        return { ok: true, estoque_atual: stock };
      },
    },
    {
      name: "especialista_pedir", module: "especialistas",
      description: "Pede um trabalho a um Especialista IA do painel (Escritório Virtual → Time de Especialistas): copywriter (Lucas), trafego (Rafael, lê a conta de anúncios), webdesigner (Camila), socialmedia (Bia, também GERA IMAGENS de criativos/banners/posts com gerar_imagem=true), juridico, contabil, vendas (Juliana, SPIN/storytelling), estrategista (Thiago), dev (Pedro, Desenvolvedor Web: sites, programas e apps; responde com o link pronto), video (Edu, Editor de Vídeo e Videomaker: roteiros, ganchos e plano de edição; a edição do vídeo em si o usuário faz na aba Estúdio do card do Edu). Use SEMPRE esta ferramenta quando o usuário pedir algo que um especialista faz (texto, criativo, banner, imagem, plano, análise). O resultado fica salvo no painel. Na resposta ao usuário diga QUEM fez e ONDE ver (campos quem_fez e onde_ver).",
      inputSchema: S({
        especialista: { type: "string", enum: ["copywriter", "trafego", "webdesigner", "socialmedia", "juridico", "contabil", "vendas", "estrategista", "dev", "video"] },
        pedido: str("o pedido completo, com todos os detalhes do usuário (para imagem: tema, textos que devem aparecer, cores, formato)"),
        gerar_imagem: { type: "boolean", description: "true para gerar a imagem (banner, post, criativo). Só com socialmedia." },
      }, ["especialista", "pedido"]),
      run: async (a) => {
        const { SPECIALISTS, specialistReply, specialistImage } = await import("./specialists");
        const sp = SPECIALISTS.find((x) => x.id === a.especialista);
        if (!sp) throw new Error("Especialista não encontrado.");
        const pedido = String(a.pedido ?? "").trim().slice(0, 4000);
        if (!pedido) throw new Error("Descreva o pedido.");
        const quem = `${sp.person} · ${sp.name}`;
        let reply = "", imageId: string | null = null, image: { data: string; mimeType: string } | null = null;
        if (a.gerar_imagem) {
          const url = await specialistImage(pedido);
          const m = /^data:([^;]+);base64,(.+)$/.exec(url);
          if (!m) throw new Error("A imagem não veio.");
          const st = await prisma.storedImage.create({ data: { organizationId: (await import("./context")).currentOrgId(), data: m[2], mimeType: m[1], prompt: `especialista:${sp.id}:${pedido}`.slice(0, 900) } });
          imageId = st.id; image = { data: m[2], mimeType: m[1] }; reply = "Criativo gerado.";
        } else {
          let extra = "";
          if (sp.id === "trafego" && (await getConfig()).META_ADS_ACCOUNT_ID) {
            try { const c: any = await metaCampaigns("max"); extra = `Conta: ${c.accountName}. Totais: ${JSON.stringify(c.totals)}. Campanhas: ${JSON.stringify(c.campaigns.slice(0, 20))}`; } catch { /* sem dados */ }
          }
          reply = await specialistReply(sp.id, [{ role: "user", text: pedido }], extra);
        }
        await prisma.specialistJob.create({ data: { organizationId: (await import("./context")).currentOrgId(), specialist: sp.id, request: pedido, reply, imageId } });
        const out: any = { ...(imageId ? { imagem_id: imageId, para_postar: "use instagram_postar_imagem com este imagem_id e uma legenda com CTA e hashtags" } : {}), quem_fez: quem, onde_ver: `Painel → Escritório → ${sp.id === "vendas" ? "Time de Vendas" : sp.id === "contabil" ? "Financeiro → Contador" : sp.id === "juridico" ? "Jurídico" : "Time de Marketing"} → ${sp.name} → aba "Feito pelo Claude"`, link: `${appUrl()}/especialistas?e=${sp.id}`, resposta: reply };
        if (image) out.__image = image;
        return out;
      },
    },
    {
      name: "treinar_ia",
      description: "Treina a IA que atende o WhatsApp/Instagram da empresa no painel. Passe as informações da empresa (o painel gera o prompt profissional) OU passe prompt_pronto se você mesmo escreveu o prompt. Com aplicar=true o prompt já passa a valer; senão só devolve para o usuário revisar. Pergunte ao usuário se é atendimento, prospecção ativa ou os dois.",
      inputSchema: S({
        empresa: str("nome da empresa"), ramo: str("ramo"), oferta: str("produtos/serviços com preços"), diferenciais: str("opcional"), publico: str("opcional"), operacao: str("endereço, horários, entrega e pagamento (opcional)"),
        modo: { type: "string", enum: ["atendimento", "prospeccao", "ambos"] },
        tarefas: { type: "array", items: { type: "string", enum: ["duvidas", "agendar", "vender", "qualificar", "orcamento", "pedidos", "recuperar", "posvenda", "humano"] } },
        tom: str("tom de voz (opcional)"), nomeIa: str("nome da assistente (opcional)"), regras: str("regras extras (opcional)"),
        prompt_pronto: str("prompt completo já escrito por você (opcional; se vier, ignora os outros campos)"),
        aplicar: { type: "boolean", description: "true = salvar como prompt da IA de atendimento agora" },
      }),
      run: async (a) => {
        const { generateBusinessPrompt } = await import("./prompt-builder");
        const prompt = a.prompt_pronto?.trim() ? String(a.prompt_pronto) : await generateBusinessPrompt({ ...a, modo: a.modo ?? "atendimento", empresa: a.empresa ?? "", oferta: a.oferta ?? "" });
        if (a.aplicar) await saveSettings({ AGENT_PROMPT: prompt, ...(a.nomeIa ? { AGENT_NAME: a.nomeIa } : {}) });
        return { ok: true, aplicado: Boolean(a.aplicar), prompt, onde_ver: `${appUrl()}/treinamento` };
      },
    },
    {
      name: "reels_listar", module: "marketing",
      description: "Lista os Reels guardados na biblioteca do painel (id, nome, legenda sugerida) e as últimas postagens no Instagram com status e link.",
      inputSchema: S({}),
      run: async () => {
        const { igPublishStatus } = await import("./ig-publish");
        const [reels, posts, ig] = await Promise.all([prisma.reel.findMany({ orderBy: { createdAt: "desc" } }), prisma.igPost.findMany({ orderBy: { createdAt: "desc" }, take: 15 }), igPublishStatus()]);
        return { instagram: ig, reels: reels.map((r) => ({ id: r.id, nome: r.title, legenda_sugerida: r.caption, pronto: Boolean(r.videoUrl) })), postagens: posts.map((p) => ({ id: p.id, reel: p.title, status: p.status, agendado_para: p.scheduledAt, publicado_em: p.publishedAt, link: p.permalink, erro: p.error || undefined })) };
      },
    },
    {
      name: "instagram_postar_reel", module: "marketing",
      description: "Publica um Reel da biblioteca no Instagram conectado ao painel, agora ou agendado. Antes de publicar, mostre a legenda ao usuário e confirme. Use reels_listar para achar o reel_id (ou passe o nome).",
      inputSchema: S({ reel_id: str("id do Reel (ou use nome)"), nome: str("nome do Reel, se não tiver o id"), legenda: str("legenda completa com CTA e hashtags"), quando: str("opcional: data e hora ISO (ex.: 2026-12-15T19:00:00-03:00). Vazio = agora") }, ["legenda"]),
      run: async (a) => {
        const { createIgPost } = await import("./ig-publish");
        let id = a.reel_id ? String(a.reel_id) : "";
        if (!id && a.nome) { const r = await prisma.reel.findFirst({ where: { title: { contains: String(a.nome), mode: "insensitive" } }, orderBy: { createdAt: "desc" } }); id = r?.id ?? ""; }
        if (!id) throw new Error("Reel não encontrado. Use reels_listar para ver os nomes.");
        const at = a.quando ? new Date(String(a.quando)) : null;
        if (at && Number.isNaN(at.getTime())) throw new Error("Data inválida.");
        const p: any = await createIgPost({ reelId: id, caption: String(a.legenda), at, by: "Claude" });
        if (p?.status === "error") throw new Error(p.error);
        return { status: p.status === "published" ? "publicado" : p.status === "pending" ? `agendado para ${new Date(p.scheduledAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "enviado: o Instagram está processando, sai em alguns minutos", link: p.permalink || undefined, postagem_id: p.id };
      },
    },
    {
      name: "instagram_postar_imagem", module: "marketing",
      description: "Posta no Instagram (post de imagem no feed) um criativo gerado pela Social Media (imagem_id que veio de especialista_pedir). Escreva a legenda com gancho, benefício, CTA e 8 a 12 hashtags, mostre ao usuário e só publique depois que ele confirmar. Pode agendar.",
      inputSchema: S({ imagem_id: str("imagem_id retornado por especialista_pedir"), legenda: str("legenda completa com CTA e hashtags"), quando: str("opcional: data e hora ISO (ex.: 2026-12-15T19:00:00-03:00). Vazio = agora") }, ["imagem_id", "legenda"]),
      run: async (a) => {
        const { createIgPost } = await import("./ig-publish");
        const at = a.quando ? new Date(String(a.quando)) : null;
        if (at && Number.isNaN(at.getTime())) throw new Error("Data inválida.");
        const p: any = await createIgPost({ imageId: String(a.imagem_id), caption: String(a.legenda), at, by: "Claude" });
        if (p?.status === "error") throw new Error(p.error);
        return { status: p.status === "published" ? "publicado" : p.status === "pending" ? `agendado para ${new Date(p.scheduledAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "enviado: o Instagram está processando", link: p.permalink || undefined, postagem_id: p.id };
      },
    },
    {
      name: "instagram_cancelar_agendamento", module: "marketing",
      description: "Cancela uma postagem agendada no Instagram que ainda não saiu (use reels_listar para ver o id).",
      inputSchema: S({ postagem_id: str("id da postagem") }, ["postagem_id"]),
      run: async (a) => {
        const p = await prisma.igPost.findUnique({ where: { id: String(a.postagem_id) } });
        if (!p || p.status !== "pending") throw new Error("Só dá para cancelar postagens agendadas que ainda não saíram.");
        await prisma.igPost.update({ where: { id: p.id }, data: { status: "canceled" } });
        return { ok: true };
      },
    },
    {
      name: "crm_contatos", module: "crm",
      description: "Lista contatos do CRM do painel (nome, WhatsApp, e-mail, etapa, etiquetas, origem). Filtre por busca, etiqueta ou etapa.",
      inputSchema: S({ busca: str("nome, telefone ou e-mail (opcional)"), etiqueta: str("opcional"), etapa: str("opcional"), limite: { type: "number", description: "padrão 50, máximo 500" } }),
      run: async (a) => {
        const where: any = {};
        if (a.busca) where.OR = ["name", "phone", "email"].map((f) => ({ [f]: { contains: String(a.busca), mode: "insensitive" } }));
        if (a.etapa) where.stage = { name: { contains: a.etapa, mode: "insensitive" } };
        let list = await prisma.contact.findMany({ where, include: { stage: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 2000 });
        if (a.etiqueta) { const t = String(a.etiqueta).toLowerCase(); list = list.filter((c: any) => (Array.isArray(c.tags) ? c.tags : []).some((x: any) => String(x).toLowerCase().includes(t))); }
        const lim = Math.min(500, Math.max(1, Number(a.limite) || 50));
        return { total: list.length, contatos: list.slice(0, lim).map((c: any) => ({ nome: c.name, whatsapp: c.phone, email: c.email, etapa: c.stage?.name, etiquetas: c.tags, origem: c.origin, criado: c.createdAt })) };
      },
    },
    {
      name: "whatsapp_enviar", module: "crm",
      description: "Envia UMA mensagem de WhatsApp pelo número conectado no painel para um contato. Para envio em massa use disparo_whatsapp. Confirme o texto com o usuário antes.",
      inputSchema: S({ whatsapp: str("número com DDD"), mensagem: str("texto") }, ["whatsapp", "mensagem"]),
      run: async (a) => {
        let to = String(a.whatsapp).replace(/\D/g, "");
        if (to.length === 10 || to.length === 11) to = `55${to}`;
        if (to.length < 12) throw new Error("WhatsApp inválido: informe com DDD.");
        await sendText(to, String(a.mensagem));
        return { ok: true, enviado_para: to };
      },
    },
  ];
}

function toolsFor(app: AppContext): Tool[] {
  const fromAlfred: Tool[] = alfredTools(app).filter((t) => t.name !== "abrir_tela").map((t) => ({ name: t.name, description: t.description.replace(/Alfred/g, "o painel"), inputSchema: t.parameters, module: t.module, run: t.run }));
  const extra = extraTools().filter((t) => !t.module || app.isMasterOrg || app.modules.includes(t.module as ModuleId));
  return [...extra, ...fromAlfred];
}

// Quem do painel executa cada ferramenta e onde o resultado aparece
const WHERE: Record<string, [string, string]> = {
  trafego_status: ["Gestor de tráfego do painel", "Painel → Marketing & Prospecção → Tráfego Pago"],
  trafego_metricas: ["Gestor de tráfego do painel", "Painel → Marketing & Prospecção → Tráfego Pago"],
  trafego_dados_completos: ["Gestor de tráfego do painel", "Painel → Marketing & Prospecção → Tráfego Pago"],
  trafego_analise_painel: ["Gestor de tráfego IA do painel", "Painel → Marketing & Prospecção → Tráfego Pago → Análise da IA"],
  trafego_criar_campanha: ["Gestor de tráfego do painel", "Painel → Marketing & Prospecção → Tráfego Pago → Campanhas criadas"],
  trafego_publicar: ["Gestor de tráfego do painel", "Painel → Marketing & Prospecção → Tráfego Pago"],
  trafego_listar: ["Gestor de tráfego do painel", "Painel → Marketing & Prospecção → Tráfego Pago (e no Gerenciador de Anúncios da Meta)"],
  trafego_excluir: ["Gestor de tráfego do painel", "Gerenciador de Anúncios da Meta (itens excluídos) e Painel → Tráfego Pago"],
  trafego_orcamento: ["Gestor de tráfego do painel", "Painel → Marketing & Prospecção → Tráfego Pago"],
  estoque_ver: ["Vitrine do painel", "Painel → Vendas & Produtos → Vitrine de Produtos"],
  estoque_movimentar: ["Vitrine do painel", "Painel → Vendas & Produtos → Vitrine de Produtos → estoque do produto (histórico)"],
  treinar_ia: ["Treinamento da IA", "Painel → Escritório Virtual → Treinamento da IA"],
  reels_listar: ["Reels & Instagram do painel", "Painel → Marketing & Prospecção → Reels & Instagram"],
  instagram_postar_reel: ["Reels & Instagram do painel", "Painel → Marketing & Prospecção → Reels & Instagram → Postagens (e no seu Instagram)"],
  instagram_postar_imagem: ["Bia · Social Media + Instagram do painel", "Painel → Marketing & Prospecção → Reels & Instagram → Postagens (e no seu Instagram)"],
  instagram_cancelar_agendamento: ["Reels & Instagram do painel", "Painel → Marketing & Prospecção → Reels & Instagram → Postagens"],
  crm_contatos: ["CRM do painel", "Painel → Atendimento → CRM Kanban"],
  whatsapp_enviar: ["WhatsApp conectado no painel", "Painel → Atendimento → Todas as conversas"],
  criar_site: ["Web Designer IA do painel", "Painel → Marketing & Prospecção → Criação de Sites"],
  oferecer_site_whatsapp: ["SDR de sites do painel", "Painel → Marketing & Prospecção → Criação de Sites"],
  criar_copy: ["Copywriter IA do painel", "Painel → resultado na conversa (copiar e colar)"],
  criar_anuncio: ["Gestor de tráfego IA do painel", "Painel → Marketing & Prospecção → Tráfego Pago"],
  disparo_whatsapp: ["Disparo WhatsApp do painel", "Painel → Marketing & Prospecção → Disparo WhatsApp → campanhas"],
  email_marketing: ["E-mail Marketing do painel", "Painel → Marketing & Prospecção → E-mail Marketing"],
  criar_funil: ["Funis de Vendas do painel", "Painel → Marketing & Prospecção → Funis de Vendas"],
};

const INSTRUCTIONS = "Você trabalha DENTRO do painel Scala AI do usuário: faça tudo que ele pedir usando as ferramentas do painel, em vez de fazer só na conversa. Para textos, criativos, banners, imagens, planos e análises, use especialista_pedir com o especialista certo (imagens: socialmedia com gerar_imagem=true). Para criar e postar um criativo: especialista_pedir (socialmedia, gerar_imagem=true) e depois instagram_postar_imagem com a legenda (CTA + hashtags) que você escreveu, após o usuário confirmar. Ao terminar, diga SEMPRE quem do painel fez (campo quem_fez) e onde ver no painel (campo onde_ver). Conector do painel Scala AI. Você opera o painel do usuário: tráfego pago na Meta (status, métricas, análise, listar, criar campanhas com criativos, publicar, pausar, excluir, orçamento), disparos de WhatsApp e e-mail, sites, funis, copy, CRM, Reels e postagem/agendamento no Instagram, estoque da vitrine e treinamento das IAs de atendimento/prospecção. Antes de gastar dinheiro (ativar campanha, mudar orçamento) ou enviar mensagens, confirme com o usuário. Campanhas novas nascem pausadas.";

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: any };

export async function handleRpc(orgId: string, msg: Rpc): Promise<object | null> {
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: msg.id ?? null, result });
  const err = (code: number, message: string) => ({ jsonrpc: "2.0", id: msg.id ?? null, error: { code, message } });
  if (msg.id === undefined || msg.id === null) return null; // notificação
  switch (msg.method) {
    case "initialize":
      {
        const b = await import("./beta");
        const beta = await withOrg(orgId, () => b.metaBetaFor(orgId)).catch(() => false);
        return ok({ protocolVersion: msg.params?.protocolVersion || "2025-06-18", capabilities: { tools: { listChanged: false } }, serverInfo: { name: "scala-ai", title: "Scala AI", version: "1.0.0" }, instructions: beta ? `${INSTRUCTIONS} ${b.BETA_AI_NOTE} Se o usuário pedir para postar no Instagram ou criar campanha, explique isso e ofereça preparar o conteúdo (texto, criativo, legenda) para ele postar ou subir manualmente.` : INSTRUCTIONS });
      }
    case "ping": return ok({});
    case "tools/list": {
      const tools = await withOrg(orgId, async () => toolsFor(await orgContext(orgId)));
      return ok({ tools: tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })) });
    }
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      return withOrg(orgId, async () => {
        const tool = toolsFor(await orgContext(orgId)).find((t) => t.name === name);
        if (!tool) return err(-32602, `Ferramenta desconhecida: ${name}`);
        try {
          const out: any = await tool.run(msg.params?.arguments ?? {});
          const img = out && typeof out === "object" ? out.__image : null;
          if (img) delete out.__image;
          const where = WHERE[name];
          const full = out && typeof out === "object" && !Array.isArray(out) && where && !out.onde_ver ? { ...out, quem_fez: where[0], onde_ver: where[1] } : out;
          await logActivity("claude", `Claude executou ${name}${full?.quem_fez ? ` (${full.quem_fez})` : ""}`).catch(() => {});
          const content: any[] = [{ type: "text", text: JSON.stringify(full, null, 1).slice(0, 90000) }];
          if (img && img.data.length < 4_500_000) content.push({ type: "image", data: img.data, mimeType: img.mimeType });
          return ok({ content });
        } catch (e) {
          const m = e instanceof Error ? e.message : String(e);
          await logActivity("claude", `Claude: erro em ${name}: ${m}`, "warn").catch(() => {});
          return ok({ content: [{ type: "text", text: `Erro: ${m}` }], isError: true });
        }
      });
    }
    case "resources/list": return ok({ resources: [] });
    case "prompts/list": return ok({ prompts: [] });
    default: return err(-32601, `Método não suportado: ${msg.method}`);
  }
}
