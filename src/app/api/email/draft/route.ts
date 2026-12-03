import { api, body } from "@/lib/api";
import { draftEmail } from "@/lib/agents";

export const maxDuration = 60;

export const POST = api(async (req) => {
  const { to, instructions } = await body<{ to: string; instructions: string }>(req);
  if (!to || !instructions) throw new Error("Informe destinatário e instruções.");
  return draftEmail(instructions, to);
}, { module: "emails" });
