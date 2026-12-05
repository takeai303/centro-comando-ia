import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";
import { sellerData, type SellerInput } from "@/lib/sellers";
import { sellerCode } from "@/lib/sales";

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
  return list;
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
  return prisma.seller.create({ data: { organizationId, ...d, code } });
}, { module: ["financeiro", "equipe"] });
