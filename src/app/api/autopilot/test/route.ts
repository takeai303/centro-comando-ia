import { api, body } from "@/lib/api";
import { runAutopilotNow } from "@/lib/autopilot";

export const maxDuration = 120;

// Botão "Testar agora" do piloto automático: gera o trabalho e manda no WhatsApp na hora (mostra o erro real se falhar)
export const POST = api(async (req) => {
  const { key } = await body<{ key: string }>(req);
  if (!["social", "copy", "trafego", "estrategista"].includes(key)) throw new Error("Especialista inválido.");
  await runAutopilotNow(key as "social" | "copy" | "trafego" | "estrategista");
  return { ok: true };
}, { module: "especialistas" });
