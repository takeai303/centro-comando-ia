import { api, body } from "@/lib/api";
import { aiCall, type VoiceProvider } from "@/lib/voice-call";
import { addMessage } from "@/lib/crm";

// Ligação com IA (Vapi ou Retell) – usado pelas Netlify Functions vapi-make-call / retell-make-call e pelo CRM
export const POST = api(async (req) => {
  const q = new URL(req.url).searchParams.get("provider");
  const b = await body<{ telefone: string; nome?: string; empresa?: string; mensagem?: string; contactId?: string; provider?: VoiceProvider }>(req);
  const provider = (q === "vapi" || q === "retell" ? q : b.provider) || undefined;
  const r = await aiCall(b.telefone, { nome: b.nome, empresa: b.empresa, mensagem: b.mensagem }, provider);
  if (b.contactId) await addMessage(b.contactId, { direction: "out", author: "human", text: `📞 Ligação com IA (${r.provider === "vapi" ? "Vapi" : "Retell"}) iniciada${b.mensagem ? `: ${b.mensagem}` : ""}` }).catch(() => {});
  return { ok: true, ...r };
});
