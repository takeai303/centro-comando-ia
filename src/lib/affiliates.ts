// Vendedores / afiliados da Matriz: indicação (?ref=CODIGO), split automático no Asaas pelo Wallet ID do vendedor
// e "Comissão Pendente de Wallet ID" quando o vendedor ainda não cadastrou a carteira.
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma, logActivity } from "./db";
import { withOrg, withSystem } from "./context";
import { MASTER_ORG_ID } from "./auth";
import { getMasterConfig, saveSettings, appUrl } from "./settings";
import { ownWalletId, updateSubscriptionSplit, type AsaasSplit } from "./asaas";
import { PLANS } from "./modules";

export const WALLET_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Vendedor ativo da Matriz pelo código do link (sem diferenciar maiúsculas)
export async function sellerByRef(ref: string) {
  const code = String(ref ?? "").trim();
  if (!code) return null;
  return withSystem(() => prisma.seller.findFirst({ where: { organizationId: MASTER_ORG_ID, active: true, code: { equals: code, mode: "insensitive" } } }));
}

// Wallet ID da conta Asaas da Matriz (guardado para não consultar toda hora)
export async function matrizWallet() {
  const c = await getMasterConfig();
  if (c.ASAAS_WALLET_ID) return c.ASAAS_WALLET_ID;
  const id = await withOrg(MASTER_ORG_ID, () => ownWalletId()).catch(() => "");
  if (id) await withOrg(MASTER_ORG_ID, () => saveSettings({ ASAAS_WALLET_ID: id })).catch(() => {});
  return id;
}

// Split do cliente indicado: só quando o vendedor tem Wallet ID válido e diferente da Matriz
export async function splitForOrg(orgId: string): Promise<{ split: AsaasSplit[] | undefined; status: "" | "active" | "pending" }> {
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId }, select: { referredBy: true } }));
  if (!org?.referredBy) return { split: undefined, status: "" };
  const s = await withSystem(() => prisma.seller.findUnique({ where: { id: org.referredBy } }));
  if (!s || !s.active || !(s.commissionPct > 0)) return { split: undefined, status: "" };
  if (!WALLET_RE.test(s.walletId)) return { split: undefined, status: "pending" };
  const own = await matrizWallet();
  if (own && own.toLowerCase() === s.walletId.toLowerCase()) return { split: undefined, status: "pending" };
  return { split: [{ walletId: s.walletId, percentualValue: s.commissionPct }], status: "active" };
}

// Webhook (contexto da Matriz): registra a comissão do vendedor no pagamento do cliente indicado
export async function attributePanelPayment(orgId: string, payment: { id: string; split?: unknown }) {
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: orgId }, select: { referredBy: true, name: true } }));
  if (!org?.referredBy) return;
  const s = await withSystem(() => prisma.seller.findUnique({ where: { id: org.referredBy } }));
  if (!s) return;
  const splitDone = Array.isArray(payment.split) && payment.split.length > 0;
  await prisma.payment.update({
    where: { id: payment.id },
    data: { sellerId: s.id, commissionPct: s.commissionPct, commissionStatus: splitDone ? "split" : "balance" },
  }).catch(() => {});
  // Sem split: a comissão entra no saldo do painel do vendedor na hora e libera para saque por Pix em 30 dias
  if (!splitDone) await logActivity("financeiro", `💰 Comissão de ${s.name} (${s.commissionPct}%) no saldo do painel – venda para ${org.name}${s.pixKey ? "" : " (vendedor ainda sem chave Pix)"}`);
}

// Vendedor salvou o Wallet ID: ativa o split nas próximas cobranças dos clientes que ele já indicou
export async function enableSplitsForSeller(sellerId: string) {
  const s = await withSystem(() => prisma.seller.findUnique({ where: { id: sellerId } }));
  if (!s || !WALLET_RE.test(s.walletId) || !(s.commissionPct > 0)) return 0;
  const orgs = await withSystem(() => prisma.organization.findMany({ where: { referredBy: sellerId, asaasSubId: { not: "" }, referralSplit: { not: "active" } }, select: { id: true, asaasSubId: true } }));
  let ok = 0;
  for (const o of orgs) {
    try {
      await withOrg(MASTER_ORG_ID, () => updateSubscriptionSplit(o.asaasSubId, [{ walletId: s.walletId, percentualValue: s.commissionPct }]));
      await withSystem(() => prisma.organization.update({ where: { id: o.id }, data: { referralSplit: "active" } }));
      ok++;
    } catch { /* fica pendente para acerto manual */ }
  }
  return ok;
}

