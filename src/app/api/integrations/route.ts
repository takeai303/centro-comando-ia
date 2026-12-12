import { api } from "@/lib/api";
import { appUrl } from "@/lib/settings";
import { currentOrgId } from "@/lib/context";
import { externalWebhookToken } from "@/lib/sales";
import { CRMS, getCrmConnections } from "@/lib/crm-import";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// Central de Integrações: endereço de webhook por plataforma + CRMs conectados (sem mostrar tokens)
export const GET = api(async () => {
  const organizationId = currentOrgId();
  const base = `${appUrl()}/api/webhooks/external-sales?org=${organizationId}&token=${await externalWebhookToken()}`;
  const conns = await getCrmConnections();
  const since = new Date(Date.now() - 90 * 864e5);
  const sales = await prisma.sale.groupBy({ by: ["platform"], where: { organizationId, createdAt: { gte: since } }, _count: true }).catch(() => [] as { platform: string; _count: number }[]);
  return {
    webhookBase: base,
    salesByPlatform: Object.fromEntries(sales.map((s) => [s.platform, s._count])),
    crms: CRMS.map((c) => ({ ...c, connected: Boolean(conns[c.id]?.token), extra: conns[c.id]?.extra ?? "", lastImport: conns[c.id]?.lastImport ?? null, lastCount: conns[c.id]?.lastCount ?? 0 })),
  };
});
