// Twilio: SMS e ligação de voz com texto falado em português (Polly.Camila)
import { getConfig, requireKeys } from "./settings";

// "+55 (11) 98888-7777", "11988887777", "5511988887777" → "+5511988887777"
export function toE164(raw: string) {
  const s = String(raw ?? "").trim();
  if (s.startsWith("+")) return "+" + s.slice(1).replace(/\D/g, "");
  let d = s.replace(/\D/g, "").replace(/^0+/, "");
  if (!d) throw new Error("Telefone inválido.");
  if (!d.startsWith("55") || d.length <= 11) d = "55" + d;
  return "+" + d;
}

const xml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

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
  if (!res.ok) throw new Error(`Twilio (${data.code ?? res.status}): ${data.message ?? res.statusText}`);
  return data as { sid: string; status: string; to: string };
}

export async function sendSms(phone: string, message: string) {
  if (!message?.trim()) throw new Error("Escreva a mensagem do SMS.");
  return twilio("Messages", { To: toE164(phone), Body: message.trim().slice(0, 1500) });
}

export async function makeCall(phone: string, textoFala: string) {
  if (!textoFala?.trim()) throw new Error("Escreva o texto que será falado na ligação.");
  const say = `<Say language="pt-BR" voice="Polly.Camila">${xml(textoFala.trim().slice(0, 3000))}</Say>`;
  return twilio("Calls", { To: toE164(phone), Twiml: `<Response>${say}<Pause length="1"/>${say}</Response>` });
}

export async function testTwilio(kind: "sms" | "call", to?: string) {
  const cfg = await getConfig();
  const dest = to || cfg.TWILIO_TEST_NUMBER;
  if (!dest) throw new Error("Preencha o 'Número de teste' no card da Twilio e salve.");
  if (kind === "sms") {
    const r = await sendSms(dest, `Teste do painel ${cfg.BUSINESS_NAME || "DRB Global Tech"}: SMS da Twilio funcionando! ✅`);
    return `SMS enviado para ${r.to} (status: ${r.status}).`;
  }
  const r = await makeCall(dest, `Olá! Este é um teste de ligação do painel ${cfg.BUSINESS_NAME || "D R B Global Tech"}. A integração com a Twilio está funcionando.`);
  return `Ligação iniciada para ${r.to} (status: ${r.status}). Atenda o telefone.`;
}
