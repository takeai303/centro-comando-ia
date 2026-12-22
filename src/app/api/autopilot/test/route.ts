import { api, body } from "@/lib/api";
import { runAutopilotNow } from "@/lib/autopilot";

export const maxDuration = 120;

// Botão "Testar agora" do piloto automático: gera o trabalho e manda no WhatsApp na hora (mostra o erro real se falhar)
export const POST = api(async (req) => {
  const { key } = await body<{ key: string }>(req);
  const keys = ["social", "copy", "trafego", "estrategista", "web", "juridico", "contabil", "vendas", "rh"] as const;
  if (!(keys as readonly string[]).includes(key)) throw new Error("Especialista inválido.");
  await runAutopilotNow(key as (typeof keys)[number]);
  return { ok: true };
}, { module: "especialistas" });
