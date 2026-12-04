import { api, body } from "@/lib/api";
import { sendComteleSms } from "@/lib/comtele";
import { addMessage } from "@/lib/crm";

// SMS Brasil (Comtele) – usado pela Netlify Function comtele-send-sms, CRM e disparo
export const POST = api(async (req) => {
  const b = await body<{ telefone: string; mensagem: string; contactId?: string }>(req);
  const r = await sendComteleSms(b.telefone, b.mensagem);
  if (b.contactId) await addMessage(b.contactId, { direction: "out", author: "human", text: `📱 SMS: ${b.mensagem}` }).catch(() => {});
  return { ok: true, ...r };
});
