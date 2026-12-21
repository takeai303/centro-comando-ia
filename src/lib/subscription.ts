// Assinatura dos clientes do painel: validade (30 dias / 1 ano), bloqueio automático ao vencer e link universal de cadastro
import { createHmac } from "node:crypto";
import { prisma, logActivity } from "./db";

export const PLAN_DAYS: Record<string, number> = { mensal: 30, anual: 365 };
export type Plan = "mensal" | "anual";

// Assinatura do link anual (o cliente não consegue trocar "mensal" por "anual" na URL)
export function planKey(plan: string) {
  return createHmac("sha256", process.env.AUTH_SECRET || "scala-signup").update(`signup:${plan}`).digest("hex").slice(0, 12);
}

type OrgLike = { id: string; name: string; status: string; isMaster: boolean; expiresAt: Date | null; autoBlock: boolean; blockedReason: string };

// Venceu e está com bloqueio automático ligado → bloqueia agora (chamado no login e em cada acesso)
export async function enforceExpiry<T extends OrgLike>(org: T): Promise<T> {
  if (org.isMaster || org.status !== "ACTIVE" || !org.autoBlock || !org.expiresAt || org.expiresAt.getTime() > Date.now()) return org;
  await prisma.organization.update({ where: { id: org.id }, data: { status: "BLOCKED", blockedReason: "expired" } });
  await logActivity("admin", `Cliente bloqueado automaticamente (assinatura vencida): ${org.name}`).catch(() => {});
  return { ...org, status: "BLOCKED", blockedReason: "expired" };
}

export function blockedMessage(org: { blockedReason: string; expiresAt: Date | null }) {
  if (org.blockedReason === "awaiting_payment") return "Seu cadastro aguarda o pagamento. Assim que o Asaas confirmar, o painel é liberado automaticamente.";
  if (org.blockedReason === "refunded") return "Sua assinatura foi cancelada ou estornada. Para voltar a usar o painel, assine novamente.";
  if (org.blockedReason === "expired" && org.expiresAt)
    return `Sua assinatura venceu em ${org.expiresAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}. Renove para reativar o acesso.`;
  return "Acesso suspenso. Fale com o administrador.";
}

// Renova somando os dias a partir do vencimento (ou de hoje, se já venceu) e libera o acesso
export async function renewClient(orgId: string, plan: Plan | number, note = "") {
  const org = await prisma.organization.findUnique({ where: { id: orgId } });
  if (!org || org.isMaster) throw new Error("Cliente não encontrado.");
  const days = typeof plan === "number" ? plan : PLAN_DAYS[plan] ?? 30;
  const base = org.expiresAt && org.expiresAt.getTime() > Date.now() ? org.expiresAt.getTime() : Date.now();
  const expiresAt = new Date(base + days * 86400_000);
  await prisma.organization.update({
    where: { id: orgId },
    data: { expiresAt, status: "ACTIVE", blockedReason: "", ...(typeof plan === "string" ? { plan } : {}) },
  });
  await logActivity("admin", `Assinatura renovada (+${days} dias) para ${org.name}${note ? ` – ${note}` : ""}`).catch(() => {});
  return { expiresAt };
}
