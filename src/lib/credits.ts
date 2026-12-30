// Créditos de IA: o cliente usa as chaves da Matriz (não precisa colar chave nenhuma) e cada uso desconta créditos.
// Cada plano traz créditos por mês (renovam todo mês); quem precisar de mais compra um pacote (Pix ou cartão, pelo Asaas da Matriz).
// Quem usa a própria chave não gasta créditos. A Matriz nunca gasta créditos.
import { prisma } from "./db";
import { currentOrgId, withSystem } from "./context";
import { getMasterConfig } from "./settings";

export type CreditKind = "texto" | "texto_pro" | "imagem" | "voz" | "pesquisa" | "audio" | "codigo" | "video";
// Custo de cada uso em créditos (a Matriz pode mudar em Configurações → CREDITS_COST, JSON)
export const DEFAULT_COST: Record<CreditKind, number> = { texto: 1, texto_pro: 5, imagem: 20, voz: 3, pesquisa: 30, audio: 1, codigo: 40, video: 30 };
// Créditos por mês de cada plano (CREDITS_PLAN, JSON) e pacotes extras (CREDITS_PACKS, JSON)
export const DEFAULT_PLAN: Record<string, number> = { essencial: 2000, negocio: 6000, agencia: 15000, empresa: 8000, start: 1000, "": 2000 };
export const DEFAULT_PACKS = [
  { id: "p1", credits: 3000, price: 29.9 },
  { id: "p2", credits: 10000, price: 79.9 },
  { id: "p3", credits: 30000, price: 197 },
];
export const LABEL: Record<CreditKind, string> = { texto: "Textos e respostas", texto_pro: "Entregas dos especialistas", imagem: "Imagens", voz: "Voz", pesquisa: "Pesquisas (Central e produtos)", audio: "Áudios transcritos", codigo: "Sites, apps e páginas (Pedro)", video: "Vídeos montados (Estúdio e Missão)" };

const month = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 7);
const json = <T,>(v: string | undefined, d: T): T => { try { return v ? { ...d, ...JSON.parse(v) } : d; } catch { return d; } };

async function rules() {
  const m = await getMasterConfig();
  let packs = DEFAULT_PACKS;
  try { const p = JSON.parse(m.CREDITS_PACKS || "null"); if (Array.isArray(p) && p.length) packs = p; } catch { /* padrão */ }
  return { cost: json(m.CREDITS_COST, DEFAULT_COST), plan: json(m.CREDITS_PLAN, DEFAULT_PLAN), packs };
}
export const creditPacks = async () => (await rules()).packs;

async function orgInfo(orgId: string) {
  return withSystem(() => prisma.organization.findUnique({ where: { id: orgId }, select: { isMaster: true, planTier: true, keysIncluded: true, name: true } }));
}

export async function balance(orgId = currentOrgId()) {
  const [org, r] = await Promise.all([orgInfo(orgId), rules()]);
  const allowance = Math.round((r.plan[org?.planTier ?? ""] ?? r.plan[""] ?? 2000) * (org?.keysIncluded ? 1.5 : 1));
  const mo = month();
  const rows = await withSystem(() => prisma.creditLedger.groupBy({ by: ["kind", "month"], where: { organizationId: orgId }, _sum: { amount: true } }));
  const sum = (f: (k: string, m: string) => boolean) => rows.filter((x) => f(x.kind, x.month)).reduce((a, x) => a + (x._sum.amount ?? 0), 0);
  const usedMonth = sum((k, m) => k === "uso" && m === mo);
  const bought = sum((k) => k === "compra");
  const usedExtra = sum((k) => k === "uso_extra");
  const monthLeft = Math.max(0, allowance - usedMonth);
  const extraLeft = bought - usedExtra;
  return { master: Boolean(org?.isMaster), allowance, usedMonth, monthLeft, extraLeft, total: monthLeft + extraLeft, month: mo };
}

// Antes de usar uma chave da Matriz: tem saldo? (com uma pequena carência para não cortar o atendimento no meio)
export async function assertCredits(kind: CreditKind) {
  const orgId = currentOrgId();
  const b = await balance(orgId);
  if (b.master) return;
  const cost = (await rules()).cost[kind] ?? 1;
  if (b.total - cost < -Math.round(b.allowance * 0.1)) {
    throw new Error("Seus créditos de IA deste mês acabaram. Compre um pacote em Sistema → Créditos de IA para continuar agora (ou espere virar o mês).");
  }
}

