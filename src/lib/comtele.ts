// SMS Brasil pela Comtele (API v2)
import { getConfig, requireKeys } from "./settings";

// Remove +55/55 e deixa só DDD + número (ex.: 71936195887)
export function toDddNumber(raw: string) {
  let d = String(raw ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.startsWith("55") && d.length >= 12) d = d.slice(2);
  if (d.length < 10 || d.length > 11) throw new Error(`Telefone inválido para SMS: ${raw}`);
  return d;
}

export async function sendComteleSms(phone: string, message: string) {
  const cfg = await getConfig();
  requireKeys(cfg, ["COMTELE_AUTH_KEY"], "Comtele");
  if (!message?.trim()) throw new Error("Escreva a mensagem do SMS.");
  const receivers = toDddNumber(phone);
  const res = await fetch("https://sms.comtele.com.br/api/v2/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", "auth-key": cfg.COMTELE_AUTH_KEY.trim() },
    body: JSON.stringify({ Sender: "PainelIA", Receivers: receivers, Content: message.trim().slice(0, 1000) }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.Success === false) throw new Error(`Comtele: ${data.Message ?? res.statusText ?? "falha no envio"}`);
  return { para: receivers, info: data.Message ?? "enviado" };
}

export async function testComtele() {
  const cfg = await getConfig();
  if (!cfg.COMTELE_TEST_NUMBER) throw new Error("Preencha o 'Número de Teste' no card da Comtele e salve.");
  const r = await sendComteleSms(cfg.COMTELE_TEST_NUMBER, `Teste do Painel IA${cfg.BUSINESS_NAME ? ` (${cfg.BUSINESS_NAME})` : ""}: SMS funcionando!`);
  return `SMS enviado para ${r.para}. ${r.info}`;
}
