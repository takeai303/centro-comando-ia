// Chamadas da Twilio a partir do navegador: usa as Netlify Functions e, fora da Netlify, as rotas do painel
export async function twilioSend(kind: "sms" | "call", payload: Record<string, unknown>) {
  const fn = kind === "sms" ? "twilio-send-sms" : "twilio-make-call";
  const opts = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) };
  let res = await fetch(`/.netlify/functions/${fn}`, opts).catch(() => null);
  if (!res || res.status === 404) res = await fetch(`/api/twilio/${kind}`, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data as { ok: boolean; status: string; para: string; modelo_trial?: boolean };
}
