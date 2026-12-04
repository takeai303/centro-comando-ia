import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getConfig } from "@/lib/settings";
import { currentOrgId } from "@/lib/context";
import { withSystem } from "@/lib/context";

// Gera (ou redefine) o login do contador. A senha aparece uma única vez.
export const POST = api(async (_req, _ctx, app) => {
  if (app.role !== "cliente" && !app.isSuperAdmin) throw new Error("Sem permissão.");
  const c = await getConfig();
  const email = (c.ACCOUNTANT_EMAIL || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Salve primeiro o e-mail do contador.");
  const organizationId = currentOrgId();
  const password = crypto.randomBytes(9).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 10);
  await withSystem(async () => {
    const other = await prisma.user.findUnique({ where: { email } });
    if (other && (other.organizationId !== organizationId || other.role !== "contador")) throw new Error("Este e-mail já é usado por outro usuário do sistema.");
    await prisma.user.deleteMany({ where: { organizationId, role: "contador", NOT: { email } } });
    if (other) await prisma.user.update({ where: { id: other.id }, data: { passwordHash, name: c.ACCOUNTANT_NAME || "Contador" } });
    else await prisma.user.create({ data: { email, passwordHash, name: c.ACCOUNTANT_NAME || "Contador", role: "contador", organizationId } });
  });
  return { email, password };
}, { module: ["infinitepay", "financeiro"] });

export const DELETE = api(async () => {
  const organizationId = currentOrgId();
  await withSystem(() => prisma.user.deleteMany({ where: { organizationId, role: "contador" } }));
  return { ok: true };
}, { module: ["infinitepay", "financeiro"] });
