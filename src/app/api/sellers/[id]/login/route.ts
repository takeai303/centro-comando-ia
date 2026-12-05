import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId, withSystem } from "@/lib/context";

// Login individual do vendedor (vê só o painel dele e o Escritório Virtual). A senha aparece uma única vez.
export const POST = api(async (req, ctx, app) => {
  if (app.role !== "cliente" && !app.isSuperAdmin) throw new Error("Sem permissão.");
  const { id } = await ctx.params;
  const b = await body<{ email?: string }>(req);
  const seller = await prisma.seller.findUniqueOrThrow({ where: { id } });
  const email = String(b.email || seller.email || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Cadastre o e-mail do vendedor para gerar o login.");
  const organizationId = currentOrgId();
  const password = crypto.randomBytes(9).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 10);
  await withSystem(async () => {
    const other = await prisma.user.findUnique({ where: { email } });
    if (other && (other.organizationId !== organizationId || other.role !== "vendedor")) throw new Error("Este e-mail já é usado por outro usuário do sistema.");
    await prisma.user.deleteMany({ where: { organizationId, role: "vendedor", sellerId: id, NOT: { email } } });
    if (other) await prisma.user.update({ where: { id: other.id }, data: { passwordHash, name: seller.name, sellerId: id } });
    else await prisma.user.create({ data: { email, passwordHash, name: seller.name, role: "vendedor", sellerId: id, organizationId } });
  });
  if (!seller.email) await prisma.seller.update({ where: { id }, data: { email } });
  return { email, password };
}, { module: ["financeiro", "equipe"] });

export const GET = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const organizationId = currentOrgId();
  const u = await withSystem(() => prisma.user.findFirst({ where: { organizationId, role: "vendedor", sellerId: id }, select: { email: true, createdAt: true } }));
  return { login: u };
}, { module: ["financeiro", "equipe"] });

export const DELETE = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  const organizationId = currentOrgId();
  await withSystem(() => prisma.user.deleteMany({ where: { organizationId, role: "vendedor", sellerId: id } }));
  return { ok: true };
}, { module: ["financeiro", "equipe"] });
