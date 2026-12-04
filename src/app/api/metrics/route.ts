import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId, withSystem } from "@/lib/context";
import { getStatus } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

// Métricas do atendimento: mensagens recebidas, respostas da IA, follow-ups, leads por origem, agendamentos
export const GET = api(async (req, _ctx, app) => {
  const sp = new URL(req.url).searchParams;
  const from = sp.get("from") ? new Date(sp.get("from")!) : null;
  const to = sp.get("to") ? new Date(sp.get("to")!) : new Date();
  const organizationId = currentOrgId();
  const range = { ...(from ? { gte: from } : {}), lte: to };
  const [received, aiSent, humanSent, followups, leads, scheduled, byOrigin] = await Promise.all([
    prisma.chatMessage.count({ where: { organizationId, direction: "in", createdAt: range } }),
    prisma.chatMessage.count({ where: { organizationId, author: "ai", kind: "chat", createdAt: range } }),
    prisma.chatMessage.count({ where: { organizationId, author: "human", createdAt: range } }),
    prisma.chatMessage.count({ where: { organizationId, kind: "followup", createdAt: range } }),
    prisma.contact.count({ where: { organizationId, createdAt: range } }),
    prisma.contact.count({ where: { organizationId, appointmentAt: { not: null }, updatedAt: range } }),
    prisma.contact.groupBy({ by: ["origin"], where: { organizationId, createdAt: range }, _count: { _all: true } }),
  ]);
  let instances = 0;
  if (app.isSuperAdmin && !app.impersonating) {
    instances = await withSystem(() => prisma.setting.count({ where: { key: "WA_INSTANCE" } }));
  } else {
    instances = (await getStatus(false).catch(() => ({ state: "none" }))).state === "open" ? 1 : 0;
  }
  return {
    received, aiSent, humanSent, followups, leads, scheduled, instances,
    origins: byOrigin.map((o) => ({ origin: o.origin, count: o._count._all })),
  };
}, { module: ["whatsapp", "instagram", "crm"] });
