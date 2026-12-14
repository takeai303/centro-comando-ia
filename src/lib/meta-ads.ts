// Tráfego Pago (Meta Ads): conexão da conta de anúncios por OAuth do Facebook e leitura das campanhas.
// O app da Meta (META_APP_ID / META_APP_SECRET) vem só das variáveis de ambiente do servidor.
// O token de cada cliente fica criptografado nas configurações da organização dele.
import crypto from "node:crypto";
import { getConfig, saveSettings, appUrl } from "./settings";

const VERSION = process.env.META_GRAPH_VERSION || "v27.0";
const GRAPH = `https://graph.facebook.com/${VERSION}`;

export const META_ADS_SCOPES = [
  "ads_management", "ads_read", "business_management", "pages_show_list",
  "pages_read_engagement", "pages_manage_ads", "pages_manage_metadata", "leads_retrieval", "instagram_basic",
];

export function metaCreds() {
  const appId = process.env.META_APP_ID || "";
  const appSecret = process.env.META_APP_SECRET || "";
  if (!appId || !appSecret) {
    const miss = [!appId && "META_APP_ID", !appSecret && "META_APP_SECRET"].filter(Boolean).join(" e ");
    throw new Error(`O servidor não está enxergando ${miss}. Confira o nome exato nas variáveis do Railway e faça um novo deploy.`);
  }
  return { appId, appSecret };
}

export const metaRedirect = (req?: Request) => `${appUrl(req)}/api/meta-ads/callback`;

export function metaAuthUrl(req: Request, state: string) {
  const { appId } = metaCreds();
  const p = new URLSearchParams({ client_id: appId, redirect_uri: metaRedirect(req), state, response_type: "code" });
  // Login do Facebook para Empresas usa uma "configuração" (config_id); sem ela, pede as permissões direto
  if (process.env.META_LOGIN_CONFIG_ID) p.set("config_id", process.env.META_LOGIN_CONFIG_ID);
  else p.set("scope", META_ADS_SCOPES.join(","));
  return `https://www.facebook.com/${VERSION}/dialog/oauth?${p}`;
}

type GraphErr = { error?: { message?: string; code?: number; error_subcode?: number; type?: string } };

function explain(e: GraphErr["error"]) {
  const msg = e?.message || "erro desconhecido";
  if (e?.code === 190) return "A conexão com o Facebook expirou ou foi removida. Clique em Conectar conta de anúncios de novo.";
  if (e?.code === 200 || e?.code === 10) return `Permissão negada pela Meta (${msg}). Reconecte e aceite todas as permissões.`;
  if (e?.code === 17 || e?.code === 4 || e?.code === 80004) return "A Meta limitou as consultas por alguns minutos. Tente de novo daqui a pouco.";
  return `Meta: ${msg}`;
}

