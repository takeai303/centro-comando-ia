// Compra do painel feita ANTES do cadastro (Hotmart, PerfectPay ou outro checkout):
// guarda o plano comprado pelo e-mail/WhatsApp e, quando a pessoa criar a conta, entrega exatamente esse plano.
import { withOrg } from "./context";
import { MASTER_ORG_ID } from "./auth";
import { getConfig, saveSettings, appUrl } from "./settings";
import { DEFAULT_PLAN_PRICES, PROMO, planRank, type PlanTier } from "./modules";

export type PendingPurchase = { email: string; phone: string; name: string; tier: PlanTier; keys: boolean; cycle: "mensal" | "anual"; product: string; value: number; at: string; ref: string };

const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Descobre o plano pelo nome do produto e, se não der, pelo valor pago
export function detectPlan(product: string, value: number): { tier: PlanTier; keys: boolean; cycle: "mensal" | "anual" } | null {
  const n = norm(product);
  const cycle = /anual|annual|12\s*meses|1\s*ano|yearly/.test(n) ? "anual" : "mensal";
  const keysByName = /chave(s)? inclusa|com chave|keys/.test(n);
  let tier: PlanTier | null = null;
  if (/\bstart\b/.test(n)) tier = "start";
  else if (/autonomo|essencial/.test(n)) tier = "essencial";
  else if (/\bpme\b|negocio|pequena|media/.test(n)) tier = "negocio";
  else if (/agencia|grande empresa/.test(n)) tier = "agencia";
  if (tier === "essencial") return { tier, keys: true, cycle }; // Autônomo sempre com a IA da Matriz
  if (tier) {
    const p = DEFAULT_PLAN_PRICES[tier];
    const keys = keysByName || (value > 0 && (cycle === "anual" ? p.yearlyKeys : p.monthlyKeys) > 0 && Math.abs(value - (cycle === "anual" ? p.yearlyKeys : p.monthlyKeys)) < 1);
    return { tier, keys, cycle };
  }
  if (!(value > 0)) return null;
  // Mentoria Black Arkan Lancha: vem com 12 meses do painel completo
  if (/lancha|yacht/i.test(product) || Math.abs(value - 10846) < 1) return { tier: "agencia", keys: false, cycle: "anual" };
  if (Math.abs(value - PROMO.first) < 0.5 || Math.abs(value - PROMO.then) < 0.5) return { tier: "essencial", keys: true, cycle: "mensal" };
  for (const t of ["start", "essencial", "negocio", "agencia"] as PlanTier[]) {
    const p = DEFAULT_PLAN_PRICES[t];
    for (const [v, k, c] of [[p.monthly, false, "mensal"], [p.yearly, false, "anual"], [p.monthlyKeys, true, "mensal"], [p.yearlyKeys, true, "anual"]] as const) {
      if (v > 0 && Math.abs(value - v) < 1) return { tier: t, keys: k, cycle: c };
    }
  }
  return null;
}

async function list(): Promise<PendingPurchase[]> {
  return withOrg(MASTER_ORG_ID, async () => { try { const v = JSON.parse((await getConfig()).PANEL_PENDING_PURCHASES || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } });
}
async function write(l: PendingPurchase[]) { await withOrg(MASTER_ORG_ID, () => saveSettings({ PANEL_PENDING_PURCHASES: JSON.stringify(l.slice(-300)) })); }

export async function addPendingPurchase(p: PendingPurchase) {
  const l = await list();
  if (l.some((x) => x.ref === p.ref)) return false;
  await write([...l, p]);
  return true;
}

// Usado no cadastro: acha a compra pelo e-mail (ou pelo WhatsApp); remove só depois que a conta for criada
export async function findPendingPurchase(email: string, phone: string) {
  const ph = phone.replace(/\D/g, "").slice(-11);
  // Comprou mais de um plano (entrada + upsell/downsell): vale o maior
  const all = (await list()).filter((x) => x.email === email.toLowerCase() || (ph.length >= 10 && x.phone.replace(/\D/g, "").slice(-11) === ph));
  return all.sort((a, b) => planRank(b.tier) - planRank(a.tier))[0] ?? null;
}
// Depois do cadastro: tira todas as compras guardadas desse e-mail/WhatsApp
export async function removePendingFor(email: string, phone: string) {
  const ph = phone.replace(/\D/g, "").slice(-11);
  await write((await list()).filter((x) => !(x.email === email.toLowerCase() || (ph.length >= 10 && x.phone.replace(/\D/g, "").slice(-11) === ph))));
}
export async function removePendingPurchase(ref: string) { await write((await list()).filter((x) => x.ref !== ref)); }

// Mensagem de compra aprovada (WhatsApp e e-mail)
export function welcomeText(name: string, extra = "") {
  const first = (name || "").trim().split(/\s+/)[0];
  return `Sua Compra Foi Aprovada! Bem-vindo à Scala AI

Olá${first ? ` ${first}` : ""}! Estamos felizes em informar que sua compra foi aprovada com sucesso! 🎉

Você acaba de dar um passo importante rumo à automação completa dos seus processos comerciais com a Scala AI. Estamos prontos para apoiar sua empresa 24/7, garantindo eficiência, produtividade e resultados concretos.

Próximos Passos:
1. Acesso à Plataforma: através desse link ${appUrl()}/primeiro-acesso crie suas credenciais (use o mesmo e-mail da compra) de acesso. Se precisar de ajuda, nossa equipe de suporte está à disposição.
2. Recursos e Suporte: explore nossos materiais de suporte dentro da plataforma com tutoriais em vídeo e aproveite ao máximo todas as funcionalidades que a Scala AI oferece.

Prepare-se para ver melhorias significativas na eficiência e produtividade do seu negócio.${extra ? `\n\n${extra}` : ""}

Agradecemos pela confiança na Scala AI. Estamos animados para fazer parte da sua jornada de sucesso! Se tiver qualquer dúvida, não hesite em nos contatar.

Atenciosamente,
Diego Rodrigues
CEO Scala AI GLOBAL TECH`;
}
