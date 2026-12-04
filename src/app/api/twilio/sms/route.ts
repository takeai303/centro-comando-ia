import { api, body } from "@/lib/api";
import { sendSms, TRIAL_SMS_TEMPLATE } from "@/lib/twilio";
import { addMessage } from "@/lib/crm";

// Usado pela Netlify Function /.netlify/functions/twilio-send-sms e pelo CRM
export const POST = api(async (req) => {
  const b = await body<{ telefone: string; mensagem: string; contactId?: string; teste?: boolean }>(req);
  const r = await sendSms(b.telefone, b.mensagem, { test: Boolean(b.teste) });
  if (b.contactId) await addMessage(b.contactId, { direction: "out", author: "human", text: `📱 SMS: ${r.template ? `${TRIAL_SMS_TEMPLATE} (modelo Trial da Twilio)` : b.mensagem}` }).catch(() => {});
  return { ok: true, sid: r.sid, status: r.status, para: r.to, modelo_trial: r.template };
});
