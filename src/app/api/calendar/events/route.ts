import { api, body } from "@/lib/api";
import { createEvent, listEvents, type EventInput } from "@/lib/calendar";
import { logActivity } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = api(async (req) => {
  const sp = new URL(req.url).searchParams;
  const from = sp.get("from") ? new Date(sp.get("from")!) : new Date();
  const to = sp.get("to") ? new Date(sp.get("to")!) : new Date(Date.now() + 7 * 86400_000);
  return listEvents(from, to);
}, { module: "agenda" });

export const POST = api(async (req) => {
  const e = await body<EventInput>(req);
  if (!e.title || !e.start || !e.end) throw new Error("Título, início e fim são obrigatórios.");
  const ev = await createEvent(e);
  await logActivity("agenda", `Evento criado: ${e.title}`);
  return ev;
}, { module: "agenda" });