// Depois do uso: desconta (primeiro dos créditos do mês, depois dos comprados) e avisa em 80% e 100%
export async function chargeCredits(kind: CreditKind, note = "") {
  const orgId = currentOrgId();
  const b = await balance(orgId);
  if (b.master) return;
  const cost = (await rules()).cost[kind] ?? 1;
  const fromMonth = Math.min(cost, b.monthLeft);
  await withSystem(async () => {
    if (fromMonth > 0) await prisma.creditLedger.create({ data: { organizationId: orgId, month: b.month, kind: "uso", amount: fromMonth, source: kind, note: note.slice(0, 200) } });
    if (cost - fromMonth > 0) await prisma.creditLedger.create({ data: { organizationId: orgId, month: b.month, kind: "uso_extra", amount: cost - fromMonth, source: kind, note: note.slice(0, 200) } });
  });
  const pctBefore = b.allowance ? (b.allowance - b.total) / b.allowance : 0;
  const pctAfter = b.allowance ? (b.allowance - (b.total - cost)) / b.allowance : 0;
  for (const mark of [0.8, 1]) {
    if (pctBefore < mark && pctAfter >= mark) void warn(orgId, mark).catch(() => {});
  }
}

async function warn(orgId: string, mark: number) {
  const key = `CREDITS_WARN_${month()}_${mark}`;
  const done = await withSystem(() => prisma.setting.findUnique({ where: { organizationId_key: { organizationId: orgId, key } } }));
  if (done) return;
  await withSystem(() => prisma.setting.create({ data: { organizationId: orgId, key, value: "1", secret: false } }));
  const { notifyOrg } = await import("./billing");
  const { appUrl } = await import("./settings");
  const text = mark >= 1
    ? `⚠️ Seus créditos de IA deste mês acabaram.\n\nPara o seu time de IA continuar trabalhando agora, compre um pacote de créditos no painel: ${appUrl()}/creditos\n\nSe preferir, eles renovam sozinhos no começo do próximo mês.`
    : `🔔 Você já usou 80% dos créditos de IA deste mês.\n\nSe quiser garantir que nada pare, você pode comprar um pacote extra: ${appUrl()}/creditos`;
  await notifyOrg(orgId, mark >= 1 ? "Seus créditos de IA acabaram" : "80% dos créditos de IA usados", text);
}

// Pacote pago (webhook do Asaas da Matriz, referência "CRED_<pacote>_<cliente>"): soma os créditos uma vez só
export async function onCreditPayment(ref: string, paymentId: string) {
  const [, packId, ...rest] = ref.split("_");
  const orgId = rest.join("_");
  const pack = (await rules()).packs.find((p) => p.id === packId);
  if (!pack || !orgId) return "";
  return withSystem(async () => {
    const dup = await prisma.creditLedger.findFirst({ where: { organizationId: orgId, kind: "compra", note: paymentId } });
    if (dup) return "";
    await prisma.creditLedger.create({ data: { organizationId: orgId, month: month(), kind: "compra", amount: pack.credits, source: packId, note: paymentId } });
    const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { name: true } });
    return `🪙 ${pack.credits.toLocaleString("pt-BR")} créditos de IA liberados para ${org?.name ?? orgId}.`;
  });
}

// Uso do mês por tipo (para o cliente ver onde gastou)
export async function usageByKind(orgId = currentOrgId()) {
  const rows = await withSystem(() => prisma.creditLedger.groupBy({ by: ["source"], where: { organizationId: orgId, month: month(), kind: { in: ["uso", "uso_extra"] } }, _sum: { amount: true }, _count: true }));
  return rows.map((r) => ({ kind: r.source as CreditKind, label: LABEL[r.source as CreditKind] ?? r.source, credits: r._sum.amount ?? 0, uses: r._count })).sort((a, b) => b.credits - a.credits);
}

// Super Admin: quem gastou quanto no mês (para ver quem dá lucro e quem dá custo)
export async function usageAllOrgs() {
  const mo = month();
  const rows = await withSystem(() => prisma.creditLedger.groupBy({ by: ["organizationId", "kind"], where: { OR: [{ month: mo, kind: { in: ["uso", "uso_extra"] } }, { kind: "compra", month: mo }] }, _sum: { amount: true } }));
  const ids = [...new Set(rows.map((r) => r.organizationId))];
  const orgs = await withSystem(() => prisma.organization.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, planTier: true } }));
  return orgs.map((o) => {
    const used = rows.filter((r) => r.organizationId === o.id && r.kind !== "compra").reduce((a, r) => a + (r._sum.amount ?? 0), 0);
    const bought = rows.filter((r) => r.organizationId === o.id && r.kind === "compra").reduce((a, r) => a + (r._sum.amount ?? 0), 0);
    return { id: o.id, name: o.name, plan: o.planTier, used, bought };
  }).sort((a, b) => b.used - a.used);
}