async function graph<T>(path: string, params: Record<string, string> = {}, token?: string): Promise<T> {
  const u = new URL(path.startsWith("http") ? path : `${GRAPH}/${path.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  if (token) {
    u.searchParams.set("access_token", token);
    const { appSecret } = metaCreds();
    u.searchParams.set("appsecret_proof", crypto.createHmac("sha256", appSecret).update(token).digest("hex"));
  }
  const r = await fetch(u, { cache: "no-store", signal: AbortSignal.timeout(25000) });
  const j = (await r.json().catch(() => ({}))) as T & GraphErr;
  if (!r.ok || j.error) throw new Error(explain(j.error));
  return j;
}

// Troca o código pelo token e já transforma em token de longa duração (~60 dias)
export async function metaUserToken(code: string, req: Request) {
  const { appId, appSecret } = metaCreds();
  const short = await graph<{ access_token: string }>("oauth/access_token", { client_id: appId, client_secret: appSecret, redirect_uri: metaRedirect(req), code });
  const long = await graph<{ access_token: string; expires_in?: number }>("oauth/access_token", { grant_type: "fb_exchange_token", client_id: appId, client_secret: appSecret, fb_exchange_token: short.access_token }).catch(() => ({ access_token: short.access_token, expires_in: 3600 }));
  return long;
}

export { graph as metaGraph };

// POST na API da Meta (criar campanha, conjunto, criativo, anúncio, imagem). Mostra a mensagem amigável da Meta.
export async function metaPost<T>(path: string, params: Record<string, unknown>, token: string): Promise<T> {
  const { appSecret } = metaCreds();
  const form = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) form.set(k, typeof v === "string" ? v : JSON.stringify(v));
  form.set("access_token", token);
  form.set("appsecret_proof", crypto.createHmac("sha256", appSecret).update(token).digest("hex"));
  const r = await fetch(`${GRAPH}/${path.replace(/^\//, "")}`, { method: "POST", body: form, cache: "no-store", signal: AbortSignal.timeout(60000) });
  const j = (await r.json().catch(() => ({}))) as T & { error?: { message?: string; code?: number; error_subcode?: number; error_user_title?: string; error_user_msg?: string } };
  if (!r.ok || j.error) {
    const e = j.error;
    const cod = e?.code ? ` [${e.code}${e.error_subcode ? `/${e.error_subcode}` : ""}]` : "";
    throw new Error((e?.error_user_msg ? `Meta: ${e.error_user_title ? `${e.error_user_title}: ` : ""}${e.error_user_msg}` : explain(e)) + cod);
  }
  return j;
}
// Apaga um objeto (campanha, conjunto, anúncio) na Meta
export async function metaDelete(id: string, token: string) {
  const { appSecret } = metaCreds();
  const q = new URLSearchParams({ access_token: token, appsecret_proof: crypto.createHmac("sha256", appSecret).update(token).digest("hex") });
  const r = await fetch(`${GRAPH}/${id}?${q}`, { method: "DELETE", cache: "no-store", signal: AbortSignal.timeout(30000) });
  if (!r.ok) await metaPost(id, { status: "DELETED" }, token);
}
export async function metaTokenForAccount(accountId: string) { return tokenFor(accountId); }

// Lista campanhas, conjuntos ou anúncios da conta selecionada com status e data de criação (para o Claude gerenciar)
export async function metaListObjects(level: "campanhas" | "conjuntos" | "anuncios", status = "") {
  const act = (await getConfig()).META_ADS_ACCOUNT_ID;
  if (!act) throw new Error("Nenhuma conta de anúncios selecionada em Tráfego Pago.");
  const token = await tokenFor(act);
  const edge = level === "campanhas" ? "campaigns" : level === "conjuntos" ? "adsets" : "ads";
  const fields = level === "campanhas" ? "id,name,status,effective_status,objective,created_time,daily_budget"
    : level === "conjuntos" ? "id,name,status,effective_status,created_time,daily_budget,campaign{id,name}"
    : "id,name,status,effective_status,created_time,campaign{id,name},adset{id,name}";
  const params: Record<string, string> = { fields, limit: "200" };
  if (status) params.effective_status = JSON.stringify(status.split(",").map((x) => x.trim().toUpperCase()));
  const r = await graph<{ data: Record<string, any>[] }>(`${act.startsWith("act_") ? act : `act_${act}`}/${edge}`, params, token); // eslint-disable-line @typescript-eslint/no-explicit-any
  return (r.data ?? []).sort((a, b) => String(b.created_time).localeCompare(String(a.created_time))).map((o) => ({
    id: o.id, nome: o.name, status: o.effective_status ?? o.status, criado_em: o.created_time,
    ...(o.objective ? { objetivo: o.objective } : {}), ...(o.daily_budget ? { orcamento_diario: Number(o.daily_budget) / 100 } : {}),
    ...(o.campaign ? { campanha: o.campaign.name, campanha_id: o.campaign.id } : {}), ...(o.adset ? { conjunto: o.adset.name } : {}),
  }));
}

export async function metaExchange(code: string, req: Request) {
  const { appId, appSecret } = metaCreds();
  const short = await graph<{ access_token: string }>("oauth/access_token", { client_id: appId, client_secret: appSecret, redirect_uri: metaRedirect(req), code });
  const long = await graph<{ access_token: string; expires_in?: number }>("oauth/access_token", { grant_type: "fb_exchange_token", client_id: appId, client_secret: appSecret, fb_exchange_token: short.access_token }).catch(() => ({ access_token: short.access_token, expires_in: 3600 }));
  const me = await graph<{ id: string; name: string }>("me", { fields: "id,name" }, long.access_token);
  const exp = long.expires_in ? new Date(Date.now() + long.expires_in * 1000).toISOString() : "";
  await saveSettings({ META_ADS_TOKEN: long.access_token, META_ADS_TOKEN_EXP: exp, META_ADS_USER: me.name });
  // Se só existir uma conta de anúncios, já deixa escolhida
  const accs = await metaAccounts(long.access_token).catch(() => []);
  const cfg = await getConfig();
  if (!cfg.META_ADS_ACCOUNT_ID && accs.length) {
    const a = accs.find((x) => x.status === 1) ?? accs[0];
    await saveSettings({ META_ADS_ACCOUNT_ID: a.id, META_ADS_ACCOUNT_NAME: a.name, META_ADS_CURRENCY: a.currency });
  }
  return me.name;
}

// ---------- Conexões: a sua (principal) + as de clientes que autorizaram pelo link de convite ----------
export type MetaConn = { id: string; name: string; token: string; exp: string; at: string };
async function extraConns(): Promise<MetaConn[]> {
  const raw = (await getConfig()).META_ADS_EXTRA;
  if (!raw) return [];
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; }
}
async function allConns(): Promise<(MetaConn & { main: boolean })[]> {
  const cfg = await getConfig();
  const main = cfg.META_ADS_TOKEN ? [{ id: "main", name: cfg.META_ADS_USER || "Sua conta", token: cfg.META_ADS_TOKEN, exp: cfg.META_ADS_TOKEN_EXP || "", at: "", main: true }] : [];
  return [...main, ...(await extraConns()).map((c) => ({ ...c, main: false }))];
}
export async function metaAddClientConn(c: Omit<MetaConn, "id" | "at">) {
  const list = (await extraConns()).filter((x) => x.name !== c.name);
  list.push({ ...c, id: crypto.randomBytes(6).toString("hex"), at: new Date().toISOString() });
  await saveSettings({ META_ADS_EXTRA: JSON.stringify(list.slice(-200)) });
}
export async function metaRemoveConn(id: string) {
  const list = (await extraConns()).filter((x) => x.id !== id);
  await saveSettings({ META_ADS_EXTRA: list.length ? JSON.stringify(list) : "" });
}

// Qualquer token conectado (para a Biblioteca de Anúncios / Espião)
export async function metaAnyToken() {
  const c = (await allConns())[0];
  if (!c) throw new Error("Conecte uma conta do Facebook em Tráfego Pago para pesquisar dentro do painel.");
  return c.token;
}

async function token() {
  const cfg = await getConfig();
  return tokenFor(cfg.META_ADS_ACCOUNT_ID);
}
// Token que enxerga a conta de anúncios (da sua conexão ou da conexão do cliente)
const accCache = new Map<string, { at: number; accs: AdAccount[] }>();
async function connAccounts(c: MetaConn) {
  const hit = accCache.get(c.token);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.accs;
  const accs = await metaAccounts(c.token);
  accCache.set(c.token, { at: Date.now(), accs });
  return accs;
}
async function tokenFor(accountId: string) {
  const conns = await allConns();
  if (!conns.length) throw new Error("Conta de anúncios não conectada.");
  if (!accountId || conns.length === 1) return conns[0].token;
  for (const c of conns) { const accs = await connAccounts(c).catch(() => []); if (accs.some((a) => a.id === accountId)) return c.token; }
  return conns[0].token;
}

export const ACCOUNT_STATUS: Record<number, { label: string; tone: "ok" | "warn" | "bad" }> = {
  1: { label: "Ativa", tone: "ok" },
  2: { label: "Desativada", tone: "bad" },
  3: { label: "Pagamento pendente", tone: "warn" },
  7: { label: "Em análise de risco", tone: "warn" },
  8: { label: "Acerto pendente", tone: "warn" },
  9: { label: "Em período de carência", tone: "warn" },
  100: { label: "Fechamento pendente", tone: "bad" },
  101: { label: "Fechada", tone: "bad" },
};

export type AdAccount = { id: string; name: string; currency: string; status: number; spent: number; business: string; conn?: string; connName?: string };

export async function metaAccounts(tok?: string): Promise<AdAccount[]> {
  const t = tok ?? (await token());
  const j = await graph<{ data: { id: string; name: string; currency: string; account_status: number; amount_spent: string; business?: { name: string } }[] }>(
    "me/adaccounts", { fields: "name,currency,account_status,amount_spent,business{name}", limit: "200" }, t);
  return (j.data ?? []).map((a) => ({ id: a.id, name: a.name, currency: a.currency, status: a.account_status, spent: Number(a.amount_spent || 0) / 100, business: a.business?.name ?? "" }));
}

// Todas as contas de anúncio de todas as conexões (sem repetir)
export async function metaAllAccounts() {
  const out: AdAccount[] = []; const errors: string[] = [];
  for (const c of await allConns()) {
    try { for (const a of await connAccounts(c)) if (!out.some((x) => x.id === a.id)) out.push({ ...a, conn: c.id, connName: c.main ? "Você" : c.name }); }
    catch (e) { errors.push(`${c.main ? "Sua conexão" : c.name}: ${(e as Error).message}`); }
  }
  return { accounts: out, errors };
}

export async function metaStatus() {
  const cfg = await getConfig();
  let configured = true, configError = "";
  try { metaCreds(); } catch (e) { configured = false; configError = (e as Error).message; }
  const conns = await allConns();
  if (!conns.length) return { configured, configError, connected: false as const };
  const daysLeftOf = (e: string) => (e ? Math.ceil((new Date(e).getTime() - Date.now()) / 86400000) : null);
  const { accounts, errors } = await metaAllAccounts();
  return {
    configured, connected: true as const, user: cfg.META_ADS_USER || conns[0].name, accountId: cfg.META_ADS_ACCOUNT_ID, accountName: cfg.META_ADS_ACCOUNT_NAME, currency: cfg.META_ADS_CURRENCY || "BRL",
    daysLeft: daysLeftOf(cfg.META_ADS_TOKEN_EXP || ""), accounts, error: errors.join(" · "),
    connections: conns.map((c) => ({ id: c.id, name: c.main ? `${c.name} (você)` : c.name, main: c.main, daysLeft: daysLeftOf(c.exp), accounts: accounts.filter((a) => a.conn === c.id).length })),
  };
}

export async function metaSelectAccount(id: string) {
  const a = (await metaAllAccounts()).accounts.find((x) => x.id === id);
  if (!a) throw new Error("Conta de anúncios não encontrada nas suas conexões.");
  await saveSettings({ META_ADS_ACCOUNT_ID: a.id, META_ADS_ACCOUNT_NAME: a.name, META_ADS_CURRENCY: a.currency });
  return a;
}

export async function metaDisconnect() {
  await saveSettings({ META_ADS_TOKEN: "", META_ADS_TOKEN_EXP: "", META_ADS_USER: "", META_ADS_ACCOUNT_ID: "", META_ADS_ACCOUNT_NAME: "", META_ADS_CURRENCY: "" });
}

// Visão de agência: números de todas as contas no período (como um Business Manager)
export async function metaOverview(periodKey: string) {
  const preset = PERIODS[periodKey] ?? "last_30d";
  const { accounts, errors } = await metaAllAccounts();
  const conns = await allConns();
  const tokOf = (a: AdAccount) => conns.find((c) => c.id === a.conn)?.token ?? conns[0]?.token;
  const rows = await Promise.all(accounts.slice(0, 80).map(async (a) => {
    try {
      const j = await graph<{ data: InsightRow[] }>(`${a.id}/insights`, { date_preset: preset, fields: "spend,impressions,clicks,inline_link_clicks,ctr,actions,action_values" }, tokOf(a));
      const r = j.data?.[0];
      const spend = Number(r?.spend ?? 0);
      const leads = sumOf(r?.actions, LEAD), messages = sumOf(r?.actions, MSG), purchases = sumOf(r?.actions, BUY), revenue = sumOf(r?.action_values, BUY);
      const results = purchases || leads || messages;
      return { ...a, spend, leads, messages, purchases, revenue, ctr: Number(r?.ctr ?? 0), cpa: results ? spend / results : null, roas: spend && revenue ? revenue / spend : null, resultLabel: purchases ? "vendas" : leads ? "leads" : messages ? "conversas" : "" , results };
    } catch { return { ...a, spend: 0, leads: 0, messages: 0, purchases: 0, revenue: 0, ctr: 0, cpa: null, roas: null, resultLabel: "", results: 0, error: true }; }
  }));
  rows.sort((x, y) => y.spend - x.spend);
  return { period: periodKey, accounts: rows, errors, totalSpend: rows.reduce((t, r) => t + r.spend, 0) };
}

// Convite para o cliente autorizar a conta de anúncios dele (link público assinado, vale 7 dias)
export function metaInviteToken(orgId: string) {
  const ts = Date.now().toString(36);
  const sig = crypto.createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`mi:${orgId}:${ts}`).digest("hex").slice(0, 20);
  return `${orgId}~${ts}~${sig}`;
}
export function checkMetaInvite(tok: string) {
  const [org, ts, sig] = String(tok || "").split("~");
  if (!org || !ts || !sig) return null;
  const exp = crypto.createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`mi:${org}:${ts}`).digest("hex").slice(0, 20);
  if (exp !== sig || Date.now() - parseInt(ts, 36) > 7 * 86400_000) return null;
  return org;
}

