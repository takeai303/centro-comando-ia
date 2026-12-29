import { api } from "@/lib/api";
import { runAutopilotNow } from "@/lib/autopilot";

export const maxDuration = 120;

// "Gerar um agora" da Bia (plano Grande Empresa & Agência): monta o Reel + Stories e manda no WhatsApp das aprovações
export const POST = api(async () => {
  await runAutopilotNow("social");
  return { ok: true };
}, { module: "especialistas" });
