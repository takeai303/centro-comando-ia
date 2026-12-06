import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId, withSystem } from "@/lib/context";

export const dynamic = "force-dynamic";
import { sellerData, type SellerInput } from "@/lib/sellers";
import { sellerCode } from "@/lib/sales";
import { ensureSellerLogin } from "@/lib/affiliates";

export const GET = api(async () => {
  const organizationId = currentOrgId();
  const list = await prisma.seller.findMany({ where: { organizationId }, orderBy: [{ active: "desc" }, { name: "asc" }] });
  // Vendedores antigos ganham um código para os links personalizados
  const used = new Set(list.map((s) => s.code).filter(Boolean));
  for (const s of list.filter((x) => !x.code)) {
    let code = sellerCode(s.name);
    for (let i = 2; used.has(code); i++) code = `${sellerCode(s.name)}${i}`;
    used.add(code);
    s.code = code;
    await prisma.seller.update({ where: { id: s.id }, data: { code } }).catch(() => {});
  }
  // Comissão Pendente de Wallet ID (vendas feitas antes do vendedor cadastrar a carteira)
  const pend = await prisma.payment.findMany({ where: { organizationId, commissionStatus: "pending_wallet" }, select: { sellerId: true, value: true, commissionPct: true } });
  const logins = await withSystem(() => prisma.user.findMany({ where: { organizationId, role: "vendedor" }, select: { sellerId: true, email: true } }));
  return list.map((s) => {
    const mine = pend.filter((p) => p.sellerId === s.id);
    return { ...s, pendingCommission: mine.reduce((t, p) => t + (p.value * (p.commissionPct ?? s.commissionPct)) / 100, 0), pendingCount: mine.length, login: logins.find((l) => l.sellerId === s.id)?.email ?? "" };
  });
}, { module: ["financeiro", "equipe"] });

export const POST = api(async (req) => {
  const b = await body<SellerInput>(req);
  const organizationId = currentOrgId();
  const d = sellerData({ commissionPct: 0, ...b }) as { name: string };
  // Código do vendedor para os links personalizados (?src=CODIGO)
  const base = sellerCode(d.name);
  const used = new Set((await prisma.seller.findMany({ where: { organizationId }, select: { code: true } })).map((x) => x.code));
  let code = base;
  for (let i = 2; used.has(code); i++) code = `${base}${i}`;
  const seller = await prisma.seller.create({ data: { organizationId, ...d, code } });
  // Já cria o acesso do vendedor (login + senha) quando o e-mail foi informado
  const credentials = seller.email ? await ensureSellerLogin(organizationId, seller).catch(() => null) : null;
  return { ...seller, credentials };
}, { module: ["financeiro", "equipe"] });
