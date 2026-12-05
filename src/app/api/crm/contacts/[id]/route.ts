import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { ensureTags, stageFor } from "@/lib/crm";
import { getConfig } from "@/lib/settings";

type Patch = {
  name?: string; phone?: string; email?: string; procedure?: string; notes?: string; stageId?: string; tags?: string[];
  appointmentAt?: string | null; action?: "takeover" | "release" | "read"; origin?: string;
};

export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<Patch>(req);
  const data: Record<string, unknown> = {};
  for (const k of ["name", "phone", "email", "procedure", "notes", "stageId", "origin"] as const) if (b[k] !== undefined) data[k] = b[k];
  if ((b as { dealValue?: unknown }).dealValue !== undefined) data.dealValue = Math.max(0, Number(String((b as { dealValue?: unknown }).dealValue).replace(",", ".")) || 0);
  if (b.tags) data.tags = await ensureTags(b.tags);
  if (b.appointmentAt !== undefined) data.appointmentAt = b.appointmentAt ? new Date(b.appointmentAt) : null;
  if (b.action === "takeover") {
    data.aiPaused = true; // humano assume: IA pausada para este contato
    const h = Number((await getConfig()).HUMAN_REACTIVATE_HOURS ?? 24);
    data.aiPausedUntil = h > 0 ? new Date(Date.now() + h * 3600_000) : null;
    data.stageId = (await stageFor("human")).id;
  }
  if (b.action === "release") {
    data.aiPaused = false;
    data.aiPausedUntil = null;
    data.stageId = (await stageFor("ai")).id;
  }
  if (b.action === "read") data.unread = 0;
  return prisma.contact.update({ where: { id }, data });
}, { module: "crm" });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  await prisma.contact.delete({ where: { id } });
  return { ok: true };
}, { module: "crm" });
