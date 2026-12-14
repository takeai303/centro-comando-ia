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
      description: "Cria uma campanha completa na Meta (campanha, conjunto com público e 1 a 3 anúncios com criativo) com o plano que VOCÊ escreveu. Ela é criada PAUSADA; depois de mostrar ao usuário, use trafego_publicar para ativar. Criativo: passe imagem_url (link público de uma imagem JPG/PNG) ou prompt_imagem para o painel gerar a imagem.",
      inputSchema: S({
        nome_campanha: str("nome da campanha"),
        objetivo: { type: "string", enum: ["mensagens", "trafego", "leads"], description: "mensagens = conversas no WhatsApp/Direct/Messenger; trafego = cliques para site; leads = formulário" },
        destino_mensagens: { type: "string", enum: ["whatsapp", "messenger", "instagram"] },
        whatsapp: str("WhatsApp com DDD (objetivo mensagens/whatsapp; se vazio usa o do painel)"),
        link: str("link de destino (objetivo trafego)"),
        orcamento_diario: { type: "number", description: "em reais por dia" },
        publico: S({ cidades: { type: "array", items: { type: "string" } }, estados: { type: "array", items: { type: "string" } }, raio_km: { type: "number" }, idade_min: { type: "number" }, idade_max: { type: "number" }, generos: { type: "string", enum: ["todos", "mulheres", "homens"] }, interesses: { type: "array", items: { type: "string" }, description: "interesses em português que existam na Meta" } }),
        anuncios: { type: "array", minItems: 1, maxItems: 3, items: S({ nome: str("nome do anúncio"), texto_principal: str("texto principal (até 400 caracteres)"), titulo: str("título (até 40)"), descricao: str("descrição (até 30)"), imagem_url: str("link público da imagem do criativo (opcional)"), prompt_imagem: str("descrição da foto para o painel gerar, sem texto na imagem (se não houver imagem_url)") }, ["texto_principal", "titulo"]) },
      }, ["nome_campanha", "objetivo", "orcamento_diario", "anuncios"]),
      run: async (a) => {
        const anuncios = [];
        for (const [i, x] of (a.anuncios ?? []).entries()) anuncios.push({ nome: x.nome || `Anúncio ${i + 1}`, texto_principal: x.texto_principal, titulo: x.titulo, descricao: x.descricao ?? "", prompt_imagem: x.prompt_imagem || a.nome_campanha, imagem: x.imagem_url ? await toDataUrl(x.imagem_url) : undefined });
        const p = a.publico ?? {};
        const plan: AdPlan = { nome_campanha: a.nome_campanha, objetivo: a.objetivo, destino_mensagens: a.destino_mensagens ?? (a.objetivo === "mensagens" ? "whatsapp" : undefined), link: a.link, whatsapp: a.whatsapp, site: a.link, orcamento_diario: Number(a.orcamento_diario) || 30, publico: { cidades: p.cidades ?? [], estados: p.estados ?? [], pais: "BR", raio_km: p.raio_km ?? 0, idade_min: p.idade_min ?? 18, idade_max: p.idade_max ?? 65, generos: p.generos ?? "todos", interesses: p.interesses ?? [] }, anuncios };
        const d = await createAdCampaign(plan);
        return { ok: true, campanha_id: d.campaignId, nome: d.name, orcamento_diario: d.budget, anuncios: d.adIds.length, status: "PAUSADA — mostre ao usuário e use trafego_publicar para ativar", painel: `${appUrl()}/trafego` };
      },
    },
    {
      name: "trafego_publicar", module: "trafego",
      description: "Ativa ou pausa uma campanha da conta de anúncios (pelo id da campanha). Só ative depois que o usuário confirmar.",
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

const INSTRUCTIONS = "Conector do painel Scala AI. Você opera o painel do usuário: tráfego pago na Meta (status, métricas, análise, criar campanhas com criativos, publicar, pausar, orçamento), disparos de WhatsApp e e-mail, sites, funis, copy, CRM, estoque da vitrine e treinamento das IAs de atendimento/prospecção. Antes de gastar dinheiro (ativar campanha, mudar orçamento) ou enviar mensagens, confirme com o usuário. Campanhas novas nascem pausadas.";

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: any };

export async function handleRpc(orgId: string, msg: Rpc): Promise<object | null> {
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: msg.id ?? null, result });
  const err = (code: number, message: string) => ({ jsonrpc: "2.0", id: msg.id ?? null, error: { code, message } });
  if (msg.id === undefined || msg.id === null) return null; // notificação
  switch (msg.method) {
    case "initialize":
      return ok({ protocolVersion: msg.params?.protocolVersion || "2025-06-18", capabilities: { tools: { listChanged: false } }, serverInfo: { name: "scala-ai", title: "Scala AI", version: "1.0.0" }, instructions: INSTRUCTIONS });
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
          const out = await tool.run(msg.params?.arguments ?? {});
          await logActivity("claude", `Claude executou ${name}`).catch(() => {});
          return ok({ content: [{ type: "text", text: JSON.stringify(out, null, 1).slice(0, 90000) }] });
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
