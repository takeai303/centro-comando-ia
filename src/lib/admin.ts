import bcrypt from "bcryptjs";
import { prisma, logActivity } from "./db";
import { ALL_MODULES, type ModuleId } from "./context";
import { HttpError } from "./api";

export type ClientInput = {
  name?: string; // nome do responsável
  company?: string;
  email?: string;
  password?: string;
  status?: "ACTIVE" | "BLOCKED";
  modules?: ModuleId[];
  waLimit?: number;
  logo?: string | null; // data URL
  plan?: string;
  expiresAt?: string | null; // "AAAA-MM-DD" ou null (sem validade)
  autoBlock?: boolean;
  phone?: string;
  agentLimit?: number; // 0 = ilimitado
  planTier?: string;
  keysIncluded?: boolean;
};

function validLogo(logo?: string | null) {
  if (logo === undefined) return undefined;
  if (!logo) return null;
  if (!/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,/.test(logo)) throw new HttpError(400, "Logo: envie PNG, JPG, WEBP ou SVG.");
  if (logo.length > 700_000) throw new HttpError(400, "Logo muito grande (máx. ~500 KB).");
  return logo;
}

const cleanModules = (m?: string[]) => (m ?? ALL_MODULES).filter((x): x is ModuleId => ALL_MODULES.includes(x as ModuleId));

export async function listClients() {
  const orgs = await prisma.organization.findMany({
    where: { isMaster: false },
    orderBy: { createdAt: "desc" },
    include: { users: { select: { id: true, email: true, name: true, createdAt: true, lastSeenAt: true }, orderBy: { createdAt: "asc" } } },
  });
  return orgs.map((o) => {
    const seen = Math.max(0, ...o.users.map((u) => u.lastSeenAt?.getTime() ?? 0));
    return {
    id: o.id,
    company: o.name,
    name: o.contactName,
    email: o.users[0]?.email ?? "",
    status: o.status,
    modules: cleanModules(o.modules as string[]),
    waLimit: o.waLimit,
    agentLimit: o.agentLimit,
    planTier: o.planTier,
    keysIncluded: o.keysIncluded,
    sector: o.sector,
    referralCode: o.referralCode,
    referralSplit: o.referralSplit,
    users: o.users.length,
    hasLogo: Boolean(o.logo),
    logoVersion: o.updatedAt.getTime().toString(36),
    createdAt: o.createdAt,
    plan: o.plan,
    expiresAt: o.expiresAt,
    autoBlock: o.autoBlock,
    blockedReason: o.blockedReason,
    source: o.source,
    phone: o.phone,
    document: o.document,
    lastSeenAt: seen ? new Date(seen) : null,
    online: seen > Date.now() - 90_000,
  };
  });
}

export async function createClient(input: ClientInput) {
  const email = (input.email ?? "").trim().toLowerCase();
  if (!input.company?.trim() || !input.name?.trim()) throw new HttpError(400, "Informe nome e empresa.");
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, "E-mail inválido.");
  if (!input.password || input.password.length < 6) throw new HttpError(400, "A senha inicial precisa ter pelo menos 6 caracteres.");
  if (await prisma.user.findUnique({ where: { email } })) throw new HttpError(409, "Já existe um usuário com este e-mail.");
  const org = await prisma.organization.create({
    data: {
      name: input.company.trim(),
      contactName: input.name.trim(),
      status: input.status === "BLOCKED" ? "BLOCKED" : "ACTIVE",
      modules: cleanModules(input.modules),
      waLimit: Math.max(1, Math.min(4, Number(input.waLimit) || 1)),
      agentLimit: Math.max(0, Math.min(100, Math.round(Number(input.agentLimit) || 0))),
      planTier: ["essencial", "negocio", "empresa", "agencia"].includes(input.planTier ?? "") ? input.planTier! : "",
      keysIncluded: Boolean(input.keysIncluded),
      logo: validLogo(input.logo) ?? null,
      plan: ["mensal", "anual"].includes(input.plan ?? "") ? input.plan! : "",
      expiresAt: input.expiresAt ? new Date(`${input.expiresAt.slice(0, 10)}T23:59:59-03:00`) : null,
      autoBlock: input.autoBlock ?? true,
      phone: (input.phone ?? "").replace(/\D/g, "").slice(0, 15),
      users: { create: { email, name: input.name.trim(), role: "cliente", passwordHash: await bcrypt.hash(input.password, 10) } },
    },
  });
  await logActivity("admin", `Cliente criado: ${org.name} (${email})`);
  return org;
}

