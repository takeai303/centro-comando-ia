import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";

// Alertas (novo lead, novo agendamento...) para o Secretário anunciar em voz alta
export const GET = api(async (req) => {
  const after = new URL(req.url).searchParams.get("after");
  return prisma.activityLog.findMany({
    where: { organizationId: currentOrgId(), module: { startsWith: "alerta" }, ...(after ? { createdAt: { gt: new Date(after) } } : {}) },
    orderBy: { createdAt: after ? "asc" : "desc" },
    take: after ? 10 : 1,
  });
});
