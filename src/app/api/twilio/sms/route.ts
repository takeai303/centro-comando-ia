import { api, body } from "@/lib/api";
import { sendSms } from "@/lib/twilio";
import { addMessage } from "@/lib/crm";

// Usado pela Netlify Function /.netlify/functions/twilio-send-sms e pelo CRM
export const POST = api(async (req) => {
  const b = await body<{ telefone: string; mensagem: string; contactId?: string }>(req);
  const r = await sendSms(b.telefone, b.mensagem);
  if (b.contactId) await addMessage(b.contactId, { direction: "out", author: "human", text: `📱 SMS: ${b.mensagem}` }).catch(() => {});
  return { ok: true, sid: r.sid, status: r.status, para: r.to };
});