// ---------- Leitura das campanhas ----------
type Action = { action_type: string; value: string };
type InsightRow = { campaign_id: string; campaign_name: string; spend?: string; impressions?: string; reach?: string; clicks?: string; inline_link_clicks?: string; ctr?: string; cpc?: string; cpm?: string; frequency?: string; actions?: Action[]; action_values?: Action[] };

const LEAD = ["lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead", "leadgen_grouped"];
const MSG = ["onsite_conversion.messaging_conversation_started_7d"];
const BUY = ["purchase", "offsite_conversion.fb_pixel_purchase", "omni_purchase"];
const sumOf = (acts: Action[] | undefined, types: string[]) => {
  // pega o primeiro tipo encontrado (a Meta repete o mesmo resultado em tipos diferentes)
  for (const t of types) { const a = acts?.find((x) => x.action_type === t); if (a) return Number(a.value) || 0; }
  return 0;
};

export const PERIODS: Record<string, string> = { hoje: "today", ontem: "yesterday", "7d": "last_7d", "14d": "last_14d", "30d": "last_30d", mes: "this_month", "90d": "last_90d", ano: "this_year", max: "maximum" };

export type CampaignRow = {
  id: string; name: string; status: string; objective: string; budget: number | null; budgetType: "diário" | "total" | "";
  spend: number; impressions: number; reach: number; clicks: number; ctr: number; cpc: number; cpm: number; frequency: number;
  leads: number; messages: number; purchases: number; revenue: number; roas: number | null; result: number; resultLabel: string; costPerResult: number | null;
  alerts: { tone: "bad" | "warn" | "ok"; text: string }[];
};

