import { api, body } from "@/lib/api";
import { createIgPost } from "@/lib/ig-publish";

export const maxDuration = 90;

// Postar um Reel no Instagram agora ou agendar
export const POST = api(async (req, _ctx, app) => {
  const b = await body<{ reelId: string; caption?: string; at?: string }>(req);
  const at = b.at ? new Date(b.at) : null;
  if (at && Number.isNaN(at.getTime())) throw new Error("Data inválida.");
  return createIgPost({ reelId: b.reelId, caption: b.caption ?? "", at, by: app.name || "painel" });
}, { module: "marketing" });
