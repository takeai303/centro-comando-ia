import { api, body } from "@/lib/api";
import { createIgPost } from "@/lib/ig-publish";

export const maxDuration = 90;

// Posta no Instagram o criativo gerado pela Social Media (agora ou agendado)
export const POST = api(async (req, _ctx, app) => {
  const b = await body<{ imageId: string; caption: string; at?: string }>(req);
  const at = b.at ? new Date(b.at) : null;
  if (at && Number.isNaN(at.getTime())) throw new Error("Data inválida.");
  return createIgPost({ imageId: b.imageId, caption: b.caption ?? "", at, by: app.name || "painel" });
}, { module: "especialistas" });
