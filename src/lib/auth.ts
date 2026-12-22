import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { enforceExpiry, blockedMessage } from "./subscription";
import { prisma } from "./db";
import { SESSION_COOKIE, verifySession } from "./jwt";
import { ALL_MODULES, type ModuleId } from "./modules";

export const DEFAULT_ADMIN = { email: "admin@sistema.com", password: "senha123" };
export const MASTER_ORG_ID = "org_matriz";
// Perfil Contador: só enxerga o financeiro e o relatório contábil, sem poder alterar nada
export const CONTADOR_MODULES: ModuleId[] = ["financeiro", "escritorio"];
export const CONTADOR_API = ["/api/finance/summary", "/api/finance/payments", "/api/contabil", "/api/sellers", "/api/me", "/api/org/logo", "/api/alerts", "/api/push", "/api/team"];
// Escrita permitida a perfis restritos: presença online e chat interno da equipe
export const TEAM_WRITE_API = ["/api/team", "/api/push"];
// Perfil Vendedor: só o painel dele (faturamento, comissão e links) e o Escritório Virtual
export const VENDEDOR_API = ["/api/me", "/api/seller/me", "/api/seller/wallet", "/api/team", "/api/org/logo", "/api/alerts", "/api/push"];

export type AppContext = {
  userId: string;
  email: string;
  name: string;
  role: "super_admin" | "cliente" | "contador" | "vendedor"; // papel efetivo na tela atual (contador = somente leitura)
  sellerId?: string | null;
  isSuperAdmin: boolean; // usuário real é super admin
  impersonating: boolean;
  orgId: string;
  orgName: string;
  modules: ModuleId[];
  isMasterOrg: boolean;
  hasLogo: boolean;
  logoVersion: string;
  expiresAt?: string | null; // validade da assinatura (clientes do link universal)
  trialEndsAt?: string | null; // teste grátis: até quando
  planTier?: string; // plano oficial (essencial | negocio | empresa | agencia)
  title?: string; // cargo exibido (ex.: CEO)
  photoUrl?: string; // foto do perfil
};

function parseModules(v: unknown): ModuleId[] {
  return Array.isArray(v) ? (v.filter((m) => ALL_MODULES.includes(m as ModuleId)) as ModuleId[]) : ALL_MODULES;
}

// Lê a sessão e valida no banco (usuário existe, organização ativa). Retorna null se inválida.
export async function getContext(): Promise<AppContext | null> {
  const store = await cookies();
  const s = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!s) return null;
  const user = await prisma.user.findUnique({ where: { id: s.sub }, include: { organization: true } });
  if (!user) return null;
  const isSuperAdmin = user.role === "super_admin";
  if (!isSuperAdmin) user.organization = await enforceExpiry(user.organization); // vencida + bloqueio automático
  if (!isSuperAdmin && user.organization.status !== "ACTIVE") return null;

  if (s.imp && isSuperAdmin && s.org) {
    const org = await prisma.organization.findUnique({ where: { id: s.org } });
    if (!org) return null;
    return {
      userId: user.id, email: user.email, name: user.name, role: "cliente", isSuperAdmin: true, impersonating: true,
      orgId: org.id, orgName: org.name, modules: parseModules(org.modules),
      isMasterOrg: org.isMaster, hasLogo: Boolean(org.logo), logoVersion: org.updatedAt.getTime().toString(36), planTier: org.planTier,
    };
  }
  if (user.role === "vendedor") {
    return {
      userId: user.id, email: user.email, name: user.name, role: "vendedor", isSuperAdmin: false, impersonating: false, sellerId: user.sellerId,
      orgId: user.organizationId, orgName: user.organization.name, modules: [],
      isMasterOrg: false, hasLogo: Boolean(user.organization.logo), logoVersion: user.organization.updatedAt.getTime().toString(36),
    };
  }
  if (user.role === "contador") {
    return {
      userId: user.id, email: user.email, name: user.name, role: "contador", isSuperAdmin: false, impersonating: false,
      orgId: user.organizationId, orgName: user.organization.name,
      modules: parseModules(user.organization.modules).filter((m) => CONTADOR_MODULES.includes(m)),
      isMasterOrg: false, hasLogo: Boolean(user.organization.logo), logoVersion: user.organization.updatedAt.getTime().toString(36),
    };
  }
  return {
    userId: user.id, email: user.email, name: user.name, title: (user as { title?: string }).title || "", photoUrl: (user as { photoUrl?: string }).photoUrl || "",
    role: isSuperAdmin ? "super_admin" : "cliente", isSuperAdmin, impersonating: false,
    orgId: user.organizationId, orgName: user.organization.name,
    modules: isSuperAdmin ? ALL_MODULES : parseModules(user.organization.modules),
    isMasterOrg: user.organization.isMaster, hasLogo: Boolean(user.organization.logo), logoVersion: user.organization.updatedAt.getTime().toString(36),
    expiresAt: isSuperAdmin ? null : user.organization.expiresAt?.toISOString() ?? null,
    trialEndsAt: isSuperAdmin || user.organization.paidAt ? null : (user.organization as { trialEndsAt?: Date | null }).trialEndsAt?.toISOString() ?? null,
    planTier: isSuperAdmin ? "" : user.organization.planTier,
  };
}

// Primeiro acesso: cria a organização Matriz e o Super Admin padrão
export async function ensureAdmin() {
  const count = await prisma.user.count();
  if (count === 0) {
    await prisma.organization.upsert({
      where: { id: MASTER_ORG_ID },
      create: { id: MASTER_ORG_ID, name: "Matriz", contactName: "Super Admin", isMaster: true },
      update: {},
    });
    await prisma.user.create({
      data: {
        email: DEFAULT_ADMIN.email, name: "Super Admin", role: "super_admin", organizationId: MASTER_ORG_ID,
        passwordHash: await bcrypt.hash(DEFAULT_ADMIN.password, 10),
      },
    });
  }
}

export async function checkCredentials(email: string, password: string) {
  await ensureAdmin();
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() }, include: { organization: true } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return { error: "E-mail ou senha inválidos" as const };
  if (user.role !== "super_admin") {
    const org = await enforceExpiry(user.organization);
    if (org.status !== "ACTIVE") {
      let payUrl = "";
      if (["awaiting_payment", "expired"].includes(org.blockedReason)) {
        // Vencido: mostra a cobrança em aberto da assinatura (não a fatura antiga já paga)
        payUrl = org.invoiceUrl || "";
        if (org.blockedReason === "expired" && org.asaasSubId) {
          const { openInvoice } = await import("./billing");
          payUrl = await openInvoice(org).catch(() => payUrl);
        }
      }
      return { error: blockedMessage(org), payUrl };
    }
  }
  return { user };
}

export async function masterOrgId() {
  const org = await prisma.organization.findFirst({ where: { isMaster: true }, select: { id: true } });
  return org?.id ?? MASTER_ORG_ID;
}
