// Twilio: SMS e ligação de voz com texto falado em português (Polly.Camila)
import { getConfig, requireKeys, appUrl } from "./settings";

// "+55 (11) 98888-7777", "11988887777", "5511988887777" → "+5511988887777"
export function toE164(raw: string) {
  const s = String(raw ?? "").trim();
  if (s.startsWith("+")) return "+" + s.slice(1).replace(/\D/g, "");
  let d = s.replace(/\D/g, "").replace(/^0+/, "");
  if (!d) throw new Error("Telefone inválido.");
  if (!d.startsWith("55") || d.length <= 11) d = "55" + d;
  return "+" + d;
}

async function twilio(resource: "Messages" | "Calls", form: Record<string, string>) {
  const cfg = await getConfig();
  requireKeys(cfg, ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER"], "Twilio");
  const sid = cfg.TWILIO_ACCOUNT_SID.trim();
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/${resource}.json`, {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(`${sid}:${cfg.TWILIO_AUTH_TOKEN.trim()}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ From: toE164(cfg.TWILIO_FROM_NUMBER), ...form }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(`Twilio (${data.code ?? res.status}): ${data.message ?? res.statusText}`), { code: Number(data.code) || 0 });
  return data as { sid: string; status: string; to: string };
}

// Template exigido pela Twilio para SMS de conta Trial com destino no Brasil
export const TRIAL_SMS_TEMPLATE = "Your appointment is coming up on 12/05 at 15:00";

export async function sendSms(phone: string, message: string, opts: { test?: boolean } = {}) {
  if (!message?.trim() && !opts.test) throw new Error("Escreva a mensagem do SMS.");
  const To = toE164(phone);
  if (opts.test) return { ...(await twilio("Messages", { To, Body: TRIAL_SMS_TEMPLATE })), template: true };
  try {
    return { ...(await twilio("Messages", { To, Body: message.trim().slice(0, 1500) })), template: false };
  } catch (e) {
    // Conta Trial no Brasil só aceita o modelo padrão da Twilio
    if ((e as { code?: number }).code === 572006) return { ...(await twilio("Messages", { To, Body: TRIAL_SMS_TEMPLATE })), template: true };
    throw e;
  }
}

// Ligação usando "Url" (aceito em conta Trial): a Twilio busca o XML na função pública twilio-twiml
export async function makeCall(phone: string, textoFala: string) {
  if (!textoFala?.trim()) throw new Error("Escreva o texto que será falado na ligação.");
  const Url = `${appUrl()}/.netlify/functions/twilio-twiml?texto=${encodeURIComponent(textoFala.trim().slice(0, 1500))}`;
  return twilio("Calls", { To: toE164(phone), Url });
}

export async function testTwilio(kind: "sms" | "call", to?: string) {
  const cfg = await getConfig();
  const dest = to || cfg.TWILIO_TEST_NUMBER;
  if (!dest) throw new Error("Preencha o 'Número de teste' no card da Twilio e salve.");
  if (kind === "sms") {
    const r = await sendSms(dest, "", { test: true });
    return `SMS de teste enviado para ${r.to} com o modelo padrão da Twilio (status: ${r.status}).`;
  }
  const r = await makeCall(dest, "Olá! Esta é uma chamada de teste do seu painel de atendimento inteligente.");
  return `Ligação iniciada para ${r.to} (status: ${r.status}). Atenda o telefone.`;
}
