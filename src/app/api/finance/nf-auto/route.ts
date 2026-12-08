import { api, body } from "@/lib/api";
import { getConfig, saveSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

// Configuração da nota fiscal automática (emitida a cada pagamento confirmado no Asaas)
export const GET = api(async () => {
  const c = await getConfig();
  return { on: c.NF_AUTO === "on", serviceId: c.NF_SERVICE_ID, serviceCode: c.NF_SERVICE_CODE, serviceName: c.NF_SERVICE_NAME, iss: c.NF_ISS };
}, { module: "financeiro" });

export const POST = api(async (req) => {
  const b = await body<{ on?: boolean; serviceId?: string; serviceCode?: string; serviceName?: string; iss?: string | number }>(req);
  if (b.on && !String(b.serviceName ?? "").trim()) throw new Error("Escolha o serviço da nota fiscal antes de ligar a emissão automática.");
  await saveSettings({
    NF_AUTO: b.on ? "on" : "off",
    NF_SERVICE_ID: String(b.serviceId ?? "").trim(), NF_SERVICE_CODE: String(b.serviceCode ?? "").trim(),
    NF_SERVICE_NAME: String(b.serviceName ?? "").trim(), NF_ISS: String(b.iss ?? "").trim(),
  });
  return { ok: true };
}, { module: "financeiro" });
