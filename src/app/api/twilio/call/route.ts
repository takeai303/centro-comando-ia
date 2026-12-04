import { api, body } from "@/lib/api";
import { makeCall } from "@/lib/twilio";
import { addMessage } from "@/lib/crm";

// Usado pela Netlify Function /.netlify/functions/twilio-make-call e pelo CRM
export const POST = api(async (req) => {
  const b = await body<{ telefone: string; texto_fala: string; contactId?: string }>(req);
  const r = await makeCall(b.telefone, b.texto_fala);
  if (b.contactId) await addMessage(b.contactId, { direction: "out", author: "human", text: `📞 Ligação de voz: ${b.texto_fala}` }).catch(() => {});
  return { ok: true, sid: r.sid, status: r.status, para: r.to };
});