export async function metaCampaigns(periodKey: string) {
  const cfg = await getConfig();
  const act = cfg.META_ADS_ACCOUNT_ID;
  const t = await tokenFor(act);
  if (!act) throw new Error("Escolha a conta de anúncios.");
  const preset = PERIODS[periodKey] ?? "maximum";
  const [camps, ins] = await Promise.all([
    graph<{ data: { id: string; name: string; status: string; effective_status: string; objective: string; daily_budget?: string; lifetime_budget?: string }[] }>(
      `${act}/campaigns`, { fields: "name,status,effective_status,objective,daily_budget,lifetime_budget", limit: "200" }, t),
    graph<{ data: InsightRow[] }>(`${act}/insights`, { level: "campaign", date_preset: preset, limit: "200", fields: "campaign_id,campaign_name,spend,impressions,reach,clicks,inline_link_clicks,ctr,cpc,cpm,frequency,actions,action_values" }, t),
  ]);
  const byId = new Map((ins.data ?? []).map((r) => [r.campaign_id, r]));
  const rows: CampaignRow[] = (camps.data ?? []).map((c) => {
    const r = byId.get(c.id);
    const spend = Number(r?.spend ?? 0), impressions = Number(r?.impressions ?? 0), clicks = Number(r?.inline_link_clicks ?? r?.clicks ?? 0);
    const leads = sumOf(r?.actions, LEAD), messages = sumOf(r?.actions, MSG), purchases = sumOf(r?.actions, BUY), revenue = sumOf(r?.action_values, BUY);
    const obj = c.objective || "";
    let result = 0, resultLabel = "cliques";
    if (/LEAD/.test(obj) && leads) { result = leads; resultLabel = "leads"; }
    else if (/SALES|CONVERSIONS/.test(obj) && purchases) { result = purchases; resultLabel = "vendas"; }
    else if (messages) { result = messages; resultLabel = "conversas"; }
    else if (leads) { result = leads; resultLabel = "leads"; }
    else if (purchases) { result = purchases; resultLabel = "vendas"; }
    else { result = clicks; resultLabel = "cliques"; }
    const budget = c.daily_budget ? Number(c.daily_budget) / 100 : c.lifetime_budget ? Number(c.lifetime_budget) / 100 : null;
    return {
      id: c.id, name: c.name, status: c.effective_status || c.status, objective: obj, budget, budgetType: c.daily_budget ? "diário" : c.lifetime_budget ? "total" : "",
      spend, impressions, reach: Number(r?.reach ?? 0), clicks, ctr: Number(r?.ctr ?? 0), cpc: Number(r?.cpc ?? 0), cpm: Number(r?.cpm ?? 0), frequency: Number(r?.frequency ?? 0),
      leads, messages, purchases, revenue, roas: spend && revenue ? revenue / spend : null, result, resultLabel, costPerResult: result ? spend / result : null, alerts: [],
    };
  });
  // Diagnóstico simples (a análise com IA vem no próximo passo)
  const withRes = rows.filter((r) => r.costPerResult && r.resultLabel !== "cliques");
  const avgCost = withRes.length ? withRes.reduce((a, r) => a + r.spend, 0) / withRes.reduce((a, r) => a + r.result, 0) : 0;
  for (const r of rows) {
    if (!r.spend) continue;
    if (r.resultLabel === "cliques" && r.spend > 0 && !r.leads && !r.messages && !r.purchases) r.alerts.push({ tone: "warn", text: "Gastando sem gerar leads, conversas ou vendas" });
    if (avgCost && r.costPerResult && r.resultLabel !== "cliques" && r.costPerResult > avgCost * 1.6) r.alerts.push({ tone: "bad", text: `Custo por ${r.resultLabel.slice(0, -1)} bem acima da média da conta` });
    if (avgCost && r.costPerResult && r.resultLabel !== "cliques" && r.costPerResult < avgCost * 0.7 && r.result >= 3) r.alerts.push({ tone: "ok", text: "Melhor custo da conta: vale aumentar a verba aos poucos" });
    if (r.impressions > 1000 && r.ctr < 0.8) r.alerts.push({ tone: "warn", text: "Poucas pessoas clicam (CTR baixo): o criativo precisa melhorar" });
    if (r.frequency > 3.5) r.alerts.push({ tone: "warn", text: "Mesmo público vendo muitas vezes (frequência alta): troque o criativo ou o público" });
  }
  rows.sort((a, b) => b.spend - a.spend || (a.status === "ACTIVE" ? -1 : 1));
  const tot = rows.reduce((a, r) => ({ spend: a.spend + r.spend, impressions: a.impressions + r.impressions, clicks: a.clicks + r.clicks, leads: a.leads + r.leads, messages: a.messages + r.messages, purchases: a.purchases + r.purchases, revenue: a.revenue + r.revenue, reach: a.reach + r.reach }), { spend: 0, impressions: 0, clicks: 0, leads: 0, messages: 0, purchases: 0, revenue: 0, reach: 0 });
  return { period: periodKey, currency: cfg.META_ADS_CURRENCY || "BRL", accountName: cfg.META_ADS_ACCOUNT_NAME, totals: { ...tot, ctr: tot.impressions ? (tot.clicks / tot.impressions) * 100 : 0, cpl: tot.leads ? tot.spend / tot.leads : null, costPerMessage: tot.messages ? tot.spend / tot.messages : null, cpa: tot.purchases ? tot.spend / tot.purchases : null, roas: tot.spend && tot.revenue ? tot.revenue / tot.spend : null }, campaigns: rows };
}

