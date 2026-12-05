import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";

// Chat interno da equipe (Admin, Vendedores e Contador)
export const GET = api(async (req) => {
  const after = new URL(req.url).searchParams.get("after");
  const where = { organizationId: currentOrgId(), ...(after ? { createdAt: { gt: new Date(after) } } : {}) };
  const rows = await prisma.teamMessage.findMany({ where, orderBy: { createdAt: "desc" }, take: 100 });
  return rows.reverse();
});

export const POST = api(async (req, _ctx, app) => {
  const { text } = await body<{ text: string }>(req);
  if (!text?.trim()) throw new Error("Mensagem vazia.");
  const role = app.role === "vendedor" ? "Vendedor" : app.role === "contador" ? "Contador" : "Admin";
  return prisma.teamMessage.create({ data: { organizationId: currentOrgId(), userId: app.userId, userName: app.name, role, text: text.trim().slice(0, 2000) } });
});
