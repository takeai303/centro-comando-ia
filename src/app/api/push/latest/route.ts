import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";

// Usado pelo service worker ao receber o push: devolve a venda mais recente para mostrar na notificação
export const GET = api(async () => {
  const a = await prisma.activityLog.findFirst({
    where: { organizationId: currentOrgId(), module: "alerta:pagamento", createdAt: { gt: new Date(Date.now() - 15 * 60_000) } },
    orderBy: { createdAt: "desc" },
  });
  if (!a) return { title: "💰 Venda aprovada!", body: "Um novo pagamento caiu na sua conta.", tag: "venda" };
  return { title: "💰 Venda aprovada!", body: a.message.replace(/^Venda aprovada:\s*/i, ""), tag: `venda-${a.id}` };
});
