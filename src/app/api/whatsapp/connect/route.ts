import { api } from "@/lib/api";
import { ensureInstance, getStatus } from "@/lib/whatsapp";

export const maxDuration = 30;

// "Gerar QR Code": cria a instância exclusiva da clínica, configura o webhook e devolve o QR
export const POST = api(async (req) => {
  await ensureInstance(req);
  return getStatus(true);
}, { module: "whatsapp" });
