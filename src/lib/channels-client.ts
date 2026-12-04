// SMS (Comtele) e Ligação com IA (Vapi/Retell) a partir do navegador:
// usa as Netlify Functions e, fora da Netlify, as rotas do painel.
async function post(fn: string, route: string, payload: Record<string, unknown>) {
  const opts = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) };
  let res = await fetch(`/.netlify/functions/${fn}`, opts).catch(() => null);
  if (!res || res.status === 404) res = await fetch(route, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}
export const sendSmsBr = (payload: { telefone: string; mensagem: string; contactId?: string }) =>
  post("comtele-send-sms", "/api/sms/send", payload) as Promise<{ para: string }>;
// Sem provedor: usa o ativo no painel (Vapi ou Retell)
export const callWithAi = (payload: { telefone: string; nome?: string; mensagem?: string; contactId?: string }) =>
  fetch("/api/voice/call", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
    .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error ?? `HTTP ${r.status}`); return d as { para: string; provider: string }; });