// Links de venda do vendedor: os 4 planos (mensal/anual, chaves próprias/inclusas) com ?ref=CODIGO
export function planLinks(code: string, prices: Record<string, { monthly: number; yearly: number; monthlyKeys: number; yearlyKeys: number }>) {
  const ref = code.toLowerCase();
  const base = appUrl();
  const out: { group: string; name: string; price: number; period: string; url: string }[] = [
    { group: "Scala AI", name: "Página de vendas com vídeo (VSL)", price: 0, period: "", url: `${base}/oferta?ref=${ref}` },
    { group: "Scala AI", name: "Página com os 3 planos", price: 0, period: "", url: `${base}/planos?ref=${ref}` },
  ];
  for (const p of PLANS) {
    const pr = prices[p.id];
    const variants: [string, number, string, string][] = [["Mensal", pr.monthly, "mês", "ciclo=mensal"], ["Anual", pr.yearly, "ano", "ciclo=anual"]];
    if (p.keysOption) variants.push(["Mensal c/ chaves de IA", pr.monthlyKeys, "mês", "ciclo=mensal&chaves=1"], ["Anual c/ chaves de IA", pr.yearlyKeys, "ano", "ciclo=anual&chaves=1"]);
    for (const [label, price, period, q] of variants) out.push({ group: `Plano ${p.name}`, name: `${p.name} – ${label}`, price, period, url: `${base}/assinar/${p.id}?${q}&ref=${ref}` });
  }
  return out;
}

// Gera (ou troca) a senha do vendedor e garante o login dele no painel
export async function ensureSellerLogin(organizationId: string, seller: { id: string; name: string; email: string }) {
  const email = seller.email.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Cadastre o e-mail do vendedor para gerar o acesso.");
  const password = crypto.randomBytes(6).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 10);
  await withSystem(async () => {
    const other = await prisma.user.findUnique({ where: { email } });
    if (other && (other.organizationId !== organizationId || other.role !== "vendedor")) throw new Error("Este e-mail já é usado por outro usuário do sistema.");
    await prisma.user.deleteMany({ where: { organizationId, role: "vendedor", sellerId: seller.id, NOT: { email } } });
    if (other) await prisma.user.update({ where: { id: other.id }, data: { passwordHash, name: seller.name, sellerId: seller.id } });
    else await prisma.user.create({ data: { email, passwordHash, name: seller.name, role: "vendedor", sellerId: seller.id, organizationId } });
  });
  return { email, password };
}

export function accessMessage(d: { name: string; email: string; password: string; code: string; pct: number; links: { name: string; url: string }[] }) {
  const first = d.name.split(" ")[0];
  return `Olá ${first}! 🚀 Seu acesso de vendedor Scala AI está pronto.

🔐 Painel do vendedor: ${appUrl()}/login
E-mail: ${d.email}
Senha: ${d.password}

🏷️ Seu código: ${d.code.toLowerCase()} · comissão de ${d.pct}% em cada venda (inclusive nas renovações).

🔗 Seus links de venda:
${d.links.slice(0, 6).map((l) => `• ${l.name}: ${l.url}`).join("\n")}
(todos os links estão no seu painel, com botão de copiar e compartilhar)

✅ Como começar a vender hoje:
1. Entre no painel e cadastre o seu Wallet ID do Asaas para receber as comissões automaticamente a cada venda.
2. Envie o link da página de planos para empresas da sua lista (clínicas, imobiliárias, lojas, agências).
3. Toda assinatura feita pelo seu link aparece no seu painel com a sua comissão.`;
}
