import { api, body } from "@/lib/api";
import { deleteEvent, updateEvent, type EventInput } from "@/lib/calendar";
import { logActivity } from "@/lib/db";

export const PATCH = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const ev = await updateEvent(id, await body<Partial<EventInput>>(req));
  await logActivity("agenda", `Evento reagendado/alterado: ${ev.title}`);
  return ev;
}, { module: "agenda" });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  await deleteEvent(id);
  await logActivity("agenda", `Evento cancelado (${id})`);
  return { ok: true };
}, { module: "agenda" });