// ---------- Dados completos para a análise da IA (conjuntos, anúncios e evolução mês a mês) ----------
type LevelRow = InsightRow & { adset_id?: string; adset_name?: string; ad_id?: string; ad_name?: string; date_start?: string };
const LEVEL_FIELDS = "campaign_id,campaign_name,spend,impressions,reach,clicks,inline_link_clicks,ctr,cpc,cpm,frequency,actions,action_values";

function metricsOf(r: LevelRow) {
  const spend = Number(r.spend ?? 0), impressions = Number(r.impressions ?? 0), clicks = Number(r.inline_link_clicks ?? r.clicks ?? 0);
  const leads = sumOf(r.actions, LEAD), messages = sumOf(r.actions, MSG), purchases = sumOf(r.actions, BUY), revenue = sumOf(r.action_values, BUY);
  const conv = purchases || leads || messages;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return {
    gasto: r2(spend), impressoes: impressions, alcance: Number(r.reach ?? 0), cliques_link: clicks,
    ctr: r2(Number(r.ctr ?? 0)), cpc: r2(clicks ? spend / clicks : 0), cpm: r2(Number(r.cpm ?? 0)), frequencia: r2(Number(r.frequency ?? 0)),
    compras: purchases, leads, conversas: messages, faturamento: r2(revenue),
    cpa: conv ? r2(spend / conv) : null, roas: spend && revenue ? r2(revenue / spend) : null,
    taxa_conversao_clique: clicks && conv ? r2((conv / clicks) * 100) : null,
  };
}

