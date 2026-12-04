// Google Calendar API — usa o refresh_token da organização (OAuth centralizado)
import { getConfig } from "./settings";
import { googleAccessToken, forgetGoogleToken } from "./oauth";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function gcal(path: string, init: { method?: string; body?: unknown; query?: Record<string, string> } = {}, retry = true): Promise<any> {
  const token = await googleAccessToken();
  const qs = new URLSearchParams(init.query ?? {});
  const res = await fetch(`${process.env.DRB_TEST_GCAL_URL || "https://www.googleapis.com/calendar/v3"}${path}${qs.size ? `?${qs}` : ""}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  // Token recusado (expirado/revogado antes da hora): renova com o Refresh Token e tenta de novo uma vez
  if (res.status === 401 && retry) {
    forgetGoogleToken();
    await googleAccessToken(true);
    return gcal(path, init, false);
  }
  if (res.status === 204) return {};
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Google Calendar: ${data.error?.message || res.statusText}`);
  return data;
}

async function calId() {
  const cfg = await getConfig();
  return encodeURIComponent(cfg.GOOGLE_CALENDAR_ID || "primary");
}

export type CalEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  location?: string;
  description?: string;
  attendees: string[];
  meetLink?: string;
  htmlLink?: string;
};

function mapEvent(e: any): CalEvent {
  return {
    id: e.id,
    title: e.summary || "(sem título)",
    start: e.start?.dateTime || e.start?.date,
    end: e.end?.dateTime || e.end?.date,
    allDay: Boolean(e.start?.date),
    location: e.location,
    description: e.description,
    attendees: (e.attendees ?? []).map((a: any) => a.email),
    meetLink: e.hangoutLink,
    htmlLink: e.htmlLink,
  };
}

export async function testCalendar() {
  const cfg = await getConfig();
  const c = await gcal(`/calendars/${encodeURIComponent(cfg.GOOGLE_CALENDAR_ID || "primary")}`);
  return `Agenda "${c.summary}" (${c.timeZone})`;
}

export async function listEvents(from: Date, to: Date): Promise<CalEvent[]> {
  const d = await gcal(`/calendars/${await calId()}/events`, {
    query: { timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "250" },
  });
  return (d.items ?? []).filter((e: any) => e.status !== "cancelled").map(mapEvent);
}

export type EventInput = { title: string; start: string; end: string; description?: string; location?: string; attendees?: string[]; meet?: boolean };

// Cria o evento SEMPRE com ?conferenceDataVersion=1&sendUpdates=all: o Google gera o link do Meet
// e envia o convite oficial por e-mail para os convidados.
export async function createEvent(e: EventInput) {
  const cfg = await getConfig();
  const tz = cfg.TIMEZONE || "America/Sao_Paulo";
  const meet = e.meet !== false;
  const body: any = {
    summary: e.title,
    description: e.description,
    location: e.location,
    start: { dateTime: new Date(e.start).toISOString(), timeZone: tz },
    end: { dateTime: new Date(e.end).toISOString(), timeZone: tz },
    attendees: (e.attendees ?? []).filter((x) => /^\S+@\S+\.\S+$/.test(x ?? "")).map((email) => ({ email: email.trim().toLowerCase() })),
    reminders: { useDefault: true },
  };
  if (meet) body.conferenceData = { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } };
  const cal = await calId();
  let d = await gcal(`/calendars/${cal}/events`, { method: "POST", body, query: { conferenceDataVersion: "1", sendUpdates: "all" } });
  // O Meet às vezes fica "pending" por alguns instantes: consulta de novo até ter o hangoutLink
  for (let i = 0; meet && !d.hangoutLink && i < 3; i++) {
    await new Promise((r) => setTimeout(r, 1200));
    d = await gcal(`/calendars/${cal}/events/${encodeURIComponent(d.id)}`).catch(() => d);
  }
  return mapEvent(d);
}

export async function updateEvent(id: string, e: Partial<EventInput>) {
  const body: any = {};
  if (e.title !== undefined) body.summary = e.title;
  if (e.description !== undefined) body.description = e.description;
  if (e.location !== undefined) body.location = e.location;
  if (e.start) body.start = { dateTime: new Date(e.start).toISOString() };
  if (e.end) body.end = { dateTime: new Date(e.end).toISOString() };
  if (e.attendees) body.attendees = e.attendees.map((email) => ({ email }));
  const d = await gcal(`/calendars/${await calId()}/events/${encodeURIComponent(id)}`, { method: "PATCH", body, query: { sendUpdates: "all" } });
  return mapEvent(d);
}

export async function getEvent(id: string) {
  return mapEvent(await gcal(`/calendars/${await calId()}/events/${encodeURIComponent(id)}`));
}

export async function deleteEvent(id: string) {
  await gcal(`/calendars/${await calId()}/events/${encodeURIComponent(id)}`, { method: "DELETE", query: { sendUpdates: "all" } });
}

// Offset (minutos) do fuso em uma data, ex.: America/Sao_Paulo => -180
function tzOffset(tz: string, at: Date) {
  const s = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value || "GMT";
  const m = s.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!m) return 0;
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0));
}

// Procura horários livres em dias úteis, dentro do expediente
export async function findFreeSlots(opts: { durationMin: number; from: Date; to: Date; workStart?: number; workEnd?: number; max?: number }) {
  const cfg = await getConfig();
  const tz = cfg.TIMEZONE || "America/Sao_Paulo";
  const fb = await gcal(`/freeBusy`, {
    method: "POST",
    body: { timeMin: opts.from.toISOString(), timeMax: opts.to.toISOString(), timeZone: tz, items: [{ id: cfg.GOOGLE_CALENDAR_ID || "primary" }] },
  });
  const busy: { start: number; end: number }[] = (Object.values(fb.calendars ?? {})[0] as any)?.busy?.map((b: any) => ({ start: Date.parse(b.start), end: Date.parse(b.end) })) ?? [];
  const slots: { start: string; end: string }[] = [];
  const step = 30 * 60_000;
  const dur = opts.durationMin * 60_000;
  const ws = opts.workStart ?? 9;
  const we = opts.workEnd ?? 18;
  let t = Math.ceil(Math.max(opts.from.getTime(), Date.now() + 30 * 60_000) / step) * step;
  while (t + dur <= opts.to.getTime() && slots.length < (opts.max ?? 8)) {
    const local = new Date(t + tzOffset(tz, new Date(t)) * 60_000);
    const day = local.getUTCDay();
    const hour = local.getUTCHours() + local.getUTCMinutes() / 60;
    const endHour = hour + opts.durationMin / 60;
    const conflict = busy.some((b) => t < b.end && t + dur > b.start);
    if (day !== 0 && day !== 6 && hour >= ws && endHour <= we && !conflict) {
      slots.push({ start: new Date(t).toISOString(), end: new Date(t + dur).toISOString() });
      t += dur;
      continue;
    }
    t += step;
  }
  return slots;
}
