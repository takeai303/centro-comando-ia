import { api, body } from "@/lib/api";
import { heartbeat } from "@/lib/team";

// Heartbeat a cada 30 s (Online / Em Atendimento). Sem sinal por ~75 s = Offline
export const POST = api(async (req, _ctx, app) => {
  const b = await body<{ status?: string; x?: number; y?: number }>(req);
  if (!app.impersonating) await heartbeat(app.userId, b.status, { x: b.x, y: b.y });
  return { ok: true };
});
