import { api, body } from "@/lib/api";
import { avatarStatus, saveAvatar, startAvatarGeneration } from "@/lib/avatar";
import { saveSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const maxDuration = 26;

export const GET = api(async () => avatarStatus(), { module: "secretario" });

// generate: gera um rosto realista com IA · upload: usa a foto enviada · reset: volta ao rosto desenhado
export const POST = api(async (req) => {
  const b = await body<{ action: "generate" | "upload" | "reset"; dataUrl?: string }>(req);
  if (b.action === "generate") { await saveSettings({ SECRETARY_AVATAR_ID: "" }); await startAvatarGeneration(); return { status: "pending" }; }
  if (b.action === "reset") { await saveSettings({ SECRETARY_AVATAR_ID: "", SECRETARY_AVATAR_JOB: "", SECRETARY_AVATAR_MOUTH: "" }); return { status: "none" }; }
  const m = String(b.dataUrl ?? "").match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!m) throw new Error("Envie uma imagem PNG, JPG ou WEBP.");
  if (m[2].length > 4_000_000) throw new Error("Imagem muito grande (máx. ~3 MB).");
  const r = await saveAvatar(m[2], m[1]);
  return { status: "ready", url: `/api/images/${r.id}`, mouth: r.mouth };
}, { module: "secretario" });
