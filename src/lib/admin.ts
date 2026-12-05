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
    include: { users: { select: { id: true, email: true, name: true, createdAt: true }, orderBy: { createdAt: "asc" } } },
  });
  return orgs.map((o) => ({
    id: o.id,
    company: o.name,
    name: o.contactName,
    email: o.users[0]?.email ?? "",
    status: o.status,
    modules: cleanModules(o.modules as string[]),
    waLimit: o.waLimit,
    users: o.users.length,
    hasLogo: Boolean(o.logo),
    logoVersion: o.updatedAt.getTime().toString(36),
    createdAt: o.createdAt,
  }));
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
      logo: validLogo(input.logo) ?? null,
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
  await prisma.organization.update({
    where: { id },
    data: {
      ...(input.company !== undefined ? { name: input.company.trim() } : {}),
      ...(input.name !== undefined ? { contactName: input.name.trim() } : {}),
      ...(input.status ? { status: input.status === "BLOCKED" ? "BLOCKED" : "ACTIVE" } : {}),
      ...(input.modules ? { modules: cleanModules(input.modules) } : {}),
      ...(input.waLimit !== undefined ? { waLimit: Math.max(1, Math.min(4, Number(input.waLimit) || 1)) } : {}),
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
