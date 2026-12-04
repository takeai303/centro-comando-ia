// Ligação por voz com IA: Vapi.ai (opção 1) ou Retell AI (opção 2)
import { getConfig, requireKeys } from "./settings";

export type VoiceProvider = "vapi" | "retell";

// Qualquer formato → +55DDDNÚMERO (números com + são mantidos)
export function toPlus55(raw: string) {
  const s = String(raw ?? "").trim();
  if (s.startsWith("+")) return "+" + s.slice(1).replace(/\D/g, "");
  let d = s.replace(/\D/g, "").replace(/^0+/, "");
  if (!d) throw new Error("Telefone inválido.");
  if (!(d.startsWith("55") && d.length >= 12)) d = "55" + d;
  return "+" + d;
}

type Vars = { nome?: string; empresa?: string; mensagem?: string };

export async function vapiCall(phone: string, vars: Vars = {}) {
  const cfg = await getConfig();
  requireKeys(cfg, ["VAPI_API_KEY", "VAPI_ASSISTANT_ID", "VAPI_PHONE_NUMBER_ID"], "Vapi.ai");
  const number = toPlus55(phone);
  const body: Record<string, unknown> = { assistantId: cfg.VAPI_ASSISTANT_ID.trim(), phoneNumberId: cfg.VAPI_PHONE_NUMBER_ID.trim(), customer: { number } };
  const vv = Object.fromEntries(Object.entries(vars).filter(([, v]) => v));
  if (Object.keys(vv).length) body.assistantOverrides = { variableValues: vv }; // {{nome}}, {{empresa}}, {{mensagem}} no prompt do assistente
  const res = await fetch("https://api.vapi.ai/call/phone", {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.VAPI_API_KEY.trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Vapi: ${Array.isArray(data.message) ? data.message.join("; ") : data.message ?? data.error ?? res.statusText}`);
  return { provider: "vapi" as const, id: data.id as string, status: data.status as string, para: number };
}

export async function retellCall(phone: string, vars: Vars = {}) {
  const cfg = await getConfig();
  requireKeys(cfg, ["RETELL_API_KEY", "RETELL_AGENT_ID", "RETELL_FROM_NUMBER"], "Retell AI");
  const to = toPlus55(phone);
  const body: Record<string, unknown> = { from_number: toPlus55(cfg.RETELL_FROM_NUMBER), to_number: to, override_agent_id: cfg.RETELL_AGENT_ID.trim() };
  const vv = Object.fromEntries(Object.entries(vars).filter(([, v]) => v));
  if (Object.keys(vv).length) body.retell_llm_dynamic_variables = vv;
  const res = await fetch("https://api.retellai.com/v2/create-phone-call", {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.RETELL_API_KEY.trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Retell: ${data.message ?? data.error_message ?? data.error ?? res.statusText}`);
  return { provider: "retell" as const, id: data.call_id as string, status: data.call_status as string, para: to };
}

// Provedor ativo: o escolhido no painel, ou o primeiro que estiver configurado (Vapi → Retell)
export async function activeVoiceProvider(): Promise<VoiceProvider> {
  const cfg = await getConfig();
  const vapiOk = Boolean(cfg.VAPI_API_KEY && cfg.VAPI_ASSISTANT_ID && cfg.VAPI_PHONE_NUMBER_ID);
  const retellOk = Boolean(cfg.RETELL_API_KEY && cfg.RETELL_AGENT_ID && cfg.RETELL_FROM_NUMBER);
  if (cfg.VOICE_CALL_PROVIDER === "vapi" && vapiOk) return "vapi";
  if (cfg.VOICE_CALL_PROVIDER === "retell" && retellOk) return "retell";
  if (vapiOk) return "vapi";
  if (retellOk) return "retell";
  throw new Error("Ligação com IA: configure a Vapi.ai ou a Retell AI em Configurações → Canais Extras.");
}

export async function aiCall(phone: string, vars: Vars = {}, provider?: VoiceProvider) {
  const p = provider ?? (await activeVoiceProvider());
  return p === "vapi" ? vapiCall(phone, vars) : retellCall(phone, vars);
}

export async function testVoice(provider: VoiceProvider) {
  const cfg = await getConfig();
  const n = provider === "vapi" ? cfg.VAPI_TEST_NUMBER : cfg.RETELL_TEST_NUMBER;
  if (!n) throw new Error("Preencha o 'Número de Teste' no card e salve.");
  const r = await aiCall(n, { nome: "Teste" }, provider);
  return `Ligação ${provider === "vapi" ? "Vapi" : "Retell"} iniciada para ${r.para}${r.status ? ` (status: ${r.status})` : ""}. Atenda o telefone.`;
}