export async function metaDeepData(periodKey: string) {
  const cfg = await getConfig();
  const act = cfg.META_ADS_ACCOUNT_ID;
  const t = await tokenFor(act);
  if (!act) throw new Error("Escolha a conta de anúncios.");
  const preset = PERIODS[periodKey] ?? "maximum";
  const camp = await metaCampaigns(periodKey);
  const [adsets, ads, monthly, adMeta] = await Promise.all([
    graph<{ data: LevelRow[] }>(`${act}/insights`, { level: "adset", date_preset: preset, limit: "300", fields: `${LEVEL_FIELDS},adset_id,adset_name` }, t).catch(() => ({ data: [] as LevelRow[] })),
    graph<{ data: LevelRow[] }>(`${act}/insights`, { level: "ad", date_preset: preset, limit: "300", fields: `${LEVEL_FIELDS},adset_name,ad_id,ad_name` }, t).catch(() => ({ data: [] as LevelRow[] })),
    graph<{ data: LevelRow[] }>(`${act}/insights`, { level: "account", date_preset: preset, time_increment: "monthly", limit: "60", fields: LEVEL_FIELDS }, t).catch(() => ({ data: [] as LevelRow[] })),
    graph<{ data: { id: string; status: string; effective_status: string; creative?: { thumbnail_url?: string; title?: string; body?: string } }[] }>(
      `${act}/ads`, { fields: "effective_status,status,creative{thumbnail_url,title,body}", limit: "300" }, t).catch(() => ({ data: [] as never[] })),
  ]);
  const adInfo = new Map(adMeta.data.map((a) => [a.id, a]));
  return {
    conta: cfg.META_ADS_ACCOUNT_NAME, moeda: cfg.META_ADS_CURRENCY || "BRL", periodo: periodKey,
    totais: camp.totals,
    campanhas: camp.campaigns.map((c) => ({ id: c.id, nome: c.name, status: c.status, objetivo: c.objective, verba: c.budget, tipo_verba: c.budgetType, resultado: c.resultLabel, ...metricsOf({ campaign_id: c.id, campaign_name: c.name, spend: String(c.spend), impressions: String(c.impressions), reach: String(c.reach), inline_link_clicks: String(c.clicks), ctr: String(c.ctr), cpm: String(c.cpm), frequency: String(c.frequency), actions: [{ action_type: "purchase", value: String(c.purchases) }, { action_type: "lead", value: String(c.leads) }, { action_type: "onsite_conversion.messaging_conversation_started_7d", value: String(c.messages) }], action_values: [{ action_type: "purchase", value: String(c.revenue) }] }) })),
    conjuntos: adsets.data.map((r) => ({ id: r.adset_id, nome: r.adset_name, campanha: r.campaign_name, ...metricsOf(r) })),
    anuncios: ads.data.map((r) => {
      const m = adInfo.get(r.ad_id ?? "");
      return { id: r.ad_id, nome: r.ad_name, conjunto: r.adset_name, campanha: r.campaign_name, status: m?.effective_status ?? "", miniatura: m?.creative?.thumbnail_url ?? "", titulo: m?.creative?.title ?? "", texto: (m?.creative?.body ?? "").slice(0, 300), ...metricsOf(r) };
    }),
    mes_a_mes: monthly.data.map((r) => ({ mes: (r.date_start ?? "").slice(0, 7), ...metricsOf(r) })),
  };
}