export async function updateClient(id: string, input: ClientInput) {
  const org = await prisma.organization.findUnique({ where: { id }, include: { users: { orderBy: { createdAt: "asc" }, take: 1 } } });
  if (!org || org.isMaster) throw new HttpError(404, "Cliente não encontrado.");
  const user = org.users[0];
  const email = input.email?.trim().toLowerCase();
  if (email && email !== user?.email) {
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, "E-mail inválido.");
    if (await prisma.user.findUnique({ where: { email } })) throw new HttpError(409, "Já existe um usuário com este e-mail.");
  }
  if (input.password && input.password.length < 6) throw new HttpError(400, "A senha precisa ter pelo menos 6 caracteres.");
  const expiresAt = input.expiresAt === undefined ? undefined : input.expiresAt ? new Date(`${input.expiresAt.slice(0, 10)}T23:59:59-03:00`) : null;
  if (expiresAt && Number.isNaN(expiresAt.getTime())) throw new HttpError(400, "Data de validade inválida.");
  const finalExp = expiresAt === undefined ? org.expiresAt : expiresAt;
  const finalAuto = input.autoBlock ?? org.autoBlock;
  const wantsActive = input.status === "ACTIVE" || (input.status === undefined && org.status === "ACTIVE");
  if (wantsActive && finalAuto && finalExp && finalExp.getTime() < Date.now())
    throw new HttpError(400, "A assinatura deste cliente está vencida. Renove (+30 dias / +1 ano), mude a validade ou desligue o bloqueio automático para reativar.");
  await prisma.organization.update({
    where: { id },
    data: {
      ...(input.company !== undefined ? { name: input.company.trim() } : {}),
      ...(input.name !== undefined ? { contactName: input.name.trim() } : {}),
      ...(input.status ? { status: input.status === "BLOCKED" ? "BLOCKED" : "ACTIVE", blockedReason: input.status === "BLOCKED" ? "manual" : "" } : {}),
      ...(expiresAt !== undefined ? { expiresAt } : {}),
      ...(input.autoBlock !== undefined ? { autoBlock: Boolean(input.autoBlock) } : {}),
      ...(input.plan !== undefined ? { plan: ["mensal", "anual"].includes(input.plan) ? input.plan : "" } : {}),
      ...(input.phone !== undefined ? { phone: input.phone.replace(/\D/g, "").slice(0, 15) } : {}),
      ...(input.modules ? { modules: cleanModules(input.modules) } : {}),
      ...(input.waLimit !== undefined ? { waLimit: Math.max(1, Math.min(4, Number(input.waLimit) || 1)) } : {}),
      ...(input.agentLimit !== undefined ? { agentLimit: Math.max(0, Math.min(100, Math.round(Number(input.agentLimit) || 0))) } : {}),
      ...(input.planTier !== undefined ? { planTier: ["essencial", "negocio", "empresa", "agencia"].includes(input.planTier) ? input.planTier : "" } : {}),
      ...(input.keysIncluded !== undefined ? { keysIncluded: Boolean(input.keysIncluded) } : {}),
      ...(input.logo !== undefined ? { logo: validLogo(input.logo) } : {}),
    },
  });
  if (user) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(email ? { email } : {}),
        ...(input.name ? { name: input.name.trim() } : {}),
        ...(input.password ? { passwordHash: await bcrypt.hash(input.password, 10) } : {}),
      },
    });
  }
  await logActivity("admin", `Cliente atualizado: ${input.company ?? org.name}${input.status ? ` (${input.status === "BLOCKED" ? "bloqueado" : "ativo"})` : ""}`);
  return { ok: true };
}

export async function deleteClient(id: string) {
  const org = await prisma.organization.findUnique({ where: { id } });
  if (!org || org.isMaster) throw new HttpError(404, "Cliente não encontrado.");
  await prisma.organization.delete({ where: { id } }); // ON DELETE CASCADE remove usuários e todos os dados do cliente
  await logActivity("admin", `Cliente excluído: ${org.name}`);
  return { ok: true };
}
