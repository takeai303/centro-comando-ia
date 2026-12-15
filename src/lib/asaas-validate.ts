import crypto from "node:crypto";

// Chave da URL de validação de saque do Asaas (Integrações → Mecanismos de segurança)
export function validationKey(orgId: string) {
  return crypto.createHmac("sha256", process.env.AUTH_SECRET || "scala").update(`asaas-validate:${orgId}`).digest("hex").slice(0, 32);
}
