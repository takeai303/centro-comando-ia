// Prompts de Vendas Premium (IA Receptiva + IA SDR): produto da Matriz, pagamento único, liberado por compra
import { prisma } from "./db";
import { withSystem } from "./context";
import { MASTER_ORG_ID } from "./auth";
import { appUrl } from "./settings";

export const PREMIUM_KEY = "prompts_premium";

export async function premiumStatus(orgId: string, isAdmin: boolean) {
  return withSystem(async () => {
    const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { unlocks: true, isMaster: true } });
    const unlocked = isAdmin || Boolean(org?.isMaster) || (Array.isArray(org?.unlocks) && (org!.unlocks as string[]).includes(PREMIUM_KEY));
    const p = await prisma.product.findFirst({ where: { organizationId: MASTER_ORG_ID, unlockKey: PREMIUM_KEY, active: true }, select: { id: true, name: true, price: true, imageUrl: true, description: true } });
    return { unlocked, product: p ? { ...p, buyUrl: `${appUrl()}/pagar/p/${p.id}?org=${orgId}` } : null };
  });
}
