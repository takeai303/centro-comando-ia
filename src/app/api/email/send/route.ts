import { api, body } from "@/lib/api";
import { sendEmail, type SendInput } from "@/lib/email";
import { logActivity } from "@/lib/db";

export const maxDuration = 30;

export const POST = api(async (req) => {
  const b = await body<SendInput>(req);
  if (!b.to || !b.subject) throw new Error("Destinatário e assunto são obrigatórios.");
  const r = await sendEmail(b);
  await logActivity("email", `E-mail enviado para ${b.to}: ${b.subject}`);
  return r;
}, { module: "emails" });
