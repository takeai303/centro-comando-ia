import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { ensureStages } from "@/lib/crm";

export const dynamic = "force-dynamic";

// Kanban completo com filtros por etiqueta, coluna (status) e data
export const GET = api(async (req) => {
  const sp = new URL(req.url).searchParams;
  const organizationId = currentOrgId();
  const stages = await ensureStages();
  const where: Record<string, unknown> = { organizationId };
  if (sp.get("stage")) where.stageId = sp.get("stage");
  if (sp.get("channel")) where.channel = sp.get("channel");
  if (sp.get("origin")) where.origin = sp.get("origin");
  const dateField = sp.get("dateField") === "appointment" ? "appointmentAt" : "createdAt";
  if (sp.get("from") || sp.get("to")) {
    where[dateField] = {
      ...(sp.get("from") ? { gte: new Date(sp.get("from") + "T00:00:00") } : {}),
      ...(sp.get("to") ? { lte: new Date(sp.get("to") + "T23:59:59") } : {}),
    };
  }
  let contacts = await prisma.contact.findMany({ where, orderBy: [{ lastMessageAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }], take: 500 });
  const tag = sp.get("tag");
  if (tag) contacts = contacts.filter((c) => Array.isArray(c.tags) && (c.tags as string[]).includes(tag));
  const q = sp.get("q")?.toLowerCase();
  if (q) contacts = contacts.filter((c) => `${c.name} ${c.phone} ${c.procedure}`.toLowerCase().includes(q));
  const tags = await prisma.crmTag.findMany({ where: { organizationId }, orderBy: { name: "asc" } });
  return { stages, contacts, tags };
}, { module: "crm" });
