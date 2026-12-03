import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import { SESSION_COOKIE, verifySession, type SessionPayload } from "./jwt";

export const DEFAULT_ADMIN = { email: "admin@sistema.com", password: "senha123" };

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

// Cria o admin padrão no primeiro acesso (equivale ao seed)
export async function ensureAdmin() {
  const count = await prisma.user.count();
  if (count === 0) {
    await prisma.user.create({
      data: { email: DEFAULT_ADMIN.email, name: "Administrador", passwordHash: await bcrypt.hash(DEFAULT_ADMIN.password, 10) },
    });
  }
}

export async function checkCredentials(email: string, password: string) {
  await ensureAdmin();
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user) return null;
  const ok = await bcrypt.compare(password, user.passwordHash);
  return ok ? user : null;
}
