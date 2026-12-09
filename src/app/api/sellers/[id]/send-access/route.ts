import { api } from "@/lib/api";
import { prisma, logActivity } from "@/lib/db";
import { currentOrgId, withSystem } from "@/lib/context";
import { sendText } from "@/lib/whatsapp";
import { sellerLinks } from "@/lib/sales";
import { planPrices } from "@/lib/billing";
import { accessMessage, ensureSellerLogin, planLinks } from "@/lib/affiliates";

export const maxDuration = 26;

// "Enviar Acesso & Links no WhatsApp do Vendedor": gera uma nova senha e manda login + links + como começar
export const POST = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const organizationId = currentOrgId();
  const seller = await prisma.seller.findUniqueOrThrow({ where: { id } });
  if (!seller.whatsapp) throw new Error("Cadastre o WhatsApp do vendedor.");
  const cred = await ensureSellerLogin(organizationId, seller);
  const org = await withSystem(() => prisma.organization.findUnique({ where: { id: organizationId }, select: { isMaster: true } }));
  const links = [
    ...(org?.isMaster ? planLinks(seller.code, await planPrices()).filter((l) => l.name === "Página com os 3 planos" || l.name.endsWith("– Mensal")) : []),
    ...(await sellerLinks(seller.code)),
  ];
  const to = seller.whatsapp.length <= 11 ? `55${seller.whatsapp}` : seller.whatsapp;
  await sendText(to, accessMessage({ name: seller.name, email: cred.email, password: cred.password, code: seller.code, pct: seller.commissionPct, links }));
  await logActivity("equipe", `Acesso e links enviados no WhatsApp de ${seller.name}`);
  return { sent: true, ...cred };
}, { module: ["financeiro", "equipe"] });
